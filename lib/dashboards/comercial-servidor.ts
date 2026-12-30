import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  FOLGA_DA_CHEGADA_MS,
  lerAtividade,
  provaDaEtapa,
  type FatosDoLead,
  type Reuniao,
} from "@/lib/dashboards/comercial";
import { MOTIVO_DA_TRANSFERENCIA } from "@/lib/leads/motivo-da-perda";
import { campanhaDaOportunidade, type CampanhaDoFunil } from "@/lib/marketing/atribuicao";

/**
 * A LEITURA do dashboard Comercial: junta, para cada lead que chegou na janela, as ações registradas, as
 * mensagens, os compromissos e as mudanças de etapa. Toda consulta filtra `organization_id`. O banco
 * devolve no máximo 1.000 linhas por vez, então tudo aqui é paginado.
 */
const PAGINA = 1000;
/** Quantos ids cabem num pedido. */
const POR_PEDIDO = 100;
const EM_PARALELO = 6;
/** Leads lidos no máximo (os dois períodos juntos), os mais novos primeiro. */
export const LIMITE_DE_LEADS = 6000;
const LIMITE_POR_PEDIDO = 20_000;

export class ErroDeLeitura extends Error {}

type Pagina = PromiseLike<{ data: unknown; error: { message: string } | null }>;

async function lerTudo<T>(
  pagina: (de: number, ate: number) => Pagina,
  limite = LIMITE_POR_PEDIDO,
): Promise<T[]> {
  const tudo: T[] = [];
  for (let i = 0; i < limite; i += PAGINA) {
    const { data, error } = await pagina(i, Math.min(i + PAGINA, limite) - 1);
    if (error) throw new ErroDeLeitura(error.message);
    const linhas = (data ?? []) as T[];
    tudo.push(...linhas);
    if (linhas.length < PAGINA) break;
  }
  return tudo;
}

/** Lê em lotes de ids, alguns ao mesmo tempo. */
async function porLotes<T>(
  ids: readonly string[],
  ler: (lote: string[]) => Promise<T[]>,
): Promise<T[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += POR_PEDIDO) lotes.push(ids.slice(i, i + POR_PEDIDO));
  const saida: T[] = [];
  for (let i = 0; i < lotes.length; i += EM_PARALELO) {
    const lidos = await Promise.all(lotes.slice(i, i + EM_PARALELO).map(ler));
    for (const l of lidos) for (const x of l) saida.push(x);
  }
  return saida;
}

export interface CampanhaDoComercial extends CampanhaDoFunil {
  name: string;
  channel: string;
}

export type OrigemDosLeads = "captacao" | "prospeccao" | "todos";

interface LinhaDeLead {
  id: string;
  contact_id: string | null;
  pipeline_id: string | null;
  demand_campaign_id: string | null;
  owner_user_id: string | null;
  owner_kind: string | null;
  source: string | null;
  status: "open" | "won" | "lost";
  value_cents: number | string | null;
  lost_reason: string | null;
  created_at: string;
  closed_at: string | null;
  proxima_acao: string | null;
  proxima_acao_em: string | null;
  stage: { tipo: string | null } | Array<{ tipo: string | null }> | null;
}

export interface LeadLido extends LinhaDeLead {
  campanhaId: string | null;
  prospeccao: boolean;
}

/** O agente de IA vira um responsável próprio nos filtros e na tabela da equipe. */
export const RESPONSAVEL_IA = "ia";
const responsavelDe = (l: Pick<LinhaDeLead, "owner_kind" | "owner_user_id">) =>
  l.owner_user_id ?? (l.owner_kind === "ai" ? RESPONSAVEL_IA : null);

const COLUNAS_DO_LEAD =
  "id, contact_id, pipeline_id, demand_campaign_id, owner_user_id, owner_kind, source, status, value_cents, lost_reason, created_at, closed_at, proxima_acao, proxima_acao_em, stage:crm_stages!crm_leads_stage_id_fkey(tipo)";

export async function lerCampanhasDoComercial(
  supabase: SupabaseClient,
  orgId: string,
): Promise<CampanhaDoComercial[]> {
  return lerTudo<CampanhaDoComercial>((a, b) =>
    supabase
      .from("demand_campaigns")
      .select("id, name, channel, pipeline_id")
      .eq("organization_id", orgId)
      .order("position", { ascending: true })
      .order("id", { ascending: true })
      .range(a, b),
  );
}

