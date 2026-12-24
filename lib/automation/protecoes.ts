/**
 * AS PROTEÇÕES DAS AUTOMAÇÕES: pausar tudo, limite de mensagens por dia e modo de teste.
 *
 * O estado mora em `organizations.settings.automacoes` (o mesmo lugar do freio da IA) e vale para os DOIS motores:
 * as regras do formato antigo (`lib/automation/engine.ts`) e os diagramas (`lib/followup/engine.ts`).
 *
 *  - PAUSADAS: nada novo começa, e quem já estava no meio de uma automação fica parado onde está até retomar.
 *  - LIMITES: por lead e da empresa inteira, por dia, no fuso da empresa. A mensagem que passaria do limite não se
 *    perde: espera a manhã do dia seguinte.
 *  - MODO DE TESTE: a automação roda, mas o que sairia da empresa (mensagem, webhook, evento da Meta) não sai; o
 *    histórico mostra o que teria saído. Tag, tarefa e etapa continuam acontecendo.
 *
 * Só as automações passam por aqui: campanha, lembrete da Agenda, conversa da equipe e a IA respondendo quem chamou
 * seguem as regras delas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { dayStartInTz } from "@/lib/agent-engine/pacing/engine";
import { CHAVE_DAS_AUTOMACOES } from "@/lib/automation/ai-decide-da-org";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";
import { fusoValido } from "@/lib/tempo/fusos";

export interface ProtecoesDasAutomacoes {
  /** Quando e por quem foram pausadas; `null` = funcionando. */
  pausadas: { em: string; por: string | null } | null;
  /** Mensagens automáticas por lead e por dia; `null` = sem limite. */
  limitePorLead: number | null;
  /** Mensagens automáticas da empresa inteira por dia; `null` = sem limite. */
  limiteDaEmpresa: number | null;
  modoDeTeste: boolean;
}

export const LIMITE_MAXIMO_POR_LEAD = 50;
export const LIMITE_MAXIMO_DA_EMPRESA = 5000;

/** A marca que toda mensagem de automação leva em `messages.metadata`: é por ela que o limite conta. */
export const MARCA_DE_AUTOMATICA = { automatica: true } as const;

/** De quanto em quanto tempo quem está parado confere se já pode seguir. */
export const CONFERIR_PAUSA_MS = 10 * 60_000;

const FUSO_PADRAO = "America/Sao_Paulo";
/** A hora em que a mensagem segurada pelo limite volta a tentar (a janela do número ainda vale depois disto). */
const HORA_DE_VOLTAR = 8;

const inteiro = (v: unknown, maximo: number): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= maximo ? v : null;

/** Lê o bloco `automacoes` de `organizations.settings`. Valor ausente ou estranho = sem aquela proteção. */
export function lerProtecoes(automacoes: unknown): ProtecoesDasAutomacoes {
  const a =
    automacoes && typeof automacoes === "object" && !Array.isArray(automacoes)
      ? (automacoes as Record<string, unknown>)
      : {};
  const p = a.pausadas as { em?: unknown; por?: unknown } | null | undefined;
  return {
    pausadas:
      p && typeof p === "object" && typeof p.em === "string"
        ? { em: p.em, por: typeof p.por === "string" ? p.por : null }
        : null,
    limitePorLead: inteiro(a.limite_por_lead_dia, LIMITE_MAXIMO_POR_LEAD),
    limiteDaEmpresa: inteiro(a.limite_da_empresa_dia, LIMITE_MAXIMO_DA_EMPRESA),
    modoDeTeste: a.modo_de_teste === true,
  };
}

/** As proteções no formato em que ficam gravadas (só os campos que mudaram). */
export function paraGravar(mudancas: Partial<ProtecoesDasAutomacoes>): Record<string, unknown> {
  return {
    ...("pausadas" in mudancas ? { pausadas: mudancas.pausadas ?? null } : {}),
    ...("limitePorLead" in mudancas ? { limite_por_lead_dia: mudancas.limitePorLead ?? null } : {}),
    ...("limiteDaEmpresa" in mudancas
      ? { limite_da_empresa_dia: mudancas.limiteDaEmpresa ?? null }
      : {}),
    ...("modoDeTeste" in mudancas ? { modo_de_teste: mudancas.modoDeTeste === true } : {}),
  };
}

interface EstadoDaEmpresa extends ProtecoesDasAutomacoes {
  fuso: string;
}

