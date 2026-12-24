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
import {
  saidaDoEvento,
  type FotoDoLead,
  type SaidaDoPasso,
} from "@/lib/automation/variaveis";
import {
  flowGraphSchema,
  type FlowEdge,
  type FlowGraph,
  type FlowNode,
} from "@/lib/followup/graph-schema";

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

type Condicao = { field: string; op: "eq" | "neq" | "contains"; value: string; values?: string[] };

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

/** O que passou por um passo: o lead na entrada, o lead na saída e o que o passo produziu. */
export interface DadosDoPasso {
  entrada: FotoDoLead | null;
  saida: FotoDoLead | null;
  valores: SaidaDoPasso;
}

export interface PassoExecutado {
  noId: string;
  titulo: string;
  icone: string;
  quando: string;
  resultado: ResultadoDoPasso;
  explicacao: string | null;
  /** Só no detalhe de uma execução. */
  dados?: DadosDoPasso;
}

export type OrigemDaExecucao = "gatilho" | "manual" | "rotina" | "teste";

/** Vezes em que o gatilho rodou sem começar nada, rotinas e testes de um passo: não há lead andando. */
export interface RodadaDeAutomacao {
  id: string;
  automacao: { id: string; nome: string };
  origem: OrigemDaExecucao;
  comecou: string;
  /** «Rodou e não encontrou nenhum lead», «A condição do gatilho não bateu». */
  resumo: string;
  tom: "ok" | "nada" | "falhou";
  encontrados: number;
  iniciados: number;
}

export interface LeadDaRodada {
  nome: string;
  resultado: ResultadoDoPasso | null;
  explicacao: string | null;
}

export type DetalheDaRodada = RodadaDeAutomacao & { leads: LeadDaRodada[] };

export type DetalheDaExecucao = ExecucaoDeAutomacao & {
  nos: Array<Pick<FlowNode, "id" | "type" | "label" | "position"> & { config: unknown }>;
  setas: FlowEdge[];
};

export interface ExecucaoDeAutomacao {
  id: string;
  origem: OrigemDaExecucao;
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
  "enrolled_by_manual",
  "enrolled_by_rotina",
]);

/** Os eventos crus do motor viram a linha do tempo que a pessoa lê: um item por passo, com o resultado. */
export function linhaDoTempo(
  eventos: readonly EventoDaInscricao[],
  nos: ReadonlyMap<string, { titulo: string; icone: string }>,
  /** Onde a execução morreu: a falha de um passo não gera evento, só fica na inscrição. */
  parou?: { noId: string; quando: string; motivo: string | null },
): PassoExecutado[] {
  const passos: PassoExecutado[] = [];
  const guarda = (e: EventoDaInscricao) => {
    const passo = passos.findLast((x) => x.noId === e.node_id);
    if (!passo) return;
    const foto = (e.payload?.dados as FotoDoLead | undefined) ?? null;
    const valores = saidaDoEvento(e.event_type, e.payload);
    const d = passo.dados ?? { entrada: null, saida: null, valores: {} };
    passo.dados = {
      entrada: d.entrada ?? foto,
      saida: foto ?? d.saida,
      valores: { ...d.valores, ...valores },
    };
  };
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
        explicacao: MOTIVO_DO_ADIAMENTO[String(p.motivo ?? "")] ?? MOTIVO_DO_ADIAMENTO.padrao!,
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
    guarda(e);
  }
  if (parou) {
    const falha = { resultado: "falhou" as const, explicacao: parou.motivo };
    const anterior = passos.at(-1);
    if (anterior?.noId === parou.noId) Object.assign(anterior, falha);
    else {
      const no = nos.get(parou.noId) ?? { titulo: "Passo", icone: "Lightning" };
      const entrada = anterior?.dados?.saida ?? null;
      passos.push({
        noId: parou.noId,
        ...no,
        quando: parou.quando,
        ...falha,
        dados: { entrada, saida: null, valores: {} },
      });
    }
  }
  return passos;
}

