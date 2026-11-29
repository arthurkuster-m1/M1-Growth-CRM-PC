/**
 * O CRONOGRAMA INICIAL POR SEMANA — função PURA. Pega as ações que valem para o cliente e as coloca
 * na semana em que começam (a partir do dia de início da fase). É feito por REGRAS, sem IA: a IA só
 * pode ajustar a prioridade e a ordem (estudo "cronograma"), nunca tirar ou inventar ação.
 *
 * Fora das semanas ficam o que se repete (a primeira vez entra na semana; o ritmo aparece à parte) e
 * o que é "quando houver demanda" (sem data).
 */
import {
  MOTORES,
  NOME_DA_AREA,
  NOME_DA_FASE,
  type FaseDaTrilha,
  type MotorId,
  type QuemFaz,
  type Recorrencia,
} from "./trilha";
import { contextoDasRespostas, type RespostasDaFase0 } from "./onboarding";
import {
  acoesQueValem,
  comMotoresLigados,
  estadoDaAcao,
  somarDias,
  type ContextoDaTrilha,
} from "./trilha-calculos";
import { ROTULO_DO_RITMO } from "./trilha-tarefas";

export interface ItemDoCronograma {
  acaoId: string;
  titulo: string;
  quem: QuemFaz;
  area: string;
  /** YYYY-MM-DD: o último dia da janela da ação. */
  prazo: string;
  feita: boolean;
}

export interface SemanaDoCronograma {
  numero: number;
  /** YYYY-MM-DD. */
  de: string;
  ate: string;
  itens: ItemDoCronograma[];
}

export interface Cronograma {
  fase: FaseDaTrilha;
  inicio: string;
  semanas: SemanaDoCronograma[];
  /** O que se repete, com o ritmo. A primeira vez já está numa semana (se tiver janela). */
  recorrentes: Array<{ acaoId: string; titulo: string; quem: QuemFaz; ritmo: Recorrencia }>;
  sobDemanda: Array<{ acaoId: string; titulo: string; quem: QuemFaz }>;
}

export function cronogramaDaFase(
  fase: FaseDaTrilha,
  ctx: ContextoDaTrilha,
  inicio: string,
  feitas: ReadonlySet<string> = new Set(),
  passosFeitos: ReadonlySet<string> = new Set(),
): Cronograma {
  const porSemana = new Map<number, ItemDoCronograma[]>();
  const recorrentes: Cronograma["recorrentes"] = [];
  const sobDemanda: Cronograma["sobDemanda"] = [];

  for (const x of acoesQueValem(fase, ctx)) {
    if ("dias" in x.prazo) {
      const [ini, fim] = x.prazo.dias;
      const semana = Math.floor((ini - 1) / 7) + 1;
      const itens = porSemana.get(semana) ?? [];
      itens.push({
        acaoId: x.id,
        titulo: x.titulo,
        quem: x.quem,
        area: NOME_DA_AREA[x.area],
        prazo: somarDias(inicio, fim - 1),
        feita: estadoDaAcao(x, ctx, feitas, passosFeitos) === "concluida",
      });
      porSemana.set(semana, itens);
    } else if ("recorrencia" in x.prazo) {
      recorrentes.push({
        acaoId: x.id,
        titulo: x.titulo,
        quem: x.quem,
        ritmo: x.prazo.recorrencia,
      });
    } else {
      sobDemanda.push({ acaoId: x.id, titulo: x.titulo, quem: x.quem });
    }
  }

  const semanas = [...porSemana.keys()]
    .sort((a, b) => a - b)
    .map((numero): SemanaDoCronograma => ({
      numero,
      de: somarDias(inicio, (numero - 1) * 7),
      ate: somarDias(inicio, numero * 7 - 1),
      itens: (porSemana.get(numero) ?? []).sort((a, b) => a.prazo.localeCompare(b.prazo)),
    }));
  return { fase, inicio, semanas, recorrentes, sobDemanda };
}

const QUEM: Record<string, string> = { agencia: "agência", cliente: "cliente" };
const quemTexto = (q: QuemFaz) => QUEM[q] ?? "agência e cliente";
const dia = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** O cronograma em Markdown: serve de base para o estudo "cronograma" (modo prompt e modo IA). */
export function cronogramaEmMarkdown(c: Cronograma): string {
  const linhas = [`Fase ${c.fase} · ${NOME_DA_FASE[c.fase]} · início em ${dia(c.inicio)}`];
  for (const s of c.semanas) {
    linhas.push("", `### Semana ${s.numero} (${dia(s.de)} a ${dia(s.ate)})`);
    for (const i of s.itens) {
      linhas.push(
        `- ${i.titulo} — ${quemTexto(i.quem)} — até ${dia(i.prazo)}${i.feita ? " (pronta)" : ""}`,
      );
    }
  }
  if (c.recorrentes.length > 0) {
    linhas.push("", "### Rotinas");
    for (const r of c.recorrentes)
      linhas.push(`- ${r.titulo} — ${quemTexto(r.quem)} — ${ROTULO_DO_RITMO[r.ritmo]}`);
  }
  if (c.sobDemanda.length > 0) {
    linhas.push("", "### Quando houver demanda");
    for (const r of c.sobDemanda) linhas.push(`- ${r.titulo} — ${quemTexto(r.quem)}`);
  }
  return linhas.join("\n");
}

/**
 * A BASE do estudo "cronograma": as ações das fases 1 e 2 que valem para o cliente, por semana,
 * calculadas pelas regras. A IA recebe isto e só ajusta prioridade e ordem.
 */
/** O contexto do cliente: as respostas da Fase 0 com os motores que a agência ligou. */
export function contextoDoCliente(
  respostas: RespostasDaFase0,
  motoresLigados: readonly string[],
): ContextoDaTrilha {
  const ids = new Set<string>(MOTORES.map((m) => m.id));
  const ligados = motoresLigados.filter((m): m is MotorId => ids.has(m));
  return comMotoresLigados(contextoDasRespostas(respostas), ligados);
}

export function baseDoCronogramaInicial(
  respostas: RespostasDaFase0,
  motoresLigados: readonly string[],
  hoje: string,
): string {
  const ctx = contextoDoCliente(respostas, motoresLigados);
  return [
    cronogramaEmMarkdown(cronogramaDaFase(1, ctx, hoje)),
    cronogramaEmMarkdown(cronogramaDaFase(2, ctx, somarDias(hoje, 15))),
  ].join("\n\n");
}

/** Hoje (YYYY-MM-DD) no fuso de São Paulo. */
export const hojeEmSaoPaulo = (agora: Date = new Date()): string =>
  agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