const comOrigem = (l: LinhaDeLead, campanhas: readonly CampanhaDoComercial[]): LeadLido => {
  const campanhaId = campanhaDaOportunidade(l, campanhas);
  return {
    ...l,
    campanhaId,
    prospeccao:
      l.source === "prospecting" ||
      campanhas.find((c) => c.id === campanhaId)?.channel === "prospeccao",
  };
};

/** Os leads que chegaram na janela. Quem só foi levado para outro funil conta lá, não aqui. */
export async function lerLeadsQueChegaram(
  supabase: SupabaseClient,
  orgId: string,
  desde: string,
  antesDe: string,
  campanhas: readonly CampanhaDoComercial[],
): Promise<{ leads: LeadLido[]; cortado: boolean }> {
  const linhas = await lerTudo<LinhaDeLead>(
    (a, b) =>
      supabase
        .from("crm_leads")
        .select(COLUNAS_DO_LEAD)
        .eq("organization_id", orgId)
        .gte("created_at", desde)
        .lt("created_at", antesDe)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(a, b),
    LIMITE_DE_LEADS,
  );
  return {
    leads: linhas
      .filter((l) => l.lost_reason !== MOTIVO_DA_TRANSFERENCIA)
      .map((l) => comOrigem(l, campanhas)),
    cortado: linhas.length >= LIMITE_DE_LEADS,
  };
}

/** As vendas FECHADAS na janela (pela data de fechamento), de leads que chegaram em qualquer data. */
export async function lerVendasFechadas(
  supabase: SupabaseClient,
  orgId: string,
  desde: string,
  antesDe: string,
  campanhas: readonly CampanhaDoComercial[],
): Promise<LeadLido[]> {
  const linhas = await lerTudo<LinhaDeLead>((a, b) =>
    supabase
      .from("crm_leads")
      .select(COLUNAS_DO_LEAD)
      .eq("organization_id", orgId)
      .eq("status", "won")
      .gte("closed_at", desde)
      .lt("closed_at", antesDe)
      .order("closed_at", { ascending: false })
      .order("id", { ascending: true })
      .range(a, b),
  );
  return linhas.map((l) => comOrigem(l, campanhas));
}

export function filtrarLeads(
  leads: readonly LeadLido[],
  f: { origem: OrigemDosLeads; campanhas: readonly string[]; responsavel: string | null },
): LeadLido[] {
  return leads.filter(
    (l) =>
      // Campanha escolhida manda: ela já diz de onde o lead veio.
      (f.campanhas.length > 0
        ? l.campanhaId !== null && f.campanhas.includes(l.campanhaId)
        : f.origem === "todos" || (f.origem === "prospeccao") === l.prospeccao) &&
      (f.responsavel === null || (responsavelDe(l) ?? "sem") === f.responsavel),
  );
}

const ms = (iso: string) => new Date(iso).getTime();

