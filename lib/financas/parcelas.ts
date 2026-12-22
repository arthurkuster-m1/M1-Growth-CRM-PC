import { diaNoMes, mesSeguinte } from "./formato";

export type Parcela = {
  numero: number;
  total: number;
  data: string;
  fatura: string;
  valor_cents: number;
};

export const MAX_PARCELAS = 60;

/**
 * Divide uma compra em N parcelas, uma por fatura seguinte.
 * - `modo: "total"`: o valor é o da compra; centavos que sobram da divisão vão para as PRIMEIRAS parcelas
 *   (R$ 100,00 em 3 = 33,34 + 33,33 + 33,33 — a soma fecha sempre).
 * - `modo: "parcela"`: o valor é o de cada parcela; o total é valor × N.
 * A data da parcela k é a da compra deslocada k meses (dia 31 vira o último dia do mês curto);
 * a fatura da parcela k é a inicial deslocada k meses.
 */
export function gerarParcelas(a: {
  data: string;
  faturaInicial: string;
  n: number;
  modo: "total" | "parcela";
  valor_cents: number;
}): Parcela[] {
  const n = Math.floor(a.n);
  if (!(n >= 1 && n <= MAX_PARCELAS) || !(a.valor_cents > 0)) return [];
  const total = a.modo === "total" ? a.valor_cents : a.valor_cents * n;
  const base = Math.floor(total / n),
    resto = total - base * n;
  const dia = Number(a.data.slice(8, 10));
  const out: Parcela[] = [];
  let mesData = a.data.slice(0, 7),
    fatura = a.faturaInicial;
  for (let i = 0; i < n; i++) {
    out.push({
      numero: i + 1,
      total: n,
      data: i === 0 ? a.data : diaNoMes(mesData, dia),
      fatura,
      valor_cents: base + (i < resto ? 1 : 0),
    });
    mesData = mesSeguinte(mesData);
    fatura = mesSeguinte(fatura);
  }
  return out;
}

export const totalDasParcelas = (ps: Parcela[]) => ps.reduce((s, p) => s + p.valor_cents, 0);

export type ParteDaCompra = { categoryId: string; valor_cents: number };
export type LinhaDaCompra = { categoryId: string; parcela: Parcela };

/**
 * Uma compra só (um valor, um cartão) dividida entre categorias: cada categoria recebe a SUA parte, parcelada do mesmo jeito (mesmas datas e faturas).
 * Ex.: R$ 400 em 3× = R$ 200 (esposa) + R$ 100 (João) + R$ 100 (eu) → 3 parcelas de cada categoria. Os centavos de cada parte vão para as primeiras parcelas dela.
 * Com n = 1 é uma compra à vista dividida (uma linha por categoria).
 */
export function dividirCompra(a: {
  data: string;
  faturaInicial: string;
  n: number;
  partes: ParteDaCompra[];
}): LinhaDaCompra[] {
  const out: LinhaDaCompra[] = [];
  for (const parte of a.partes) {
    for (const parcela of gerarParcelas({
      data: a.data,
      faturaInicial: a.faturaInicial,
      n: a.n,
      modo: "total",
      valor_cents: parte.valor_cents,
    }))
      out.push({ categoryId: parte.categoryId, parcela });
  }
  return out.sort((x, y) => x.parcela.numero - y.parcela.numero);
}

/** Quanto falta (positivo) ou passou (negativo) para as partes fecharem o total da compra. */
export const restanteDaDivisao = (total: number, partes: { valor_cents: number }[]): number =>
  total - partes.reduce((s, p) => s + p.valor_cents, 0);
