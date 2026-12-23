/**
 * A LISTA e as EXECUÇÕES das automações, na forma que as telas mostram. Junta o que o banco ainda guarda em dois
 * lugares (os fluxos em diagrama e as regras do formato antigo, até serem convertidas) numa linha só, com os
 * mesmos nomes. Toda leitura filtra a organização.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { camposDaCondicaoEmFrase } from "@/lib/automation/condicao-em-frase";
import { gatilhoDoConfig, type CategoriaDeGatilho } from "@/lib/automation/catalogo-de-gatilhos";
import { identidadeDoPasso, type GrupoDePasso } from "@/lib/automation/catalogo-de-passos";
import { fraseDoMotivo } from "@/lib/automation/motivos-de-parada";
import { flowGraphSchema, type FlowGraph } from "@/lib/followup/graph-schema";

export type EstadoDaAutomacao = "ligada" | "desligada" | "rascunho";

export interface LinhaDeAutomacao {
  id: string;
  /** `regra`: ainda no formato antigo; abrir converte para o diagrama. */
  origem: "fluxo" | "regra";
  nome: string;
  estado: EstadoDaAutomacao;
  gatilho: { titulo: string; categoria: CategoriaDeGatilho; icone: string } | null;
  /** As condições do gatilho em frase ("Etapa de destino é Proposta"). */
  detalhe: string | null;
  passos: Array<{ titulo: string; icone: string; grupo: GrupoDePasso }>;
  execucoes30d: number;
  falhas30d: number;
  ultimaExecucao: string | null;
  alteradaEm: string;
}

/** Os passos na ordem em que o fluxo anda (o caminho principal primeiro), sem gatilho e sem fim. */
export function passosEmOrdem(graph: FlowGraph): LinhaDeAutomacao["passos"] {
  const porId = new Map(graph.nodes.map((n) => [n.id, n]));
  const vistos = new Set<string>();
  const fila = graph.nodes.filter((n) => n.type === "trigger").map((n) => n.id);
  const passos: LinhaDeAutomacao["passos"] = [];
  while (fila.length > 0) {
    const id = fila.shift()!;
    if (vistos.has(id)) continue;
    vistos.add(id);
    const no = porId.get(id);
    if (!no) continue;
    if (no.type !== "trigger" && no.type !== "end") {
      const { titulo, icone, grupo } = identidadeDoPasso(no.type, no.config);
      passos.push({ titulo, icone, grupo });
    }
    fila.push(...graph.edges.filter((e) => e.source === id).map((e) => e.target));
  }
  return passos;
}

async function nomesDasEtapas(
  db: SupabaseClient,
  orgId: string,
  ids: string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await db
    .from("crm_stages")
    .select("id, name")
    .eq("organization_id", orgId)
    .in("id", ids);
  return new Map((data ?? []).map((e) => [e.id as string, e.name as string]));
}

