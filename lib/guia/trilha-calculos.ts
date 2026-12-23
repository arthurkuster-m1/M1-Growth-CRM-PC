/**
 * AS CONTAS DA TRILHA — funções PURAS (sem banco, sem rede, sem relógio): qual trilha o cliente
 * segue, o que vale para ele, quanto já está pronto, o que fazer agora e quais tarefas a fase gera.
 * O catálogo está em `trilha.ts`; o plano, em `docs/PLANO-TRILHA-FASE-*.md`.
 */
import {
  ACOES,
  AREAS_DA_FASE,
  type AcaoDaTrilha,
  type ConfiguracaoDaAcao,
  type FaseDaTrilha,
  type ModeloDeFechamento,
  type MotorId,
  type QuemFaz,
  type Recorrencia,
} from "./trilha";
import { passoPorId } from "./catalogo";
import type { PerfilGravado } from "./tipos";

export type TipoDeTrilha = "completa" | "rapida";

// ─── G0: já vende com regularidade? ───────────────────────────────────────────────────────────

/**
 * Quantas vendas por mês, no mínimo, o produto precisa ter para contar como "vende com
 * regularidade", conforme o ticket médio (em centavos). Quanto menor o ticket, mais vendas.
 *   até R$ 500 → 10 · até R$ 3 mil → 6 · até R$ 10 mil → 3 · acima → 2
 */
export function vendasMinimasPorMes(ticketCents: number): number {
  if (ticketCents <= 50_000) return 10;
  if (ticketCents <= 300_000) return 6;
  if (ticketCents <= 1_000_000) return 3;
  return 2;
}

/**
 * A trilha do cliente: "rapida" quando o produto bateu o mínimo em pelo menos 2 dos últimos 3
 * meses (`vendasPorMes` é do mais antigo para o mais recente); senão "completa". Sem ticket ou
 * com menos de 2 meses de histórico, "completa": na dúvida, o estudo inteiro.
 */
export function trilhaDaRegularidade(
  ticketCents: number | null,
  vendasPorMes: readonly number[],
): TipoDeTrilha {
  if (ticketCents === null || ticketCents < 0) return "completa";
  const ultimos = vendasPorMes.slice(-3);
  if (ultimos.length < 2) return "completa";
  const minimo = vendasMinimasPorMes(ticketCents);
  return ultimos.filter((v) => v >= minimo).length >= 2 ? "rapida" : "completa";
}

/**
 * O contexto PROVISÓRIO, até as perguntas iniciais (Fase 0) existirem: sai do perfil do Guia.
 * "Já tem oferta" vira trilha rápida; agendamento, WhatsApp e checkout viram modelos de fechamento.
 * Motores e time ainda não são perguntados: assume tráfego pago e com time, e a tela diz isso.
 */
export function contextoDoPerfil(perfil: PerfilGravado | null): ContextoDaTrilha {
  const fechamento: ModeloDeFechamento[] = [];
  for (const m of perfil?.modelos ?? []) {
    if (m === "agendamento") fechamento.push("reuniao");
    else if (m === "whatsapp") fechamento.push("whatsapp");
    else if (m === "checkout") fechamento.push("checkout");
  }
  return {
    tipo: perfil?.jaTemOferta ? "rapida" : "completa",
    motores: ["pago"],
    fechamento,
    temTime: true,
  };
}

// ─── o que vale para este cliente ─────────────────────────────────────────────────────────────

export interface ContextoDaTrilha {
  tipo: TipoDeTrilha;
  /** Os motores que o cliente ligou. */
  motores: readonly MotorId[];
  /** Como o cliente fecha a venda (D1). */
  fechamento: readonly ModeloDeFechamento[];
  /** Tem time comercial (D4). */
  temTime: boolean;
  /** Ações opcionais que a agência ligou. */
  opcionaisLigadas?: readonly string[];
  /** A situação da tarefa ligada a cada ação (`pending`, `in_progress`, `done`…), por id de ação. */
  situacoes?: Readonly<Record<string, string>>;
}

/** O contexto com a situação das tarefas ligadas: o que muda em Tarefas muda na trilha. */
export function comTarefasLigadas(
  ctx: ContextoDaTrilha,
  tarefas: Readonly<Record<string, { taskId: string | null; status: string | null }>> | undefined,
): ContextoDaTrilha {
  const situacoes: Record<string, string> = {};
  for (const [id, t] of Object.entries(tarefas ?? {}))
    if (t.taskId && t.status) situacoes[id] = t.status;
  return { ...ctx, situacoes };
}

