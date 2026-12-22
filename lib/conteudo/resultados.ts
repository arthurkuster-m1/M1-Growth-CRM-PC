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
}
export const COLUNAS_DO_RESULTADO =
  "peca_id, canal, janela, alcance, curtidas, comentarios, compartilhamentos, salvamentos";

export interface Totais {
  alcance: number;
  salvamentos: number;
  interacoes: number;
  /** Interações ÷ alcance; `null` sem alcance (não dá para dividir). */
  engajamento: number | null;
}

export function somar(resultados: readonly NumerosDaPeca[]): Totais {
  let alcance = 0;
  let salvamentos = 0;
  let interacoes = 0;
  for (const r of resultados) {
    alcance += r.alcance;
    salvamentos += r.salvamentos;
    interacoes += r.curtidas + r.comentarios + r.compartilhamentos + r.salvamentos;
  }
  return {
    alcance,
    salvamentos,
    interacoes,
    engajamento: alcance > 0 ? interacoes / alcance : null,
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
