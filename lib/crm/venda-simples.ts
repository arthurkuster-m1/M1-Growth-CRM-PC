/**
 * A VENDA DO CRM SIMPLES: o que a pessoa preenche no balcão ("corte, R$ 50, pago no Pix") vira o
 * corpo da venda de sempre (`POST/PATCH /api/v1/vendas`). Puro, para a conta ser testada sem tela.
 */
import { parcelasDoContrato } from "@/lib/vendas-contrato";
import {
  ajustarParcelasAoTotal,
  gerarParcelas,
  type ParcelaDaVenda,
  type Venda,
} from "@/lib/vendas";

export const MODOS_DE_PAGAMENTO = ["pago", "depois", "parcelado", "mensal"] as const;
export type ModoDePagamento = (typeof MODOS_DE_PAGAMENTO)[number];

export interface ItemDoFormulario {
  product_id: string;
  nome: string;
  centavos: number | null;
  /** Só existe em venda que veio do CRM completo; no simples é sempre 1. */
  quantidade?: number;
}

export interface VendaDoFormulario {
  itens: ItemDoFormulario[];
  /** O dia do atendimento (`AAAA-MM-DD`). */
  dia: string;
  modo: ModoDePagamento;
  forma: string;
  /** "Vai pagar depois": quando. "Parcelado" e "mensal": o dia da primeira parcela. */
  vencimento: string;
  parcelas: number;
  /** "Parcelado" e "mensal": a primeira já foi paga. */
  entradaPaga: boolean;
  /** "Mensal": quantos meses tem o contrato; nulo = sem prazo para acabar. */
  meses?: number | null;
  responsavel: string;
  observacao: string;
}

export const totalDosItens = (itens: readonly ItemDoFormulario[]) =>
  itens.reduce((s, i) => s + (i.centavos ?? 0), 0);

/** Entra dinheiro já no registro (então a forma e o responsável são obrigatórios). */
export const recebeAgora = (v: Pick<VendaDoFormulario, "modo" | "entradaPaga">) =>
  v.modo === "pago" || (v.modo !== "depois" && v.entradaPaga);

/** O que falta preencher, em português; vazio = pode registrar. */
export function problemasDaVenda(v: VendaDoFormulario): string[] {
  const faltas: string[] = [];
  if (v.itens.length === 0) faltas.push("Escolha o serviço ou produto.");
  else if (v.itens.some((i) => i.centavos === null)) faltas.push("Diga o valor de cada item.");
  else if (totalDosItens(v.itens) <= 0) faltas.push("O valor precisa ser maior que zero.");
  if (!v.dia) faltas.push("Escolha o dia do atendimento.");
  if (recebeAgora(v) && !v.forma) faltas.push("Escolha a forma de pagamento.");
  if (recebeAgora(v) && !v.responsavel) faltas.push("Escolha quem atendeu.");
  if (v.modo !== "pago" && !v.vencimento) faltas.push("Escolha quando vai pagar.");
  return faltas;
}

export type PagamentoParaGravar = Pick<
  ParcelaDaVenda,
  "number" | "due_on" | "paid_on" | "amount_cents" | "status"
>;

export function pagamentosDaVenda(v: VendaDoFormulario): PagamentoParaGravar[] {
  const total = totalDosItens(v.itens);
  if (v.modo === "pago") {
    return [
      {
        number: 1,
        due_on: v.dia,
        paid_on: v.dia,
        amount_cents: total,
        status: "recebida" as const,
      },
    ];
  }
  if (v.modo === "depois") {
    return [
      {
        number: 1,
        due_on: v.vencimento,
        paid_on: null,
        amount_cents: total,
        status: "prevista" as const,
      },
    ];
  }
  // Mensal: o valor é o de cada mês. Sem prazo, nascem só a paga (se houver) e a próxima; as outras
  // o sistema cria todo mês.
  const parcelas =
    v.modo === "mensal"
      ? parcelasDoContrato([], {
          meses: v.meses ?? (v.entradaPaga ? 2 : 1),
          valorCents: total,
          inicio: v.vencimento,
        })
      : gerarParcelas(total, v.parcelas, v.vencimento);
  return parcelas.map((p, i) => ({
    number: p.number,
    due_on: p.due_on,
    amount_cents: p.amount_cents,
    ...(i === 0 && v.entradaPaga
      ? { paid_on: v.dia, status: "recebida" as const }
      : { paid_on: null, status: "prevista" as const }),
  }));
}