/** O contexto com os motores que a agência LIGOU (a escolha vale mais que o interesse da Fase 0). */
export function comMotoresLigados(
  ctx: ContextoDaTrilha,
  ligados: readonly MotorId[],
): ContextoDaTrilha {
  return ligados.length > 0 ? { ...ctx, motores: [...ligados] } : ctx;
}

export function acaoVale(x: AcaoDaTrilha, ctx: ContextoDaTrilha): boolean {
  if (x.opcional && !(ctx.opcionaisLigadas ?? []).includes(x.id)) return false;
  if (ctx.tipo === "rapida" && x.rapida === "pula") return false;
  if (x.motor && !ctx.motores.includes(x.motor)) return false;
  if (x.soFechamento && !x.soFechamento.some((m) => ctx.fechamento.includes(m))) return false;
  if (x.time === "com" && !ctx.temTime) return false;
  if (x.time === "sem" && ctx.temTime) return false;
  return true;
}

export function configuracoesQueValem(
  x: AcaoDaTrilha,
  ctx: ContextoDaTrilha,
): ConfiguracaoDaAcao[] {
  return (x.configuracoes ?? []).filter(
    (c) => !c.soFechamento || c.soFechamento.some((m) => ctx.fechamento.includes(m)),
  );
}

/** As ações da fase que valem para o cliente, na ordem do catálogo. */
export function acoesQueValem(fase: FaseDaTrilha, ctx: ContextoDaTrilha): AcaoDaTrilha[] {
  return ACOES.filter((x) => x.fase === fase && acaoVale(x, ctx));
}

/** As áreas da fase que ainda têm alguma ação válida (área vazia some do quadro). */
export function areasComAcoes(fase: FaseDaTrilha, ctx: ContextoDaTrilha) {
  const validas = acoesQueValem(fase, ctx);
  return AREAS_DA_FASE[fase].filter((area) => validas.some((x) => x.area === area));
}

// ─── progresso ────────────────────────────────────────────────────────────────────────────────

export type EstadoDaAcao = "concluida" | "em_andamento" | "nao_iniciada";

/**
 * O passo é lido do próprio app (página publicada, conexão feita…)? Então SÓ o app decide: não se
 * marca à mão, e se a página for despublicada o passo volta a ficar pendente.
 */
export const passoDoApp = (passo: string | undefined): boolean =>
  !!passo && passoPorId(passo)?.confianca === "automatica";

/**
 * `feitas`: ids (de ação ou de configuração) marcados à mão. `passosFeitos`: passos do Guia que o
 * diagnóstico já detectou como prontos. Uma ação com configurações fica pronta quando todas estão;
 * sem configurações, quando foi marcada ou o passo dela foi detectado. Se ela tem tarefa em Tarefas, a
 * tarefa manda: concluída lá, concluída aqui; e enquanto não está pronta, o andamento é o da tarefa.
 */
export function estadoDaAcao(
  x: AcaoDaTrilha,
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
): EstadoDaAcao {
  const situacao = ctx.situacoes?.[x.id];
  if (situacao === "done") return "concluida";
  const daTrilha = estadoSemTarefa(x, ctx, feitas, passosFeitos);
  if (daTrilha === "concluida" || !situacao || situacao === "cancelled") return daTrilha;
  return situacao === "in_progress" ? "em_andamento" : "nao_iniciada";
}

function estadoSemTarefa(
  x: AcaoDaTrilha,
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string>,
): EstadoDaAcao {
  const doApp = passoDoApp(x.passo);
  if (!doApp && feitas.has(x.id)) return "concluida";
  const configs = configuracoesQueValem(x, ctx);
  if (configs.length === 0) {
    return x.passo && passosFeitos.has(x.passo) ? "concluida" : "nao_iniciada";
  }
  const prontas = configs.filter((c) =>
    passoDoApp(c.passo)
      ? passosFeitos.has(c.passo!)
      : feitas.has(c.id) || (c.passo !== undefined && passosFeitos.has(c.passo)),
  ).length;
  if (prontas === configs.length) return "concluida";
  return prontas > 0 ? "em_andamento" : "nao_iniciada";
}

export interface ProgressoDaFase {
  total: number;
  concluidas: number;
  emAndamento: number;
  naoIniciadas: number;
  /** 0 a 100. */
  pct: number;
}

