/**
 * O CONTRATO COM PRAZO (puro): "fechei com esse cliente 6 meses". O prazo é o TOTAL de parcelas
 * mensais da venda, contando as já recebidas; por isso renovar é só aumentar o número.
 */
import type { ParcelaDoFormulario } from "@/lib/vendas";
import { somarMesesNaData } from "@/lib/vendas-recorrentes";

export const MAXIMO_DE_MESES = 120;

/**
 * As parcelas da venda com o prazo e o valor por mês aplicados: as recebidas ficam como estão, as
 * abertas passam a ter o novo valor (sem perder o vencimento) e o que falta para o prazo é gerado,
 * um mês depois do outro. Prazo menor que o já gerado apara as últimas abertas.
 */
export function parcelasDoContrato(
  parcelas: readonly ParcelaDoFormulario[],
  { meses, valorCents, inicio }: { meses: number; valorCents: number; inicio: string },
): ParcelaDoFormulario[] {
  const recebidas = parcelas.filter((p) => p.recebida);
  const total = Math.min(MAXIMO_DE_MESES, Math.max(1, Math.round(meses), recebidas.length));
  const mantidas = [
    ...recebidas,
    ...parcelas
      .filter((p) => !p.recebida)
      .slice(0, total - recebidas.length)
      .map((p) => ({ ...p, amount_cents: valorCents })),
  ];
  const ultimo = mantidas
    .map((p) => p.due_on)
    .sort()
    .at(-1);
  const novas = Array.from({ length: total - mantidas.length }, (_, k) => ({
    number: 0,
    due_on: ultimo ? somarMesesNaData(ultimo, k + 1) : somarMesesNaData(inicio, k),
    amount_cents: valorCents,
    recebida: false,
    paid_on: null,
  }));
  return [...mantidas, ...novas].map((p, i) => ({ ...p, number: i + 1 }));
}

interface ParcelaGravada {
  number: number;
  due_on: string;
  status: string;
}

/**
 * O que a rotina diária faz com uma recorrência: quantas parcelas gerar e se o contrato acabou.
 * Contrato: até o prazo, contando inclusive as canceladas (a que foi cancelada não volta). Acaba um
 * mês depois da última parcela, quando não sobrou nada em aberto. Sem prazo: `aFrente` previstas.
 */
export function rotinaDaRecorrencia(
  parcelas: readonly ParcelaGravada[],
  { meses, aFrente, hoje }: { meses: number | null; aFrente: number; hoje: string },
): { gerar: number; acabou: boolean } {
  // Interesse (nenhuma parcela válida) não cobra ninguém.
  if (!parcelas.some((p) => p.status !== "cancelada")) return { gerar: 0, acabou: false };
  const abertas = parcelas.filter((p) => p.status === "prevista").length;
  if (meses === null) {
    const alvo = Math.min(12, Math.max(1, aFrente));
    return { gerar: Math.max(0, alvo - abertas), acabou: false };
  }
  const gerar = Math.max(0, meses - parcelas.length);
  const ultimo = parcelas
    .map((p) => p.due_on)
    .sort()
    .at(-1)!;
  return {
    gerar,
    acabou: gerar === 0 && abertas === 0 && somarMesesNaData(ultimo, 1) <= hoje,
  };
}