const MOTIVO_DO_ADIAMENTO: Record<string, string> = {
  padrao: "Fora do horário de envio ou no limite do dia. Sai sozinho quando puder.",
  pausadas: "As automações foram pausadas. Continua daqui quando você retomar.",
  limite_por_lead:
    "Este lead já recebeu o limite de mensagens automáticas de hoje. Sai amanhã cedo.",
  limite_da_empresa:
    "A empresa já usou o limite de mensagens automáticas de hoje. Sai amanhã cedo.",
};

const COLUNAS_DA_EXECUCAO =
  "id, pointer_id, version_id, contact_id, subject_kind, subject_id, current_node_id, status, started_at, updated_at, next_eval_at, last_error, cancel_reason, source_event_id, contacts:contact_id(name, display_name, phone_number), followup_flow_pointers!inner(name, surface)";

interface LinhaDaInscricao {
  id: string;
  pointer_id: string;
  version_id: string;
  contact_id: string | null;
  subject_kind: string | null;
  subject_id: string | null;
  current_node_id: string;
  status: string;
  started_at: string;
  updated_at: string;
  next_eval_at: string | null;
  last_error: string | null;
  cancel_reason: string | null;
  source_event_id: string | null;
  contacts: Pessoa | null;
  followup_flow_pointers: { name: string };
}
type Pessoa = { name: string | null; display_name: string | null; phone_number: string | null };
const nomeDaPessoa = (p: Partial<Pessoa> | null | undefined) =>
  p?.display_name ?? p?.name ?? p?.phone_number ?? null;

