/** OS RESULTADOS DAS PEÇAS — os números por rede (24 h e 7 dias) e as contas da página Resultados. */
import { z } from "zod";

import { CANAIS, type CanalDaPeca, type PecaResumida } from "@/lib/conteudo/pecas";

export const JANELAS = ["24h", "7d"] as const;
export type JanelaDoResultado = (typeof JANELAS)[number];
export const ROTULO_DA_JANELA: Record<JanelaDoResultado, string> = {
  "24h": "Primeiras 24 horas",
  "7d": "7 dias",
};

export const METRICAS = [
  { id: "visualizacoes", rotulo: "Visualizações" },
  { id: "alcance", rotulo: "Alcance" },
  { id: "curtidas", rotulo: "Curtidas" },
  { id: "comentarios", rotulo: "Comentários" },
  { id: "compartilhamentos", rotulo: "Compartilhamentos" },
  { id: "salvamentos", rotulo: "Salvamentos" },
] as const;
export type MetricaDoResultado = (typeof METRICAS)[number]["id"];

const numero = z.number().int().min(0).max(2_000_000_000);
export const resultadoSchema = z
  .object({
    canal: z.enum(CANAIS),
    janela: z.enum(JANELAS),
    visualizacoes: numero,
    alcance: numero,
    curtidas: numero,
    comentarios: numero,
    compartilhamentos: numero,
    salvamentos: numero,
  })
  .strict();
export type NumerosDaPeca = z.infer<typeof resultadoSchema>;
export interface ResultadoDaPeca extends NumerosDaPeca {
  peca_id: string;
  /** Veio do post ligado à peça: a rede é quem manda no número. */
  automatico: boolean;
}
export const COLUNAS_DO_RESULTADO =
  "peca_id, canal, janela, visualizacoes, alcance, curtidas, comentarios, compartilhamentos, salvamentos, automatico";

export interface Totais {
  visualizacoes: number;
  alcance: number;
  salvamentos: number;
  interacoes: number;
  /** Interações ÷ alcance (ou visualizações, na rede que não dá o alcance); `null` sem os dois. */
  engajamento: number | null;
}

export function somar(resultados: readonly NumerosDaPeca[]): Totais {
  let visualizacoes = 0;
  let alcance = 0;
  let base = 0;
  let salvamentos = 0;
  let interacoes = 0;
  for (const r of resultados) {
    visualizacoes += r.visualizacoes;
    alcance += r.alcance;
    base += r.alcance || r.visualizacoes;
    salvamentos += r.salvamentos;
    interacoes += r.curtidas + r.comentarios + r.compartilhamentos + r.salvamentos;
  }
  return {
    visualizacoes,
    alcance,
    salvamentos,
    interacoes,
    engajamento: base > 0 ? interacoes / base : null,
  };
}

export interface LinhaDoRanking extends Totais {
  linha: string;
  pecas: number;
}

/** O ranking das linhas editoriais pelo engajamento; sem alcance vão para o fim. */
export function rankingDasLinhas(
  pecas: readonly PecaResumida[],
  porPeca: ReadonlyMap<string, readonly NumerosDaPeca[]>,
): LinhaDoRanking[] {
  const grupos = new Map<string, { pecas: number; numeros: NumerosDaPeca[] }>();
  for (const p of pecas) {
    const numeros = porPeca.get(p.id);
    if (!numeros?.length) continue;
    const linha = p.linha_editorial ?? "Sem linha editorial";
    const g = grupos.get(linha) ?? { pecas: 0, numeros: [] };
    g.pecas += 1;
    g.numeros.push(...numeros);
    grupos.set(linha, g);
  }
  return [...grupos]
    .map(([linha, g]) => ({ linha, pecas: g.pecas, ...somar(g.numeros) }))
    .sort((a, b) => (b.engajamento ?? -1) - (a.engajamento ?? -1) || b.alcance - a.alcance);
}

/** Os números de cada peça na janela escolhida (e na rede, quando há filtro). */
export function agruparPorPeca(
  resultados: readonly ResultadoDaPeca[],
  janela: JanelaDoResultado,
  canal?: CanalDaPeca,
): Map<string, ResultadoDaPeca[]> {
  const mapa = new Map<string, ResultadoDaPeca[]>();
  for (const r of resultados) {
    if (r.janela !== janela || (canal && r.canal !== canal)) continue;
    mapa.set(r.peca_id, [...(mapa.get(r.peca_id) ?? []), r]);
  }
  return mapa;
}