/** As parcelas de pé (sem as canceladas), na ordem. */
export const parcelasVivas = (v: Pick<Venda, "parcelas">) =>
  (v.parcelas ?? [])
    .filter((p) => p.status !== "cancelada")
    .sort((a, b) => a.number - b.number || a.due_on.localeCompare(b.due_on));

/** Venda com mais de uma parcela: cada uma se recebe na lista, e editar só ajusta o total. */
export function parcelasAoEditar(venda: Venda, total: number, hoje: string): PagamentoParaGravar[] {
  return ajustarParcelasAoTotal(
    parcelasVivas(venda).map((p) => ({
      number: p.number,
      due_on: p.due_on,
      amount_cents: p.amount_cents,
      recebida: p.status === "recebida",
      paid_on: p.paid_on,
    })),
    total,
    hoje,
    hoje,
  ).map((p) => ({
    number: p.number,
    due_on: p.due_on,
    paid_on: p.recebida ? (p.paid_on ?? p.due_on) : null,
    amount_cents: p.amount_cents,
    status: p.recebida ? ("recebida" as const) : ("prevista" as const),
  }));
}

/** O corpo comum de criar e editar (o que a venda é, fora o cliente). */
export function corpoDaVenda(v: VendaDoFormulario, pagamentos: PagamentoParaGravar[]) {
  return {
    itens: v.itens.map((i) => ({
      product_id: i.product_id,
      quantity: i.quantidade ?? 1,
      amount_cents: i.centavos ?? 0,
    })),
    expected_close_date: v.dia,
    notes: v.observacao.trim(),
    ...(v.forma ? { payment_method: v.forma } : {}),
    ...(v.responsavel ? { responsavel_id: v.responsavel } : {}),
    ...(v.modo === "mensal"
      ? {
          is_recurring: true,
          recurrence_active: true,
          recurrence_ahead: 1,
          recurrence_months: v.meses ?? null,
        }
      : {}),
    pagamentos,
  };
}

/** É venda no CRM simples: tem ao menos uma parcela de pé (e não caiu sem receber nada). */
export function ehVendaDeVerdade(v: Venda): boolean {
  const vivas = parcelasVivas(v);
  if (vivas.length === 0) return false;
  return v.lead_status !== "lost" || vivas.some((p) => p.status === "recebida");
}

/** Os números de um mês (`AAAA-MM`): as vendas feitas nele e o dinheiro que entra nele. */
export function vendasDoMes(
  vendas: readonly Venda[],
  mes: string,
  dia: (v: Venda) => string,
): { vendas: Venda[]; vendido: number; recebido: number; aReceber: number } {
  const doMes = vendas.filter((v) => dia(v).slice(0, 7) === mes);
  const parcelas = vendas.flatMap(parcelasVivas);
  const soma = (lista: readonly ParcelaDaVenda[]) => lista.reduce((s, p) => s + p.amount_cents, 0);
  return {
    vendas: doMes,
    vendido: soma(doMes.flatMap(parcelasVivas)),
    recebido: soma(
      parcelas.filter(
        (p) => p.status === "recebida" && (p.paid_on ?? p.due_on).slice(0, 7) === mes,
      ),
    ),
    aReceber: soma(parcelas.filter((p) => p.status === "prevista" && p.due_on.slice(0, 7) === mes)),
  };
}
