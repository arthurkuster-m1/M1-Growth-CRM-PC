import type { SupabaseClient } from "@supabase/supabase-js";

import type { SituacaoDoAgendamento } from "@/lib/agenda/tipos";

/**
 * OS AGENDAMENTOS DE UMA CAMPANHA, por duas portas e sem contar duas vezes:
 *   1. o compromisso marcado num tipo ligado a ela (o banco o carimba, migration 0753);
 *   2. o compromisso de um lead dela, quando ele não é de nenhum tipo ligado a campanha.
 *
 * O carimbo manda: a reunião de um lead da campanha A marcada no tipo da campanha B é de B.
 */
export interface AgendamentoDaCampanha {
  id: string;
  criado_em: string;
  comeca_em: string;
  situacao: SituacaoDoAgendamento;
  tipo_id: string | null;
  contato_id: string | null;
  responsavel_id: string | null;
  lead_id: string | null;
  /** Contou por ser de um tipo ligado (e não só por o lead ser da campanha). */
  pelo_tipo: boolean;
}

interface Linha {
  id: string;
  created_at: string;
  starts_at: string;
  status: SituacaoDoAgendamento;
  event_type_id: string | null;
  contact_id: string | null;
  owner_user_id: string | null;
  demand_campaign_id?: string | null;
}

const COLUNAS = "id, created_at, starts_at, status, event_type_id, contact_id, owner_user_id";
const LOTE = 150;

const lotes = (ids: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(ids.length / LOTE) }, (_, i) =>
    ids.slice(i * LOTE, (i + 1) * LOTE),
  );

/** Só os carimbados com a campanha. Sem a migration 0753, nenhum (a coluna não existe ainda). */
export async function carimbadosDaCampanha(
  db: SupabaseClient,
  orgId: string,
  campanhaId: string,
): Promise<Linha[]> {
  const { data, error } = await db
    .from("calendar_appointments")
    .select(COLUNAS)
    .eq("organization_id", orgId)
    .eq("demand_campaign_id", campanhaId)
    .order("created_at", { ascending: false })
    .limit(5000);
  return error ? [] : ((data ?? []) as Linha[]);
}

/** Destes compromissos, quais já têm campanha carimbada (qualquer uma). */
export async function osCarimbados(
  db: SupabaseClient,
  orgId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  const respostas = await Promise.all(
    lotes([...new Set(ids)]).map((lote) =>
      db
        .from("calendar_appointments")
        .select("id")
        .eq("organization_id", orgId)
        .in("id", lote)
        .not("demand_campaign_id", "is", null),
    ),
  );
  return new Set(
    respostas.flatMap((r) => (r.error ? [] : (r.data ?? []).map((l) => String(l.id)))),
  );
}

export async function agendamentosDaCampanha(
  db: SupabaseClient,
  orgId: string,
  campanhaId: string,
  /** As oportunidades que pertencem à campanha. */
  leadsDaCampanha: readonly string[],
): Promise<AgendamentoDaCampanha[]> {
  const [carimbados, vinculos] = await Promise.all([
    carimbadosDaCampanha(db, orgId, campanhaId),
    vinculosPor(db, orgId, "lead_id", leadsDaCampanha),
  ]);
  const jaContados = new Set(carimbados.map((c) => c.id));
  const faltam = [...vinculos.keys()].filter((id) => !jaContados.has(id));
  const [dosLeads, deOutraCampanha, leadDosCarimbados] = await Promise.all([
    Promise.all(
      lotes(faltam).map((lote) =>
        db
          .from("calendar_appointments")
          .select(COLUNAS)
          .eq("organization_id", orgId)
          .in("id", lote),
      ),
    ),
    osCarimbados(db, orgId, faltam),
    vinculosPor(db, orgId, "target_id", [...jaContados]),
  ]);
  const erro = dosLeads.find((r) => r.error)?.error;
  if (erro) throw new Error(erro.message);
  const daLinha = (l: Linha, pelo_tipo: boolean): AgendamentoDaCampanha => ({
    id: l.id,
    criado_em: l.created_at,
    comeca_em: l.starts_at,
    situacao: l.status,
    tipo_id: l.event_type_id,
    contato_id: l.contact_id,
    responsavel_id: l.owner_user_id,
    lead_id: vinculos.get(l.id) ?? leadDosCarimbados.get(l.id) ?? null,
    pelo_tipo,
  });
  return [
    ...carimbados.map((l) => daLinha(l, true)),
    ...dosLeads
      .flatMap((r) => (r.data ?? []) as Linha[])
      .filter((l) => !deOutraCampanha.has(l.id))
      .map((l) => daLinha(l, false)),
  ].sort((a, b) => b.criado_em.localeCompare(a.criado_em));
}

/** Compromisso → oportunidade, pelo vínculo do CRM. */
async function vinculosPor(
  db: SupabaseClient,
  orgId: string,
  coluna: "lead_id" | "target_id",
  ids: readonly string[],
): Promise<Map<string, string>> {
  const respostas = await Promise.all(
    lotes(ids).map((lote) =>
      db
        .from("crm_lead_links")
        .select("lead_id, target_id")
        .eq("organization_id", orgId)
        .eq("target_kind", "appointment")
        .in(coluna, lote)
        .limit(1000),
    ),
  );
  const erro = respostas.find((r) => r.error)?.error;
  if (erro) throw new Error(erro.message);
  return new Map(
    respostas.flatMap((r) =>
      ((r.data ?? []) as Array<{ lead_id: string; target_id: string }>).map(
        (v) => [v.target_id, v.lead_id] as const,
      ),
    ),
  );
}

export interface NumerosDosAgendamentos {
  /** Tudo que foi marcado, inclusive o que depois se cancelou. */
  agendamentos: number;
  /** Pessoas diferentes que marcaram. */
  pessoas: number;
  realizados: number;
  faltas: number;
  cancelados: number;
  /** Ainda vão acontecer. */
  por_vir: number;
}

export function contarAgendamentos(
  lista: ReadonlyArray<Pick<AgendamentoDaCampanha, "id" | "contato_id" | "situacao" | "comeca_em">>,
  agora: Date,
): NumerosDosAgendamentos {
  const com = (s: SituacaoDoAgendamento) => lista.filter((a) => a.situacao === s).length;
  return {
    agendamentos: lista.length,
    pessoas: new Set(lista.map((a) => a.contato_id ?? a.id)).size,
    realizados: com("completed"),
    faltas: com("no_show"),
    cancelados: com("cancelled"),
    por_vir: lista.filter(
      (a) =>
        (a.situacao === "pending" || a.situacao === "confirmed") &&
        Date.parse(a.comeca_em) >= agora.getTime(),
    ).length,
  };
}

/** O que a tela da campanha recebe. */
export interface AgendamentosNaTela {
  /** `false` = falta a migration 0753: dá para ver os números pelos leads, não para ligar tipos. */
  disponivel: boolean;
  fuso: string;
  numeros: NumerosDosAgendamentos;
  tipos: Array<{
    id: string;
    nome: string;
    ligado: boolean;
    outra_campanha: string | null;
    evento: string | null;
    agendamentos: number;
  }>;
  agendamentos: Array<{
    id: string;
    nome: string;
    lead_id: string | null;
    comeca_em: string;
    situacao: SituacaoDoAgendamento;
    tipo: string | null;
  }>;
}