export async function listarExecucoes(
  db: SupabaseClient,
  orgId: string,
  opcoes: { automacaoId?: string; limite?: number } = {},
): Promise<ExecucaoDeAutomacao[]> {
  let q = db
    .from("followup_enrollments")
    .select(COLUNAS_DA_EXECUCAO)
    .eq("organization_id", orgId)
    .in("followup_flow_pointers.surface", ["crm_automation", "followup"])
    .order("started_at", { ascending: false })
    .limit(opcoes.limite ?? 50);
  if (opcoes.automacaoId) q = q.eq("pointer_id", opcoes.automacaoId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const montadas = await montarExecucoes(db, orgId, (data ?? []) as unknown as LinhaDaInscricao[]);
  // Os dados de cada passo só vão no detalhe: na lista seriam o cadastro inteiro de cada lead.
  return montadas.map(({ execucao }) => ({
    ...execucao,
    passos: execucao.passos.map(({ dados: _dados, ...p }) => p),
  }));
}

export async function detalheDaExecucao(
  db: SupabaseClient,
  orgId: string,
  id: string,
): Promise<DetalheDaExecucao | null> {
  const { data, error } = await db
    .from("followup_enrollments")
    .select(COLUNAS_DA_EXECUCAO)
    .eq("organization_id", orgId)
    .in("followup_flow_pointers.surface", ["crm_automation", "followup"])
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const [m] = await montarExecucoes(db, orgId, [data as unknown as LinhaDaInscricao]);
  return m ? { ...m.execucao, nos: m.grafo?.nodes ?? [], setas: m.grafo?.edges ?? [] } : null;
}

async function buscarPorIds(
  db: SupabaseClient,
  orgId: string,
  tabela: string,
  colunas: string,
  ids: string[],
): Promise<Array<Record<string, unknown>>> {
  if (ids.length === 0) return [];
  const r = await db.from(tabela).select(colunas).eq("organization_id", orgId).in("id", ids);
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as unknown as Array<Record<string, unknown>>;
}

/** O nome de cada lead, contato e compromisso, por id. */
async function nomesDosSujeitos(
  db: SupabaseClient,
  orgId: string,
  ids: { leads: string[]; contatos: string[]; compromissos: string[] },
): Promise<Map<string, string>> {
  const [leads, contatos, compromissos] = await Promise.all([
    buscarPorIds(db, orgId, "crm_leads", "id, title", [...new Set(ids.leads)]),
    buscarPorIds(
      db,
      orgId,
      "contacts",
      "id, name, display_name, phone_number",
      [...new Set(ids.contatos)],
    ),
    buscarPorIds(db, orgId, "calendar_appointments", "id, title", [...new Set(ids.compromissos)]),
  ]);
  const nomes = new Map<string, string>();
  for (const l of leads) nomes.set(l.id as string, (l.title as string | null) ?? "Lead sem nome");
  for (const c of contatos) nomes.set(c.id as string, nomeDaPessoa(c) ?? "Contato sem nome");
  for (const a of compromissos)
    nomes.set(a.id as string, (a.title as string | null) ?? "Compromisso");
  return nomes;
}

async function montarExecucoes(
  db: SupabaseClient,
  orgId: string,
  linhas: LinhaDaInscricao[],
): Promise<Array<{ execucao: ExecucaoDeAutomacao; grafo: FlowGraph | null }>> {
  if (linhas.length === 0) return [];
  const idsDe = (kind: string) =>
    linhas.flatMap((l) => (l.subject_kind === kind && l.subject_id ? [l.subject_id] : []));
  const [eventos, versoes, nomes] = await Promise.all([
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
    buscarPorIds(db, orgId, "followup_flow_versions", "id, graph", [
      ...new Set(linhas.map((l) => l.version_id)),
    ]),
    nomesDosSujeitos(db, orgId, {
      leads: idsDe("lead"),
      contatos: idsDe("contact"),
      compromissos: idsDe("appointment"),
    }),
  ]);
  if (eventos.error) throw new Error(eventos.error.message);

  const grafos = new Map(
    versoes.map((v) => {
      const g = flowGraphSchema.safeParse(v.graph);
      return [v.id as string, g.success ? g.data : null];
    }),
  );
  const nosDaVersao = new Map(
    [...grafos].map(([id, g]) => [
      id,
      new Map(
        (g?.nodes ?? []).map((n) => {
          const { titulo, icone } = identidadeDoPasso(n.type, n.config);
          return [
            n.id,
            n.type === "trigger"
              ? { titulo: "Começou", icone: "Play" }
              : { titulo: n.label || titulo, icone },
          ];
        }),
      ),
    ]),
  );
  const porInscricao = new Map<string, EventoDaInscricao[]>();
  for (const e of (eventos.data ?? []) as EventoDaInscricao[]) {
    const lista = porInscricao.get(e.enrollment_id) ?? [];
    lista.push(e);
    porInscricao.set(e.enrollment_id, lista);
  }

  return linhas.map((l) => {
    const seus = porInscricao.get(l.id) ?? [];
    const comecouPor = seus.find((e) => e.event_type.startsWith("enrolled_by_"))?.event_type;
    const erro =
      l.status === "dead" || l.last_error
        ? fraseDoMotivo(undefined, l.last_error ?? l.cancel_reason)
        : l.status === "cancelled"
          ? l.cancel_reason
          : null;
    return {
      grafo: grafos.get(l.version_id) ?? null,
      execucao: {
        id: l.id,
        origem:
          comecouPor === "enrolled_by_manual"
            ? "manual"
            : comecouPor === "enrolled_by_rotina"
              ? "rotina"
              : "gatilho",
        automacao: { id: l.pointer_id, nome: l.followup_flow_pointers.name },
        quem:
          (l.subject_id ? nomes.get(l.subject_id) : undefined) ??
          nomeDaPessoa(l.contacts) ??
          "Registro apagado",
        situacao: SITUACAO[l.status] ?? "andando",
        comecou: l.started_at,
        proximoPassoEm: l.status === "completed" ? null : l.next_eval_at,
        erro,
        passos: linhaDoTempo(
          seus,
          nosDaVersao.get(l.version_id) ?? new Map(),
          l.status === "dead"
            ? { noId: l.current_node_id, quando: l.updated_at, motivo: erro }
            : undefined,
        ),
      },
    };
  });
}

// ─── rodadas (migration 0738) ────────────────────────────────────────────────

const COLUNAS_DA_RODADA =
  "id, pointer_id, origem, encontrados, iniciados, motivo, dados, created_at, followup_flow_pointers!inner(name)";

interface LinhaDaRodada {
  id: string;
  pointer_id: string;
  origem: OrigemDaExecucao;
  encontrados: number;
  iniciados: number;
  motivo: string | null;
  dados: {
    passo?: { nome?: string };
    alvos?: Array<{
      lead_id?: string | null;
      contact_id?: string | null;
      appointment_id?: string | null;
      resultado?: ResultadoDoPasso;
      explicacao?: string | null;
    }>;
    cortado?: boolean;
  } | null;
  created_at: string;
  followup_flow_pointers: { name: string };
}

const NAO_COMECOU: Record<string, string> = {
  condicao: "O gatilho aconteceu, mas a condição dele não bateu com este lead.",
  sem_conversa: "O gatilho aconteceu, mas o lead não tem conversa e a automação precisa de uma.",
  sem_agente: "O gatilho aconteceu, mas a automação precisa de um agente de IA publicado.",
  ja_andando: "O gatilho aconteceu, mas este lead já estava dentro da automação.",
  ninguem: "Rodou e não encontrou nenhum lead. Confira as condições do gatilho.",
  falhou: "Rodou, mas parou no gatilho por um erro.",
};
const leads = (n: number) => `${n} ${n === 1 ? "lead" : "leads"}`;

function lerRodada(l: LinhaDaRodada): RodadaDeAutomacao {
  const nada = l.iniciados === 0;
  const resumo =
    l.origem === "teste"
      ? `Teste do passo «${l.dados?.passo?.nome ?? "Passo"}» com ${leads(l.encontrados)}.`
      : l.motivo && NAO_COMECOU[l.motivo]
        ? NAO_COMECOU[l.motivo]!
        : `Encontrou ${leads(l.encontrados)} e começou em ${l.iniciados}.`;
  return {
    id: l.id,
    automacao: { id: l.pointer_id, nome: l.followup_flow_pointers.name },
    origem: l.origem,
    comecou: l.created_at,
    resumo: l.dados?.cortado ? `${resumo} Há mais leads do que cabem em uma rodada.` : resumo,
    tom: l.motivo === "falhou" || (l.origem === "teste" && nada) ? "falhou" : nada ? "nada" : "ok",
    encontrados: l.encontrados,
    iniciados: l.iniciados,
  };
}

/** Sem a tabela (servidor sem a 0738) a lista mostra só as execuções, como antes. */
export async function listarRodadas(
  db: SupabaseClient,
  orgId: string,
  opcoes: { automacaoId?: string; limite?: number } = {},
): Promise<RodadaDeAutomacao[]> {
  let q = db
    .from("automacao_rodadas")
    .select(COLUNAS_DA_RODADA)
    .eq("organization_id", orgId)
    // A manual e a do gatilho que começaram já aparecem como execuções, uma por lead.
    .or("iniciados.eq.0,origem.in.(rotina,teste)")
    .order("created_at", { ascending: false })
    .limit(opcoes.limite ?? 50);
  if (opcoes.automacaoId) q = q.eq("pointer_id", opcoes.automacaoId);
  const { data, error } = await q;
  if (error) return [];
  return ((data ?? []) as unknown as LinhaDaRodada[]).map(lerRodada);
}

export async function detalheDaRodada(
  db: SupabaseClient,
  orgId: string,
  id: string,
): Promise<DetalheDaRodada | null> {
  const { data, error } = await db
    .from("automacao_rodadas")
    .select(COLUNAS_DA_RODADA)
    .eq("organization_id", orgId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const linha = data as unknown as LinhaDaRodada;
  const alvos = linha.dados?.alvos ?? [];
  const nomes = await nomesDosSujeitos(db, orgId, {
    leads: alvos.flatMap((a) => a.lead_id ?? []),
    contatos: alvos.flatMap((a) => a.contact_id ?? []),
    compromissos: alvos.flatMap((a) => a.appointment_id ?? []),
  });
  return {
    ...lerRodada(linha),
    leads: alvos.map((a) => ({
      nome:
        nomes.get(a.contact_id ?? "") ??
        nomes.get(a.lead_id ?? "") ??
        nomes.get(a.appointment_id ?? "") ??
        "Registro apagado",
      resultado: a.resultado ?? null,
      explicacao: a.explicacao ?? null,
    })),
  };
}
