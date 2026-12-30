/**
 * O MODO REUNIÃO: o roteiro do compromisso, uma etapa por vez, para ficar ao lado da chamada. O texto é o mesmo da
 * página do compromisso (ou o modelo do tipo), nunca uma cópia. Funções PURAS.
 */
import {
  padraoDoModelo,
  type ModeloDeAtendimentoDoTipo,
} from "@/lib/agenda/modelos-de-atendimento";
import { lerDocumento } from "@/lib/anotacoes/documento";

import { normalizar } from "./banco";
import {
  ROTEIRO_PRONTO,
  ehRoteiroPadrao,
  etapasDoDocumento,
  etapasDoModelo,
  type EtapaDoRoteiro,
} from "./roteiro";
import type { Momento, Tecnica } from "./tecnicas";

const raizDoTitulo = (s: string) => normalizar(s).slice(0, 5);

/** O padrão antigo só tinha dicas ("Cumprimente, confirme o tempo…"); há compromissos salvos com elas. */
const DICAS = etapasDoModelo(padraoDoModelo("vendas"));

/** O que foi adaptado neste compromisso vale mais que o roteiro do tipo. Dica nunca aparece como fala. */
export function etapasDaReuniao(
  salvos: readonly unknown[] | null | undefined,
  modelo: ModeloDeAtendimentoDoTipo,
): readonly EtapaDoRoteiro[] {
  const doTipo = ehRoteiroPadrao(modelo) ? ROTEIRO_PRONTO : etapasDoModelo(modelo);
  if (!salvos) return doTipo;
  const minhas = etapasDoDocumento(lerDocumento(salvos));
  if (JSON.stringify(minhas) === JSON.stringify(DICAS)) return doTipo;
  return minhas.map((e) => {
    const dica = DICAS.find((d) => d.titulo === e.titulo)?.falas[0];
    const pronta = ROTEIRO_PRONTO.find((p) => raizDoTitulo(p.titulo) === raizDoTitulo(e.titulo));
    return dica && pronta && e.falas.includes(dica)
      ? { ...e, falas: e.falas.flatMap((f) => (f === dica ? pronta.falas : [f])) }
      : e;
  });
}

/** O link colado à mão no local da reunião (Zoom, Teams, um Meet criado fora). */
export const enderecoDaChamada = (local: string | null | undefined): string | null =>
  local?.match(/https:\/\/[^\s<>"]+/)?.[0] ?? null;

/** `[nome]` vira o primeiro nome de quem está na reunião; os outros campos ficam para a pessoa completar falando. */
export function comNome(fala: string, nome: string | null | undefined): string {
  const primeiro = nome?.trim().split(/\s+/)[0];
  return primeiro
    ? fala.replace(/\[(?:nome|nome d[ao] (?:pessoa|cliente)|cliente)\]/gi, primeiro)
    : fala;
}

/** O começo da palavra no título da etapa → o momento das técnicas. */
const MOMENTO_DA_ETAPA: readonly (readonly [string, Momento])[] = [
  ["abert", "abrir"],
  ["motivo", "abrir"],
  ["quebra", "abrir"],
  ["conex", "abrir"],
  ["diagn", "descobrir"],
  ["impact", "descobrir"],
  ["descob", "descobrir"],
  ["resum", "apresentar"],
  ["soluc", "apresentar"],
  ["apres", "apresentar"],
  ["propos", "apresentar"],
  ["invest", "preco"],
  ["preco", "preco"],
  ["obje", "objecao"],
  ["duvida", "objecao"],
  ["fech", "fechar"],
];
export function tecnicasDaEtapa(tecnicas: readonly Tecnica[], titulo: string): Tecnica[] {
  const t = ` ${normalizar(titulo)}`;
  const momento = MOMENTO_DA_ETAPA.find(([p]) => t.includes(` ${p}`))?.[1];
  return momento ? tecnicas.filter((x) => x.momento === momento) : [];
}

export interface Andamento {
  etapa: number;
  /** Quando começou, em milissegundos. */
  inicio: number;
  /** O slide que o cliente está vendo. */
  slide: number;
}
/** Recarregou a página no meio da reunião: continua de onde estava. Depois de 12 horas, é outra reunião. */
export function lerAndamento(bruto: string | null, total: number, agora: number): Andamento | null {
  try {
    const x = JSON.parse(bruto ?? "null") as Partial<Andamento> | null;
    if (!x || !Number.isInteger(x.etapa) || typeof x.inicio !== "number") return null;
    if (agora - x.inicio > 12 * 3_600_000 || x.inicio > agora || total === 0) return null;
    return {
      etapa: Math.min(Math.max(x.etapa!, 0), total - 1),
      inicio: x.inicio,
      slide: Number.isInteger(x.slide) && x.slide! > 0 ? x.slide! : 0,
    };
  } catch {
    return null;
  }
}
