/**
 * Executa o nó `crm_action` (motor único, Fase 3 — docs/PLANO-MOTOR-UNICO-M1.md): a MESMA ação registrada em
 * `lib/automation/actions/` que as regras já executam, com o contexto que elas esperam (evento de origem, lead,
 * contato). Nada de envio é reescrito aqui: janela do canal, limite diário, ritmo, trava de contato pessoal,
 * guarda de consentimento e a fronteira de atendimento (a conversa abre/reaproveita NA HORA de enviar) vivem
 * nas ações.
 *
 * Carregado por `import()` dinâmico em `engine.ts`: o registro de ações puxa o caminho de envio inteiro, e o
 * motor de follow-up não deve carregá-lo para quem nunca roda uma automação de CRM.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { getAction } from "@/lib/automation/actions";
import "@/lib/automation/actions/register-all";
import { buildContext } from "@/lib/automation/engine";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";
import type { SaidaDoPasso } from "@/lib/automation/variaveis";
import type { EventRow } from "@/lib/event-log/dispatcher";
import { acoesQueFechamLaco } from "@/lib/schemas/webhooks";
import { dadosDoFluxo } from "./dados-do-fluxo";
import type { SujeitoDoFluxo } from "./sujeito-do-fluxo";

export interface ItemDeAcaoDeCrm {
  organization_id: string;
  enrollment_id: string;
  pointer_id: string;
  node_id: string;
  /** O evento do `event_log` que iniciou o fluxo. */
  source_event_id: string | null;
  /** O contato da inscrição (fluxo que conversa); `null` quando a automação é só do lead. */
  contact_id: string | null;
  subject: SujeitoDoFluxo | null;
  action: { type: string; config: Record<string, unknown> };
  /** Posição desta ação entre as ações do fluxo (compõe o id da entrega do webhook de saída). */
  indice: number;
  /** TODAS as ações do fluxo, na ordem do grafo — também entram no id da entrega do webhook. */
  acoes: ReadonlyArray<{ type: string; config: Record<string, unknown> }>;
  /** O que cada passo anterior produziu, quando quem chama já sabe (teste de um passo). Ausente = lê do histórico. */
  passos?: Readonly<Record<string, SaidaDoPasso>>;
}

export const ERRO_SEM_ORIGEM = "evento_de_origem_indisponivel";

/**
 * O evento que a ação recebe. O de origem, relido do `event_log`; ou, no fluxo que nasceu da CONVERSA (silêncio,
 * cliente voltou, agente pediu ajuda), um evento sem id montado do contato — quem precisa provar a origem vê que
 * não há (nunca se inventa um id). `null` só quando não há nem um nem outro.
 */
async function eventoDaAcao(
  admin: SupabaseClient,
  item: ItemDeAcaoDeCrm,
): Promise<EventRow | null> {
  if (item.source_event_id) {
    const { data, error } = await admin
      .from("event_log")
      .select("*")
      .eq("organization_id", item.organization_id)
      .eq("id", item.source_event_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data as EventRow;
  }
  // O evento pode ter saído pela retenção (a automação esperou meses): o sujeito ainda diz de quem ela é.
  const sujeito =
    item.subject ?? (item.contact_id ? { kind: "contact" as const, id: item.contact_id } : null);
  if (!sujeito) return null;
  const entidade = { lead: "crm_lead", contact: "contact", appointment: "calendar_appointment" }[
    sujeito.kind
  ];
  return {
    organization_id: item.organization_id,
    event_type: "automation.flow",
    entity_kind: entidade,
    entity_id: sujeito.id,
    payload: {},
    metadata: {},
    consumed_by: [],
    attempts: 0,
  } as unknown as EventRow;
}

/** O negócio mais recente do contato, quando o evento trouxe só o contato: "mover o lead" precisa de um lead. */
async function completaComLead(
  admin: SupabaseClient,
  organizationId: string,
  context: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const contatoId = (context.contact as { id?: string } | undefined)?.id;
  if (context.lead || !contatoId) return context;
  const { data, error } = await admin
    .from("crm_leads")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("contact_id", contatoId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...context, lead: data } : context;
}

async function montaCtx(
  admin: SupabaseClient,
  item: ItemDeAcaoDeCrm,
  row: EventRow,
): Promise<ActionCtx> {
  const { data } = await admin
    .from("followup_flow_pointers")
    .select("name")
    .eq("organization_id", item.organization_id)
    .eq("id", item.pointer_id)
    .maybeSingle();
  const context = await completaComLead(
    admin,
    item.organization_id,
    await buildContext(admin, row),
  );
  const id = (chave: string) => (context[chave] as { id?: string } | undefined)?.id ?? null;
  const dados = await dadosDoFluxo(admin, {
    ...item,
    contactId: id("contact"),
    leadId: id("lead"),
  });
  return {
    admin,
    serviceBoundaries: new Map(),
    // A conversa é aberta NA HORA do envio, e não provada pelo evento: a maioria dos gatilhos (ganho, silêncio,
    // data do funil...) não carrega conversa nenhuma, e a automação pode ter esperado dias.
    atendimentoNaHora: true,
    organizationId: item.organization_id,
    // `followup:<inscrição>`: a marca anti-laço (`caused_by_rule`, `request_id=rule:followup:…`) que o gatilho
    // por evento reconhece, e um id estável por inscrição para o rastro e a entrega do webhook.
    ruleId: `followup:${item.enrollment_id}`,
    ruleName: (data as { name?: string } | null)?.name ?? "Automação",
    event: row,
    context: { ...context, ...dados },
    requestId: `${item.enrollment_id}:${item.node_id}`,
    actionIndex: item.indice,
    ruleActions: item.acoes,
  };
}

/**
 * Até quando a ação pede para esperar (ISO), ou `null` se pode rodar agora — a janela de envio do número, o
 * limite diário. Consultado ANTES de executar: um envio fora da janela não pode avançar o fluxo como feito.
 */
export async function adiarAcaoDeCrm(
  admin: SupabaseClient,
  item: ItemDeAcaoDeCrm,
): Promise<string | null> {
  const executor = getAction(item.action.type);
  if (!executor?.postponeUntil) return null;
  const row = await eventoDaAcao(admin, item);
  if (!row) return null;
  return executor.postponeUntil(await montaCtx(admin, item, row), item.action.config);
}

export async function executarAcaoDeCrm(
  admin: SupabaseClient,
  item: ItemDeAcaoDeCrm,
): Promise<ActionResultDetail> {
  const { type, config } = item.action;
  const executor = getAction(type);
  if (!executor) return { type, status: "failed", error: "unknown_action" };

  const row = await eventoDaAcao(admin, item);
  if (!row) return { type, status: "failed", error: ERRO_SEM_ORIGEM };

  // Defesa em profundidade do veto de #1528 (o publicar já o aplica): regravar o lead reemitiria o gatilho.
  if (acoesQueFechamLaco(row.event_type, [item.action]).length) {
    return { type, status: "skipped", error: "acao_fecharia_laco" };
  }
  return executor.execute(await montaCtx(admin, item, row), config);
}
