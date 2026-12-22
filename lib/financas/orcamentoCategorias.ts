/** Orçamento por categoria, mês a mês, e a previsão de gastos do ano. Contas puras (meses "AAAA-MM", valores em centavos). */
import { listaDeMeses, type ItemHistorico } from "./historico";

/** { "categoriaId|AAAA-MM": centavos } — só as categorias/meses que têm orçamento. */
export type OrcamentosPorMes = Record<string, number>;
export const chaveOrc = (categoriaId: string, mes: string) => `${categoriaId}|${mes}`;

/** O orçamento da categoria no mês, ou null se não tem. */
export function orcamentoDoMes(
  o: OrcamentosPorMes,
  categoriaId: string | null,
  mes: string,
): number | null {
  if (!categoriaId) return null;
  const v = o[chaveOrc(categoriaId, mes)];
  return v && v > 0 ? v : null;
}

/** Os 12 meses que terminam no mês ANTES de `mesAtual` (os últimos 12 fechados): [de, ate). */
export function ultimos12Meses(mesAtual: string): { de: string; ate: string } {
  let de = mesAtual;
  for (let i = 0; i < 12; i++) {
    const [a = 0, m = 1] = de.split("-").map(Number);
    de = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
  }
  return { de, ate: mesAtual };
}

/** Média mensal de gasto de cada categoria nos últimos 12 meses fechados (soma ÷ 12, meses sem gasto contam zero). */
export function mediasDos12Meses(
  itens: readonly ItemHistorico[],
  mesAtual: string,
): Map<string, number> {
  const { de, ate } = ultimos12Meses(mesAtual);
  const soma = new Map<string, number>();
  for (const i of itens) {
    if (i.tipo !== "saida" || !i.categoriaId || i.mes < de || i.mes >= ate) continue;
    soma.set(i.categoriaId, (soma.get(i.categoriaId) ?? 0) + i.valor);
  }
  return new Map([...soma].map(([id, v]) => [id, Math.max(0, Math.round(v / 12))]));
}

export type PrevisaoDoAno = {
  /** 12 valores: a previsão de gastos de cada mês */ porMes: number[];
  total: number;
  /** quanto do total vem de orçamento definido e quanto da média dos 12 meses */ deOrcamento: number;
  deMedia: number;
};

/**
 * Previsão de gastos do ano: em cada mês, cada categoria vale o seu ORÇAMENTO (se definiu) ou a MÉDIA dos últimos 12 meses.
 * Meses já fechados valem o que foi gasto de verdade; no mês atual vale o maior entre a previsão e o que já está lançado.
 * `gastoDoMes` = o que está lançado (pago + previsto) em cada um dos 12 meses do ano.
 */
export function previsaoDoAno(a: {
  ano: number;
  mesAtual: string;
  categorias: readonly string[];
  orcamentos: OrcamentosPorMes;
  medias: Map<string, number>;
  gastoDoMes: readonly number[];
}): PrevisaoDoAno {
  const meses = listaDeMeses(`${a.ano}-01`, `${a.ano + 1}-01`);
  let deOrcamento = 0,
    deMedia = 0;
  const porMes = meses.map((mes, i) => {
    const lancado = a.gastoDoMes[i] ?? 0;
    if (mes < a.mesAtual) return lancado;
    let orc = 0,
      med = 0;
    for (const id of a.categorias) {
      const o = orcamentoDoMes(a.orcamentos, id, mes);
      if (o !== null) orc += o;
      else med += a.medias.get(id) ?? 0;
    }
    const previsto = orc + med;
    if (lancado > previsto) return lancado;
    deOrcamento += orc;
    deMedia += med;
    return previsto;
  });
  return { porMes, total: porMes.reduce((s, v) => s + v, 0), deOrcamento, deMedia };
}

/** Orçamento total e livre de um conjunto de categorias no mês (só as que têm orçamento); null se nenhuma tem. */
export function orcamentoLivre(
  o: OrcamentosPorMes,
  mes: string,
  gastos: readonly { categoriaId: string | null; total: number }[],
): { total: number; gasto: number; livre: number } | null {
  let total = 0,
    gasto = 0,
    achou = false;
  for (const g of gastos) {
    const v = orcamentoDoMes(o, g.categoriaId, mes);
    if (v === null) continue;
    achou = true;
    total += v;
    gasto += g.total;
  }
  return achou ? { total, gasto, livre: total - gasto } : null;
}

/** Divide um valor anual pelos 12 meses; os centavos que sobram vão para os primeiros meses (a soma fecha sempre). */
export function dividirNoAno(cents: number): number[] {
  const base = Math.floor(cents / 12),
    resto = cents - base * 12;
  return Array.from({ length: 12 }, (_, i) => base + (i < resto ? 1 : 0));
}

/**
 * Orçamento ANUAL de uma categoria: o total do ano é fixo. Ao ajustar um mês na mão, esse mês passa a valer o que foi digitado
 * e o que sobrar (ou faltar) do total é dividido igualmente entre os meses que ainda não foram ajustados à mão (`fixos`, índices 0-11).
 * Se todos os meses ficarem ajustados, não há onde repor: o total do ano passa a ser a soma deles.
 */
export function redistribuirAnual(
  valores: readonly number[],
  total: number,
  fixos: readonly number[],
  idx: number,
  novo: number,
): { valores: number[]; fixos: number[]; total: number } {
  const v = valores.slice();
  v[idx] = Math.max(0, Math.round(novo));
  const f = [...new Set([...fixos, idx])].sort((a, b) => a - b);
  const livres = v.map((_x, i) => i).filter((i) => !f.includes(i));
  const somaFixos = f.reduce((s, i) => s + v[i]!, 0);
  if (livres.length === 0) return { valores: v, fixos: f, total: somaFixos };
  const resto = Math.max(0, total - somaFixos),
    base = Math.floor(resto / livres.length),
    sobra = resto - base * livres.length;
  livres.forEach((i, k) => {
    v[i] = base + (k < sobra ? 1 : 0);
  });
  return { valores: v, fixos: f, total };
}
