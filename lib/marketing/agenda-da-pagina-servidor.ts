import { marcarAgendamentoHandler } from "@/app/api/v1/agenda/agendamentos/_handler";
import { campanhaDeCadaTipo } from "@/lib/agenda/campanha-do-tipo";
import { diasDoEvento } from "@/lib/agenda/evento-do-tipo";
import { QUALQUER_PROFISSIONAL, type ServicoPublico } from "@/lib/agenda/pagina-publica";
import {
  avisarAEquipe,
  empresaPublica,
  horariosDaPagina,
  jaSeguraDemais,
  lerMarcacao,
  marcacaoDoContato,
  servicosDaPagina,
  type EmpresaDaPagina,
} from "@/lib/agenda/pagina-publica-servidor";
import { ApiError } from "@/lib/api/types";
import { encontrarContatoPorTelefoneComBloqueio } from "@/lib/channels/contato-por-telefone";
import { chaveDoDia } from "@/lib/inicio/datas";
import { logger } from "@/lib/logger";
import {
  DIAS_QUE_A_AGENDA_OLHA,
  horariosQueAPaginaMostra,
  lerAgendaDaPagina,
  regrasDoServico,
  servicoPadrao,
  type AgendaDaPagina,
  type DiaDaAgenda,
} from "@/lib/marketing/agenda-da-pagina";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * A AGENDA DA LANDING PAGE, do lado do servidor. Usa a mesma conta de horários e a mesma gravação da
 * Agenda do CRM, então o compromisso nasce igual a qualquer outro: vai para o Google de quem atende,
 * liga na oportunidade e dispara lembretes e automações.
 *
 * Roda com a chave de serviço: a empresa vem do webhook (ou da sessão, na ficha) e toda consulta
 * filtra por ela.
 */
type Admin = ReturnType<typeof createAdminClient>;

/** A empresa ativa deste id, com nome e fuso. */
export async function empresaDaLandingPage(
  admin: Admin,
  organizationId: string,
): Promise<EmpresaDaPagina | null> {
  const { data } = await admin
    .from("organizations")
    .select("slug")
    .eq("id", organizationId)
    .maybeSingle();
  return data ? empresaPublica(admin, String(data.slug)) : null;
}