/**
 * As proteções da empresa agora. LANÇA quando não dá para ler: na dúvida sobre estar pausada, a automação não envia
 * (quem chama retenta depois), porque "não consegui ler a pausa" não pode virar mensagem na rua.
 */
export async function protecoesDaEmpresa(
  db: SupabaseClient,
  organizationId: string,
): Promise<EstadoDaEmpresa> {
  const { data, error } = await db
    .from("organizations")
    .select("timezone, settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error) throw new Error(`protecoes_ilegiveis: ${error.message}`);
  const linha = (data ?? {}) as { timezone?: string | null; settings?: unknown };
  const settings = (linha.settings ?? {}) as Record<string, unknown>;
  return {
    ...lerProtecoes(settings[CHAVE_DAS_AUTOMACOES]),
    fuso: linha.timezone && fusoValido(linha.timezone) ? linha.timezone : FUSO_PADRAO,
  };
}

/** Quais destas empresas estão com as automações pausadas (para os relógios que varrem todas de uma vez). */
export async function empresasPausadas(
  db: SupabaseClient,
  organizationIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const ids = [...new Set(organizationIds)];
  if (ids.length === 0) return new Set();
  const { data, error } = await db.from("organizations").select("id, settings").in("id", ids);
  if (error) throw new Error(`protecoes_ilegiveis: ${error.message}`);
  return new Set(
    ((data ?? []) as Array<{ id: string; settings: Record<string, unknown> | null }>)
      .filter((o) => lerProtecoes(o.settings?.[CHAVE_DAS_AUTOMACOES]).pausadas)
      .map((o) => o.id),
  );
}

/** A manhã seguinte, no fuso da empresa. */
export function amanhaCedo(agora: Date, fuso: string): Date {
  const hoje = dayStartInTz(agora, fuso);
  // 36 horas depois da meia-noite é sempre o dia seguinte, com ou sem horário de verão.
  const amanha = dayStartInTz(new Date(hoje.getTime() + 36 * 3_600_000), fuso);
  return new Date(amanha.getTime() + HORA_DE_VOLTAR * 3_600_000);
}

async function contarHoje(
  db: SupabaseClient,
  organizationId: string,
  contactId: string | null,
  desde: Date,
): Promise<number> {
  let q = db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("direction", "outbound")
    .gte("created_at", desde.toISOString())
    .neq("status", "failed")
    .eq("metadata->>automatica", "true");
  if (contactId) q = q.eq("contact_id", contactId);
  const { count, error } = await q;
  if (error) throw new Error(`limite_ilegivel: ${error.message}`);
  return count ?? 0;
}

export type MotivoDaEspera = "limite_por_lead" | "limite_da_empresa";

/**
 * A mensagem automática passaria do limite de hoje? Devolve até quando esperar, ou `null` se pode sair.
 * `contactId` nulo: a mensagem não é para o lead (aviso para a equipe), e só o limite da empresa vale.
 */
export async function esperaPeloLimite(
  db: SupabaseClient,
  organizationId: string,
  contactId: string | null,
  estado: EstadoDaEmpresa,
  agora: Date = new Date(),
): Promise<{ ate: string; motivo: MotivoDaEspera } | null> {
  if (estado.modoDeTeste) return null;
  const { limitePorLead, limiteDaEmpresa, fuso } = estado;
  if (limitePorLead === null && limiteDaEmpresa === null) return null;
  const desde = dayStartInTz(agora, fuso);
  if (limitePorLead !== null && contactId) {
    if ((await contarHoje(db, organizationId, contactId, desde)) >= limitePorLead)
      return { ate: amanhaCedo(agora, fuso).toISOString(), motivo: "limite_por_lead" };
  }
  if (limiteDaEmpresa !== null) {
    if ((await contarHoje(db, organizationId, null, desde)) >= limiteDaEmpresa)
      return { ate: amanhaCedo(agora, fuso).toISOString(), motivo: "limite_da_empresa" };
  }
  return null;
}

/** O registro de um passo que, no modo de teste, não saiu da empresa. */
export function simulado(type: string, detail: Record<string, unknown> = {}): ActionResultDetail {
  return { type, status: "skipped", detail: { ...detail, reason: "modo_de_teste" } };
}

export async function emModoDeTeste(
  ctx: Pick<ActionCtx, "admin" | "organizationId">,
): Promise<boolean> {
  return (await protecoesDaEmpresa(ctx.admin, ctx.organizationId)).modoDeTeste;
}