export function progressoDaFase(
  fase: FaseDaTrilha,
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
): ProgressoDaFase {
  const lista = acoesQueValem(fase, ctx);
  let concluidas = 0;
  let emAndamento = 0;
  for (const x of lista) {
    const e = estadoDaAcao(x, ctx, feitas, passosFeitos);
    if (e === "concluida") concluidas++;
    else if (e === "em_andamento") emAndamento++;
  }
  return {
    total: lista.length,
    concluidas,
    emAndamento,
    naoIniciadas: lista.length - concluidas - emAndamento,
    pct: lista.length === 0 ? 0 : Math.round((100 * concluidas) / lista.length),
  };
}

/** A fase em que o cliente está: a primeira que ainda não chegou a 100%. */
export function faseAtual(
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
): FaseDaTrilha {
  for (const f of [1, 2, 3] as const) {
    if (progressoDaFase(f, ctx, feitas, passosFeitos).pct < 100) return f;
  }
  return 3;
}

/** Ordem para "o que fazer agora": o que tem data primeiro, depois o que se repete, depois o resto. */
function chaveDePrazo(x: AcaoDaTrilha): number {
  if ("dias" in x.prazo) return x.prazo.dias[0];
  if ("recorrencia" in x.prazo) return 500;
  return 900;
}

/** As próximas ações a fazer na fase (no máximo `max`), nunca a lista inteira. */
export function proximasAcoes(
  fase: FaseDaTrilha,
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
  max = 3,
): AcaoDaTrilha[] {
  return acoesQueValem(fase, ctx)
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => estadoDaAcao(x, ctx, feitas, passosFeitos) !== "concluida")
    .sort((p, q) => chaveDePrazo(p.x) - chaveDePrazo(q.x) || p.i - q.i)
    .slice(0, max)
    .map(({ x }) => x);
}

// ─── tarefas geradas pela fase ────────────────────────────────────────────────────────────────

export interface TarefaGerada {
  acaoId: string;
  titulo: string;
  quem: QuemFaz;
  area: AcaoDaTrilha["area"];
  /** YYYY-MM-DD. Nulo para o que se repete ou não tem data. */
  prazo: string | null;
  /** Para o que se repete: o ritmo e a data da primeira vez. */
  recorrencia: { ritmo: Recorrencia; desde: string } | null;
  /** As configurações do app viram uma checklist dentro da tarefa. */
  checklist: string[];
}

/** Soma dias a uma data YYYY-MM-DD (sem fuso: a conta é em dias corridos). */
export function somarDias(data: string, dias: number): string {
  const t = Date.parse(`${data}T12:00:00Z`);
  if (Number.isNaN(t)) throw new Error(`data inválida: ${data}`);
  return new Date(t + dias * 86_400_000).toISOString().slice(0, 10);
}

/**
 * A tarefa que uma ação gera, a partir da data de início da fase. O prazo é o último dia da janela da
 * ação (a janela [1, 1] é o próprio dia de início); o que já está pronto não entra na checklist.
 */
export function tarefaDaAcao(
  x: AcaoDaTrilha,
  ctx: ContextoDaTrilha,
  inicio: string,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
): TarefaGerada {
  const checklist = configuracoesQueValem(x, ctx)
    .filter((c) =>
      passoDoApp(c.passo)
        ? !passosFeitos.has(c.passo!)
        : !feitas.has(c.id) && !(c.passo && passosFeitos.has(c.passo)),
    )
    .map((c) => c.texto);
  const base = { acaoId: x.id, titulo: x.titulo, quem: x.quem, area: x.area, checklist };
  if ("dias" in x.prazo) {
    return { ...base, prazo: somarDias(inicio, x.prazo.dias[1] - 1), recorrencia: null };
  }
  if ("recorrencia" in x.prazo) {
    return { ...base, prazo: null, recorrencia: { ritmo: x.prazo.recorrencia, desde: inicio } };
  }
  return { ...base, prazo: null, recorrencia: null };
}

/**
 * As tarefas que a fase cria: uma por ação válida que ainda não está pronta (`comProntas` inclui as
 * prontas, para quem quer a tarefa mesmo assim).
 */
export function tarefasDaFase(
  fase: FaseDaTrilha,
  ctx: ContextoDaTrilha,
  inicio: string,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string> = new Set(),
  comProntas = false,
): TarefaGerada[] {
  return acoesQueValem(fase, ctx)
    .filter((x) => comProntas || estadoDaAcao(x, ctx, feitas, passosFeitos) !== "concluida")
    .map((x) => tarefaDaAcao(x, ctx, inicio, feitas, passosFeitos));
}