/** Junta os fatos de cada lead. `desde` = o começo da janela (nada antes dele interessa). */
export async function lerFatos(
  supabase: SupabaseClient,
  orgId: string,
  leads: readonly LeadLido[],
  desde: string,
): Promise<FatosDoLead[]> {
  const fatos = new Map<string, FatosDoLead>();
  const porContato = new Map<string, FatosDoLead[]>();
  for (const l of leads) {
    const etapa = Array.isArray(l.stage) ? l.stage[0] : l.stage;
    const f: FatosDoLead = {
      id: l.id,
      contatoId: l.contact_id,
      chegou: ms(l.created_at),
      status: l.status,
      desqualificado: etapa?.tipo === "desqualificado",
      valor: (Number(l.value_cents) || 0) / 100,
      motivo: l.lost_reason,
      responsavelId: responsavelDe(l),
      campanhaId: l.campanhaId,
      proximaAcao: l.proxima_acao ?? "",
      proximaAcaoEm: l.proxima_acao_em ? l.proxima_acao_em.slice(0, 10) : null,
      toques: [],
      entradas: [],
      reunioes: [],
      provas: [],
    };
    fatos.set(l.id, f);
    if (l.contact_id) {
      porContato.set(l.contact_id, [...(porContato.get(l.contact_id) ?? []), f]);
    }
  }
  for (const lista of porContato.values()) lista.sort((a, b) => a.chegou - b.chegou);
  /** O que é da PESSOA (mensagem, compromisso) vai para o negócio mais novo que já existia na hora. */
  const doContato = (contato: string, quando: number): FatosDoLead | undefined =>
    porContato
      .get(contato)
      ?.filter((f) => f.chegou - FOLGA_DA_CHEGADA_MS <= quando)
      .at(-1);

  const ids = [...fatos.keys()];
  const contatos = [...porContato.keys()];
  const inicio = new Date(ms(desde) - FOLGA_DA_CHEGADA_MS).toISOString();

  const [atividades, mensagens, compromissos, historico] = await Promise.all([
    porLotes(ids, (lote) =>
      lerTudo<{
        lead_id: string;
        type: string;
        payload: Record<string, unknown> | null;
        performed_at: string;
      }>((a, b) =>
        supabase
          .from("crm_lead_activities")
          .select("lead_id, type, payload, performed_at")
          .eq("organization_id", orgId)
          .in("lead_id", lote)
          .in("type", [
            "note",
            "voice_call",
            "voice_call_unanswered",
            "appointment_scheduled",
            "appointment_completed",
            "appointment_no_show",
          ])
          .order("performed_at", { ascending: true })
          .order("id", { ascending: true })
          .range(a, b),
      ),
    ),
    porLotes(contatos, (lote) =>
      lerTudo<{ contact_id: string; direction: string; sent_at: string; sent_via: string }>(
        (a, b) =>
          supabase
            .from("messages")
            .select("contact_id, direction, sent_at, sent_via")
            .eq("organization_id", orgId)
            .in("contact_id", lote)
            .gte("sent_at", inicio)
            .neq("status", "failed")
            .order("sent_at", { ascending: true })
            .order("id", { ascending: true })
            .range(a, b),
      ),
    ),
    porLotes(contatos, (lote) =>
      lerTudo<{
        id: string;
        contact_id: string;
        status: Reuniao["status"];
        starts_at: string;
        ends_at: string;
        created_at: string;
      }>((a, b) =>
        supabase
          .from("calendar_appointments")
          .select("id, contact_id, status, starts_at, ends_at, created_at")
          .eq("organization_id", orgId)
          .in("contact_id", lote)
          .gte("created_at", inicio)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(a, b),
      ),
    ),
    porLotes(ids, (lote) =>
      lerTudo<{ entidade_id: string; para: string; created_at: string }>((a, b) =>
        supabase
          .from("crm_historico_de_estados")
          .select("entidade_id, para, created_at")
          .eq("organization_id", orgId)
          .eq("entidade", "oportunidade")
          .in("entidade_id", lote)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(a, b),
      ),
    ),
  ]);

  for (const a of atividades) {
    const f = fatos.get(a.lead_id);
    if (!f) continue;
    const quando = ms(a.performed_at);
    const { toque, prova } = lerAtividade({ type: a.type, payload: a.payload, quando });
    if (toque) f.toques.push(toque);
    if (prova) f.provas.push({ prova, quando });
  }
  for (const m of mensagens) {
    const quando = ms(m.sent_at);
    const f = doContato(m.contact_id, quando);
    if (!f) continue;
    if (m.direction === "inbound") f.entradas.push(quando);
    else if (m.direction === "outbound") {
      f.toques.push({
        quando,
        canal: "whatsapp",
        fonte: "sistema",
        automatico: ["automation", "ai", "system"].includes(m.sent_via),
        contato: false,
      });
    }
  }
  // O vínculo gravado na marcação diz de qual negócio é o compromisso; sem ele, vale a pessoa.
  const vinculo = new Map<string, string>();
  for (const v of await porLotes(
    compromissos.map((c) => c.id),
    (lote) =>
      lerTudo<{ lead_id: string; target_id: string }>((a, b) =>
        supabase
          .from("crm_lead_links")
          .select("lead_id, target_id")
          .eq("organization_id", orgId)
          .eq("target_kind", "appointment")
          .in("target_id", lote)
          .order("id", { ascending: true })
          .range(a, b),
      ),
  )) {
    if (!vinculo.has(v.target_id)) vinculo.set(v.target_id, v.lead_id);
  }
  for (const c of compromissos) {
    const ligado = vinculo.get(c.id);
    // Vinculado a um negócio que não está nesta conta: não é de nenhum destes leads.
    const f = ligado ? fatos.get(ligado) : doContato(c.contact_id, ms(c.created_at));
    f?.reunioes.push({ inicio: ms(c.starts_at), fim: ms(c.ends_at), status: c.status });
  }
  for (const h of historico) {
    const prova = provaDaEtapa(h.para);
    if (prova) fatos.get(h.entidade_id)?.provas.push({ prova, quando: ms(h.created_at) });
  }
  return [...fatos.values()];
}

export { responsavelDe };
