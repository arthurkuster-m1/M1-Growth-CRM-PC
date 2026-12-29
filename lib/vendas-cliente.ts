import type { StatusDaVenda } from "@/lib/vendas";

/**
 * A VENDA DE UMA OPORTUNIDADE, de qualquer lugar do app (quadro, lista, ficha, agenda, Finanças).
 * Ainda sem parcela, abre "Nova venda" já com o que se sabe dela; com parcelas, abre "Editar a
 * venda". Serve também quando Comprou é recusado por falta de pagamento
 * (`comprou_exige_pagamento`).
 */
export const EVENTO_PAGAMENTO_PEDIDO = "m1:pagamento-pedido";
export interface PedidoDaVendaDaOportunidade {
  leadId: string;
  status?: StatusDaVenda;
  /** Chamado depois de gravar, para quem abriu mostrar o dado novo. */
  aoGravar?: () => void;
}

export function pedirPagamentoDaOportunidade(
  leadId: string,
  status?: StatusDaVenda,
  aoGravar?: () => void,
): void {
  if (typeof window === "undefined") return;
  const detail: PedidoDaVendaDaOportunidade = { leadId, status, aoGravar };
  window.dispatchEvent(new CustomEvent(EVENTO_PAGAMENTO_PEDIDO, { detail }));
}

/** "Nova venda" sem oportunidade escolhida: com o cliente (se já se sabe quem é) ou em branco. */
export const EVENTO_NOVA_VENDA = "m1:nova-venda";
export interface PedidoDeNovaVenda {
  cliente?: { id: string; nome: string };
  aoGravar?: () => void;
}

export function pedirNovaVenda(pedido: PedidoDeNovaVenda = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENTO_NOVA_VENDA, { detail: pedido }));
}

export function ehComprouSemPagamento(erro: unknown): boolean {
  return (erro as { code?: string } | null)?.code === "comprou_exige_pagamento";
}

/** CRM simples: a venda entra direto no cliente, sem oportunidade. */
export const EVENTO_VENDA_DO_CLIENTE = "m1:venda-do-cliente";
export type PedidoDeVendaDoCliente = { contactId: string; nome: string };

export function pedirVendaDoCliente(pedido: PedidoDeVendaDoCliente): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENTO_VENDA_DO_CLIENTE, { detail: pedido }));
}