type Condicao = { field: string; op: "eq" | "neq" | "contains"; value: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function condicoesDo(config: unknown): Condicao[] {
  const c = config as {
    kind?: string;
    params?: { conditions?: unknown; stage_id?: unknown };
  } | null;
  if (c?.kind === "stage_change" && typeof c.params?.stage_id === "string") {
    return [{ field: "event.to_stage_id", op: "eq", value: c.params.stage_id }];
  }
  return Array.isArray(c?.params?.conditions) ? (c.params.conditions as Condicao[]) : [];
}

export async function listarAutomacoes(
  db: SupabaseClient,
  orgId: string,
  agora: Date = new Date(),
): Promise<LinhaDeAutomacao[]> {
  const desde = new Date(agora.getTime() - 30 * 86_400_000).toISOString();
  const [fluxos, regras, execucoes] = await Promise.all([
    db
      .from("followup_flow_pointers")
      .select("id, name, status, trigger_config, draft_graph, active_version_id, updated_at")
      .eq("organization_id", orgId)
      .in("surface", ["crm_automation", "followup"])
      .order("updated_at", { ascending: false }),
    db
      .from("automation_rules")
      .select("*")
      .eq("organization_id", orgId)
      .order("updated_at", { ascending: false }),
    db
      .from("followup_enrollments")
      .select("pointer_id, status, started_at")
      .eq("organization_id", orgId)
      .gte("started_at", desde)
      .order("started_at", { ascending: false })
      .limit(5000),
  ]);
  for (const r of [fluxos, regras, execucoes]) if (r.error) throw new Error(r.error.message);

  // Fluxo publicado por fora do editor não tem rascunho: a lista mostra a versão que está no ar.
  const semRascunho = (fluxos.data ?? []).flatMap((f) =>
    !f.draft_graph && f.active_version_id ? [f.active_version_id as string] : [],
  );
  const versoes = new Map<string, unknown>();
  if (semRascunho.length > 0) {
    const { data } = await db
      .from("followup_flow_versions")
      .select("id, graph")
      .eq("organization_id", orgId)
      .in("id", semRascunho);
    for (const v of data ?? []) versoes.set(v.id as string, v.graph);
  }

  const contas = new Map<string, { total: number; falhas: number; ultima: string }>();
  for (const e of execucoes.data ?? []) {
    const c = contas.get(e.pointer_id as string) ?? {
      total: 0,
      falhas: 0,
      ultima: e.started_at as string,
    };
    c.total += 1;
    if (e.status === "dead") c.falhas += 1;
    contas.set(e.pointer_id as string, c);
  }

  // `migrated_to_pointer_id` preenchido = a regra já virou diagrama; mostrar as duas seria mostrar em dobro.
  const antigas = (regras.data ?? []).filter((r) => !r.migrated_to_pointer_id);
  const configs = [
    ...(fluxos.data ?? []).map((f) => f.trigger_config as unknown),
    ...antigas.map((r) => ({
      kind: "event",
      params: { event_type: r.trigger_event, conditions: r.conditions },
    })),
  ];
  const etapas = await nomesDasEtapas(db, orgId, [
    ...new Set(
      configs.flatMap((c) => condicoesDo(c).map((x) => x.value)).filter((v) => UUID.test(v)),
    ),
  ]);

  const doGatilho = (config: unknown) => {
    const g = gatilhoDoConfig(config);
    return {
      gatilho: g ? { titulo: g.titulo, categoria: g.categoria, icone: g.icone } : null,
      detalhe: camposDaCondicaoEmFrase(config, condicoesDo(config), etapas),
    };
  };

  const linhas: LinhaDeAutomacao[] = (fluxos.data ?? []).map((f) => {
    const grafo = flowGraphSchema.safeParse(
      f.draft_graph ?? versoes.get(f.active_version_id as string),
    );
    const conta = contas.get(f.id as string);
    return {
      id: f.id as string,
      origem: "fluxo",
      nome: f.name as string,
      estado: f.status === "active" ? "ligada" : f.status === "disabled" ? "desligada" : "rascunho",
      ...doGatilho(f.trigger_config),
      passos: grafo.success ? passosEmOrdem(grafo.data) : [],
      execucoes30d: conta?.total ?? 0,
      falhas30d: conta?.falhas ?? 0,
      ultimaExecucao: conta?.ultima ?? null,
      alteradaEm: f.updated_at as string,
    };
  });

  for (const r of antigas) {
    linhas.push({
      id: r.id as string,
      origem: "regra",
      nome: r.name as string,
      estado: r.is_active ? "ligada" : "desligada",
      ...doGatilho({
        kind: "event",
        params: { event_type: r.trigger_event, conditions: r.conditions, config: r.trigger_config },
      }),
      passos: ((r.actions ?? []) as Array<{ type: string }>).map((a) => {
        const { titulo, icone, grupo } = identidadeDoPasso("crm_action", { action: a });
        return { titulo, icone, grupo };
      }),
      execucoes30d: 0,
      falhas30d: 0,
      ultimaExecucao: (r.last_run_at as string | null) ?? null,
      alteradaEm: r.updated_at as string,
    });
  }
  return linhas;
}

// ─── execuções ───────────────────────────────────────────────────────────────

export type SituacaoDaExecucao = "concluida" | "andando" | "esperando" | "falhou" | "parada";
export type ResultadoDoPasso = "ok" | "pulou" | "falhou" | "esperando";

export interface PassoExecutado {
  noId: string;
  titulo: string;
  icone: string;
  quando: string;
  resultado: ResultadoDoPasso;
  explicacao: string | null;
}

export interface ExecucaoDeAutomacao {
  id: string;
  automacao: { id: string; nome: string };
  quem: string;
  situacao: SituacaoDaExecucao;
  comecou: string;
  proximoPassoEm: string | null;
  erro: string | null;
  passos: PassoExecutado[];
}

const SITUACAO: Record<string, SituacaoDaExecucao> = {
  completed: "concluida",
  dead: "falhou",
  cancelled: "parada",
  paused_handoff: "parada",
  paused_manual: "parada",
  waiting_reply: "esperando",
  dormente: "esperando",
};

type EventoDaInscricao = {
  enrollment_id: string;
  node_id: string | null;
  event_type: string;
  payload: Record<string, unknown> | null;
  created_at: string;
};

/** Os nomes são os do motor (`eventTypeFor`, em `lib/followup/engine.ts`). */
const ESPERANDO = new Set(["wait_started", "classify_enqueued", "turn_enqueued"]);
const ANDOU = new Set([
  "node_advanced",
  "timing_plan_desistido",
  "action_sent",
  "enrolled_by_event",
]);

/** Os eventos crus do motor viram a linha do tempo que a pessoa lê: um item por passo, com o resultado. */
export function linhaDoTempo(
  eventos: readonly EventoDaInscricao[],
  nos: ReadonlyMap<string, { titulo: string; icone: string }>,
): PassoExecutado[] {
  const passos: PassoExecutado[] = [];
  for (const e of eventos) {
    if (!e.node_id) continue;
    const no = nos.get(e.node_id) ?? { titulo: "Passo", icone: "Lightning" };
    const base = { noId: e.node_id, ...no, quando: e.created_at };
    const p = e.payload ?? {};
    if (e.event_type === "crm_action_result") {
      // O passo já entrou pelo `node_advanced`; o resultado o completa.
      const anterior = passos.findLast((x) => x.noId === e.node_id);
      const resultado: ResultadoDoPasso =
        p.status === "success"
          ? "ok"
          : p.status === "failed"
            ? "falhou"
            : p.status === "postponed"
              ? "esperando"
              : "pulou";
      const explicacao =
        resultado === "ok"
          ? null
          : fraseDoMotivo(p.detail as Record<string, unknown> | undefined, p.error);
      if (anterior) Object.assign(anterior, { resultado, explicacao });
      else passos.push({ ...base, resultado, explicacao });
    } else if (e.event_type === "crm_action_adiada") {
      passos.push({
        ...base,
        resultado: "esperando",
        explicacao: "Fora do horário de envio ou no limite do dia. Sai sozinho quando puder.",
      });
    } else if (ESPERANDO.has(e.event_type)) {
      const anterior = passos.at(-1);
      if (anterior?.noId !== e.node_id || anterior.resultado !== "esperando") {
        passos.push({ ...base, resultado: "esperando", explicacao: null });
      }
    } else if (e.event_type === "node_failed" || e.event_type === "flow_dead") {
      passos.push({
        ...base,
        resultado: "falhou",
        explicacao: fraseDoMotivo(undefined, p.error ?? p.reason),
      });
    } else if (ANDOU.has(e.event_type)) {
      const anterior = passos.at(-1);
      // "Esperou" e depois "andou" é o mesmo passo, terminado.
      if (anterior?.noId === e.node_id && anterior.resultado === "esperando")
        anterior.resultado = "ok";
      else if (anterior?.noId !== e.node_id)
        passos.push({ ...base, resultado: "ok", explicacao: null });
    }
  }
  return passos;
}

export async function listarExecucoes(
  db: SupabaseClient,
  orgId: string,
  opcoes: { automacaoId?: string; limite?: number } = {},
): Promise<ExecucaoDeAutomacao[]> {
  let q = db
    .from("followup_enrollments")
    .select(
      "id, pointer_id, version_id, contact_id, subject_kind, subject_id, status, started_at, next_eval_at, last_error, cancel_reason, contacts:contact_id(name, display_name, phone_number), followup_flow_pointers!inner(name, surface)",
    )
    .eq("organization_id", orgId)
    .in("followup_flow_pointers.surface", ["crm_automation", "followup"])
    .order("started_at", { ascending: false })
    .limit(opcoes.limite ?? 50);
  if (opcoes.automacaoId) q = q.eq("pointer_id", opcoes.automacaoId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const linhas = (data ?? []) as unknown as Array<{
    id: string;
    pointer_id: string;
    version_id: string;
    contact_id: string | null;
    subject_kind: string | null;
    subject_id: string | null;
    status: string;
    started_at: string;
    next_eval_at: string | null;
    last_error: string | null;
    cancel_reason: string | null;
    contacts: {
      name: string | null;
      display_name: string | null;
      phone_number: string | null;
    } | null;
    followup_flow_pointers: { name: string };
  }>;
  if (linhas.length === 0) return [];

  const idsDe = (kind: string) => [
    ...new Set(
      linhas.flatMap((l) => (l.subject_kind === kind && l.subject_id ? [l.subject_id] : [])),
    ),
  ];
  const buscar = async (tabela: string, colunas: string, ids: string[]) => {
    if (ids.length === 0) return [];
    const r = await db.from(tabela).select(colunas).eq("organization_id", orgId).in("id", ids);
    if (r.error) throw new Error(r.error.message);
    return (r.data ?? []) as unknown as Array<Record<string, unknown>>;
  };
  const [eventos, versoes, leads, contatos, compromissos] = await Promise.all([
    db
      .from("followup_enrollment_events")
      .select("enrollment_id, node_id, event_type, payload, created_at")
      .eq("organization_id", orgId)
      .in(
        "enrollment_id",
        linhas.map((l) => l.id),
      )
      .order("created_at", { ascending: true })
      .limit(5000),
    buscar("followup_flow_versions", "id, graph", [...new Set(linhas.map((l) => l.version_id))]),
    buscar("crm_leads", "id, title", idsDe("lead")),
    buscar("contacts", "id, name, display_name, phone_number", idsDe("contact")),
    buscar("calendar_appointments", "id, title", idsDe("appointment")),
  ]);
  if (eventos.error) throw new Error(eventos.error.message);

  const nosDaVersao = new Map(
    versoes.map((v) => {
      const g = flowGraphSchema.safeParse(v.graph);
      return [
        v.id as string,
        new Map(
          (g.success ? g.data.nodes : []).map((n) => {
            const { titulo, icone } = identidadeDoPasso(n.type, n.config);
            return [
              n.id,
              n.type === "trigger"
                ? { titulo: "Começou", icone: "Play" }
                : { titulo: n.label || titulo, icone },
            ];
          }),
        ),
      ];
    }),
  );
  const nomes = new Map<string, string>();
  for (const l of leads) nomes.set(l.id as string, (l.title as string | null) ?? "Lead sem nome");
  for (const c of contatos) {
    nomes.set(
      c.id as string,
      String(c.display_name ?? c.name ?? c.phone_number ?? "Contato sem nome"),
    );
  }
  for (const a of compromissos)
    nomes.set(a.id as string, (a.title as string | null) ?? "Compromisso");

  const porInscricao = new Map<string, EventoDaInscricao[]>();
  for (const e of (eventos.data ?? []) as EventoDaInscricao[]) {
    const lista = porInscricao.get(e.enrollment_id) ?? [];
    lista.push(e);
    porInscricao.set(e.enrollment_id, lista);
  }

  return linhas.map((l) => ({
    id: l.id,
    automacao: { id: l.pointer_id, nome: l.followup_flow_pointers.name },
    quem:
      (l.subject_id ? nomes.get(l.subject_id) : undefined) ??
      l.contacts?.display_name ??
      l.contacts?.name ??
      l.contacts?.phone_number ??
      "Registro apagado",
    situacao: SITUACAO[l.status] ?? "andando",
    comecou: l.started_at,
    proximoPassoEm: l.status === "completed" ? null : l.next_eval_at,
    erro:
      l.status === "dead" || l.last_error
        ? fraseDoMotivo(undefined, l.last_error ?? l.cancel_reason)
        : l.status === "cancelled"
          ? l.cancel_reason
          : null,
    passos: linhaDoTempo(porInscricao.get(l.id) ?? [], nosDaVersao.get(l.version_id) ?? new Map()),
  }));
}
