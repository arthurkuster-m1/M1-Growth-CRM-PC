/**
 * O lançamento que nasceu de uma venda (`origem = 'venda'`) é a parcela dela vista nas Finanças:
 * receber, mudar ou cancelar se faz na parcela, e o banco atualiza o lançamento.
 */
import { apiClient } from "@/lib/api/client";
import { atualizarLancamento } from "@/lib/financas/dados";
import { hoje } from "@/lib/financas/formato";
import { patchPagar } from "@/lib/financas/pagar";
import type { Lancamento } from "@/lib/financas/tipos";

/** O id da parcela: `ref_externa` é "venda:<parcela>[:<produto>]". */
export const parcelaDoLancamento = (
  l: Pick<Lancamento, "origem" | "ref_externa">,
): string | null => (l.origem === "venda" ? (l.ref_externa?.split(":")[1] ?? null) : null);

/** Uma parcela com vários produtos são vários lançamentos: na hora de dar baixa, ela conta uma vez. */
export function semParcelaRepetida<L extends Pick<Lancamento, "origem" | "ref_externa">>(
  lista: readonly L[],
): L[] {
  const vistas = new Set<string>();
  return lista.filter((l) => {
    const parcela = parcelaDoLancamento(l);
    if (!parcela) return true;
    if (vistas.has(parcela)) return false;
    vistas.add(parcela);
    return true;
  });
}

/** Marcar como pago (ou recebido), seja lançamento comum ou de venda. */
export function pagarLancamento(l: Lancamento): Promise<unknown> {
  const parcela = parcelaDoLancamento(l);
  if (!parcela) return atualizarLancamento(l.id, patchPagar(l));
  return apiClient.patch(`/api/v1/vendas/parcelas/${parcela}`, {
    acao: "receber",
    paid_on: l.data > hoje() ? hoje() : l.data,
  });
}