/** Os tipos que dá para marcar, na ordem da Agenda: o primeiro é o padrão. */
export async function servicosDaLandingPage(
  admin: Admin,
  organizationId: string,
): Promise<ServicoPublico[]> {
  const [servicos, { data }] = await Promise.all([
    servicosDaPagina(admin, organizationId),
    admin
      .from("calendar_event_types")
      .select("id")
      .eq("organization_id", organizationId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  const ordem = new Map((data ?? []).map((t, i) => [t.id, i]));
  return servicos.sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0));
}

/** O tipo que esta página usa sem ninguém escolher: o da campanha dela vem primeiro. */
export async function padraoDaLandingPage(
  admin: Admin,
  organizationId: string,
  paginaId: string,
  servicos: readonly ServicoPublico[],
): Promise<ServicoPublico | undefined> {
  const [campanhaPorTipo, { data }] = await Promise.all([
    campanhaDeCadaTipo(admin, organizationId),
    admin
      .from("demand_campaign_landing_pages")
      .select("campaign_id")
      .eq("organization_id", organizationId)
      .eq("landing_page_id", paginaId),
  ]);
  const daPagina = new Set((data ?? []).map((l) => String(l.campaign_id)));
  return servicoPadrao(
    servicos,
    new Set([...campanhaPorTipo].filter(([, c]) => daPagina.has(c)).map(([tipo]) => tipo)),
  );
}

/** Os horários livres: os próximos 30 dias ou, no evento, do primeiro ao último dia dele. */
export function livresDaLandingPage(
  admin: Admin,
  empresa: EmpresaDaPagina,
  servico: Pick<ServicoPublico, "id" | "evento">,
  profissional: string,
): Promise<Record<string, string[]> | null> {
  const agora = new Date();
  const hoje = chaveDoDia(agora, empresa.fuso);
  const dias = servico.evento ? diasDoEvento(servico.evento).filter((d) => d >= hoje) : [];
  const de = dias[0] ?? hoje;
  return horariosDaPagina(
    admin,
    empresa,
    { servico: servico.id, profissional, de },
    agora,
    dias.length > 0
      ? Math.round((Date.parse(dias.at(-1)!) - Date.parse(de)) / 86_400_000) + 1
      : DIAS_QUE_A_AGENDA_OLHA,
  );
}

export interface PaginaComAgenda {
  id: string;
  nome: string;
  empresa: EmpresaDaPagina;
  webhookId: string;
  regras: AgendaDaPagina;
}

/** A página dona deste endereço de webhook. Endereço errado ou desligado = `null`. */
export async function paginaDoToken(admin: Admin, token: string): Promise<PaginaComAgenda | null> {
  const { data: fonte } = await admin
    .from("webhook_sources")
    .select("id, organization_id, is_active, secret_encrypted")
    .eq("path_token", token)
    .maybeSingle();
  // Fonte com assinatura exige assinatura; este caminho não a confere, então não abre.
  if (!fonte || !fonte.is_active || fonte.secret_encrypted) return null;
  const [{ data: pagina }, empresa] = await Promise.all([
    admin
      .from("landing_pages")
      .select("id, name, tecnico")
      .eq("organization_id", fonte.organization_id)
      .eq("tecnico->>webhook_id", fonte.id)
      .limit(1)
      .maybeSingle(),
    empresaDaLandingPage(admin, fonte.organization_id),
  ]);
  if (!pagina || !empresa) return null;
  return {
    id: pagina.id,
    nome: String(pagina.name),
    empresa,
    webhookId: fonte.id,
    regras: lerAgendaDaPagina(pagina.tecnico),
  };
}

export interface AgendaPublicada {
  fuso: string;
  servico: { id: string; nome: string; minutos: number };
  dias: DiaDaAgenda[];
}

/** O que a página mostra agora: os horários livres do CRM, já com as regras dela. */
export async function agendaPublicada(
  admin: Admin,
  p: PaginaComAgenda,
): Promise<AgendaPublicada | null> {
  const servicos = await servicosDaLandingPage(admin, p.empresa.id);
  const servico = p.regras.servico
    ? servicos.find((s) => s.id === p.regras.servico)
    : await padraoDaLandingPage(admin, p.empresa.id, p.id, servicos);
  if (!servico) return null;
  const livres = await livresDaLandingPage(admin, p.empresa, servico, p.regras.profissional);
  if (!livres) return null;
  return {
    fuso: p.empresa.fuso,
    servico: { id: servico.id, nome: servico.nome, minutos: servico.minutos },
    dias: horariosQueAPaginaMostra(
      livres,
      regrasDoServico(p.regras, servico),
      p.id,
      p.empresa.fuso,
    ),
  };
}

export type RecusaDaLandingPage = "horario_ocupado" | "lead_nao_encontrado" | "fale_com_a_empresa";
export type MarcacaoDaLandingPage =
  | { ok: true; agendamento: { inicio: string; fim: string; servico: string; com: string } }
  | { ok: false; motivo: RecusaDaLandingPage };

/** O lead que a página já salvou: pelo id do envio ou, se ele juntou num negócio antigo, pelo WhatsApp. */
async function quemMarca(
  admin: Admin,
  p: PaginaComAgenda,
  pedido: { external_id: string; telefone?: string },
): Promise<{ contatoId: string; leadId: string | null } | null> {
  const org = p.empresa.id;
  const { data: lead } = await admin
    .from("crm_leads")
    .select("id, contact_id")
    .eq("organization_id", org)
    .eq("source", "webhook")
    .eq("external_id", pedido.external_id)
    .eq("source_metadata->>webhook_source_id", p.webhookId)
    .maybeSingle();
  if (lead?.contact_id) return { contatoId: lead.contact_id, leadId: lead.id };
  if (!pedido.telefone) return null;
  const contato = await encontrarContatoPorTelefoneComBloqueio(admin, org, pedido.telefone);
  if (!contato) return null;
  const { data: aberto } = await admin
    .from("crm_leads")
    .select("id")
    .eq("organization_id", org)
    .eq("contact_id", contato.id)
    .eq("status", "open")
    .order("last_activity_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  return { contatoId: contato.id, leadId: aberto?.id ?? null };
}

/**
 * Uma marcação por vez em cada empresa: a segunda pessoa no mesmo horário só confere a agenda depois
 * que a primeira gravou. Vale dentro deste servidor (a instalação roda um só).
 */
const filas = new Map<string, Promise<unknown>>();
async function umaPorVez<T>(chave: string, fazer: () => Promise<T>): Promise<T> {
  const antes = filas.get(chave) ?? Promise.resolve();
  const minha = antes.catch(() => undefined).then(fazer);
  filas.set(chave, minha);
  try {
    return await minha;
  } finally {
    if (filas.get(chave) === minha) filas.delete(chave);
  }
}

export const marcarPelaLandingPage = (
  admin: Admin,
  p: PaginaComAgenda,
  pedido: { external_id: string; inicio: string; telefone?: string },
  requestId: string,
): Promise<MarcacaoDaLandingPage> =>
  umaPorVez(p.empresa.id, () => marcar(admin, p, pedido, requestId));

async function marcar(
  admin: Admin,
  p: PaginaComAgenda,
  pedido: { external_id: string; inicio: string; telefone?: string },
  requestId: string,
): Promise<MarcacaoDaLandingPage> {
  const org = p.empresa.id;
  const quem = await quemMarca(admin, p, pedido);
  if (!quem) return { ok: false, motivo: "lead_nao_encontrado" };
  const { data: contato } = await admin
    .from("contacts")
    .select("name, is_blocked")
    .eq("organization_id", org)
    .eq("id", quem.contatoId)
    .maybeSingle();
  if (!contato || contato.is_blocked) return { ok: false, motivo: "fale_com_a_empresa" };

  const agenda = await agendaPublicada(admin, p);
  if (!agenda) return { ok: false, motivo: "horario_ocupado" };
  const inicio = new Date(pedido.inicio).toISOString();
  const resposta = (m: { inicio: string; fim: string; servico: string; profissional: string }) =>
    ({
      ok: true,
      agendamento: { inicio: m.inicio, fim: m.fim, servico: m.servico, com: m.profissional },
    }) as const;
  // Dois toques, ou a internet caiu na resposta: devolve a marcação que já existe.
  const repetida = await marcacaoDoContato(admin, org, quem.contatoId, agenda.servico.id, inicio);
  if (repetida) return resposta(repetida);
  if (!agenda.dias.some((d) => d.horarios.some((h) => h.inicio === inicio)))
    return { ok: false, motivo: "horario_ocupado" };
  if (await jaSeguraDemais(admin, org, quem.contatoId, inicio))
    return { ok: false, motivo: "fale_com_a_empresa" };

  let criado: Record<string, unknown>;
  try {
    criado = await marcarAgendamentoHandler(
      admin,
      { organization_id: org, actor: { type: "public_page", id: org }, requestId },
      {
        event_type_id: agenda.servico.id,
        starts_at: inicio,
        ...(p.regras.profissional === QUALQUER_PROFISSIONAL
          ? { distribuir: true }
          : { owner_user_id: p.regras.profissional }),
        contact_id: quem.contatoId,
        ...(quem.leadId ? { lead_id: quem.leadId } : {}),
        notes: `Marcado pelo cliente na landing page "${p.nome}".`,
      },
    );
  } catch (erro) {
    // 422 é regra da agenda: alguém pegou o horário antes.
    if (erro instanceof ApiError && erro.status === 422)
      return { ok: false, motivo: "horario_ocupado" };
    throw erro;
  }
  const marcacao = await lerMarcacao(admin, org, String(criado.id));
  if (!marcacao) throw new Error("landing page: marcação não encontrada depois de gravar");
  void avisarAEquipe(
    admin,
    p.empresa,
    String(criado.id),
    marcacao,
    contato.name?.trim() || "Lead do site",
  ).catch((erro) =>
    logger.warn("[agenda] aviso da landing page não saiu", {
      organization_id: org,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    }),
  );
  return resposta(marcacao.publica);
}
