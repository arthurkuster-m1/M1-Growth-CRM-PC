/**
 * Ação `send_meta_event` — avisa a Meta (API de Conversões) que algo aconteceu com um lead de anúncio.
 *
 * NÃO é um segundo envio: usa a MESMA rotina das regras por etapa (`processarConversao`), com o mesmo livro-razão,
 * a mesma credencial, o mesmo histórico e o mesmo reenvio de Configurações › Conversões. O que muda é QUEM decide
 * a hora: aqui, qualquer gatilho de automação (ganhou uma tag, compareceu, respondeu...).
 *
 * ═══ UMA VEZ POR LEAD E POR EVENTO ═══
 *
 * A chave no livro-razão (`MetaEtapa:<uuid>`) usa um uuid derivado do NOME do evento: duas automações que mandam
 * "Lead qualificado" para o mesmo lead contam UMA vez. E se a regra da etapa já o mandou, a automação não repete:
 * contar em dobro ensina o anúncio errado e não aparece como erro em lugar nenhum.
 *
 * Só sai para quem veio de anúncio da Meta (clique para WhatsApp, ou página com os parâmetros da Meta) — a regra
 * de sempre. Quem não veio aparece como "pulou", com a explicação.
 */
import { registerAction } from "@/lib/automation/actions";
import { emModoDeTeste, simulado } from "@/lib/automation/protecoes";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";
import { chaveDoEventoDaAutomacao } from "@/lib/conversoes/evento-de-automacao";
import { processarConversao } from "@/lib/conversoes/envio.handler";
import { lerRegistro } from "@/lib/conversoes/registro-de-envio";
import { ehNomeDeEventoValido } from "@/lib/conversoes/regras-meta";

const TIPO = "send_meta_event";

/** O que a pessoa lê no histórico da automação quando o evento não saiu. */
const EXPLICACAO: Record<string, string> = {
  ja_enviada:
    "Este evento já tinha sido enviado à Meta para este lead (cada evento conta uma vez).",
  etapa_sem_origem_meta:
    "O lead veio de outra plataforma de anúncio, então não é um evento da Meta.",
  sem_atribuicao: "O lead não veio de um anúncio da Meta, então não há o que avisar.",
  sem_contato: "O lead não tem contato, e a Meta precisa dele para reconhecer a pessoa.",
  sem_conexao: "A Meta CAPI ainda não está conectada. Conecte em Conexões › Meta Ads.",
  conexao_desabilitada: "O envio para a Meta está pausado em Conexões › Meta Ads.",
  credencial_incompleta: "Falta o conjunto de dados ou o token da Meta em Conexões › Meta Ads.",
  cifra_indisponivel: "O token da Meta não pôde ser lido. Salve-o de novo em Conexões › Meta Ads.",
  plataforma_desconhecida: "O lead não veio de um anúncio da Meta, então não há o que avisar.",
  evento_de_teste:
    "A Meta recebeu em modo de teste. Tire o código de teste em Conexões › Meta Ads para valer.",
  recusado_pela_plataforma:
    "A Meta recusou o evento. O motivo está em Configurações › Conversões, no histórico.",
};

async function jaSaiuPorOutroCaminho(
  ctx: ActionCtx,
  leadId: string,
  evento: string,
): Promise<boolean> {
  const { data, error } = await ctx.admin
    .from("ad_conversion_dispatches")
    .select("id")
    .eq("organization_id", ctx.organizationId)
    .eq("lead_id", leadId)
    .eq("meta_event_name", evento)
    .eq("status", "sent")
    .limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

const pulou = (motivo: string): ActionResultDetail => ({
  type: TIPO,
  status: "skipped",
  detail: {
    reason: motivo,
    explicacao: EXPLICACAO[motivo] ?? `O evento não foi enviado à Meta (${motivo}).`,
  },
});

async function execute(
  ctx: ActionCtx,
  config: Record<string, unknown>,
): Promise<ActionResultDetail> {
  const evento = config.evento;
  if (!ehNomeDeEventoValido(evento)) {
    return { type: TIPO, status: "failed", error: "missing_config" };
  }
  const lead = ctx.context.lead as { id?: string } | undefined;
  if (!lead?.id) return { type: TIPO, status: "skipped", detail: { reason: "no_lead_or_contact" } };

  if (await emModoDeTeste(ctx)) return simulado(TIPO, { evento });
  if (await jaSaiuPorOutroCaminho(ctx, lead.id, evento)) return pulou("ja_enviada");

  const chave = chaveDoEventoDaAutomacao(evento);
  const resultado = await processarConversao(
    { ...ctx.event, organization_id: ctx.organizationId, entity_id: lead.id },
    { ocorridoEm: new Date().toISOString(), evento: chave, eventoMeta: evento },
  );

  if (resultado.status === "ok") return { type: TIPO, status: "success", detail: { evento } };
  if (resultado.status === "skipped") return pulou(resultado.detail ?? "nao_enviado");

  // Instabilidade da Meta: o reenvio de sempre assume, com o retrato que `processarConversao` acabou de gravar.
  const registro = await lerRegistro(ctx.admin, ctx.organizationId, lead.id, chave);
  if (!registro?.event_occurred_at) {
    return {
      type: TIPO,
      status: "failed",
      error: resultado.detail ?? "Não foi possível falar com a Meta agora.",
    };
  }
  const { error } = await ctx.admin.rpc("emit_event", {
    p_event_type: "ad_conversion.retry_requested",
    p_entity_kind: "crm_lead",
    p_entity_id: lead.id,
    p_payload: { event_name: chave },
    p_metadata: { caused_by_rule: ctx.ruleId },
    p_organization_id: ctx.organizationId,
  });
  if (error) return { type: TIPO, status: "failed", error: error.message };
  return {
    type: TIPO,
    status: "postponed",
    detail: {
      reason: "aguardando_a_meta",
      explicacao: "A Meta não respondeu agora. O sistema tenta de novo sozinho em alguns minutos.",
    },
  };
}

registerAction({ type: TIPO, execute });
