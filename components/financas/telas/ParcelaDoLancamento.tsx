"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Sheet, Skeleton } from "@/components/financas/kit";
import { apiClient } from "@/lib/api/client";
import { linhasDeParcelas, type VendaDaCarteira } from "@/lib/financas/clientes";
import { hoje } from "@/lib/financas/formato";
import { pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";

import { GerirParcela } from "./GerirParcela";

/** As vendas com as parcelas: a mesma consulta de Finanças › Clientes. */
export const useCarteiraDeVendas = () =>
  useQuery({
    queryKey: ["financas", "clientes"],
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: VendaDaCarteira[] } }>("/api/v1/financas/clientes"))
        .data.vendas,
  });

/**
 * Tocar numa entrada que veio de uma venda, em qualquer tela das Finanças, abre a PARCELA dela:
 * receber, mudar, cancelar ou editar a venda, sem sair do lugar.
 */
export function ParcelaDoLancamento({
  parcela,
  aoFechar,
  aoMudar,
  aoAjustar,
  senao,
}: {
  parcela: string;
  aoFechar: () => void;
  aoMudar: () => void;
  /** Conta, categoria e anotação são do lançamento, não da parcela. */
  aoAjustar: () => void;
  /** O que mostrar se a parcela não estiver mais na carteira. */
  senao: ReactNode;
}) {
  const consulta = useCarteiraDeVendas();
  if (consulta.isLoading) {
    return (
      <Sheet open onClose={aoFechar} title="Parcela">
        <Skeleton h={48} />
        <Skeleton h={48} />
      </Sheet>
    );
  }
  const linha = linhasDeParcelas(consulta.data ?? [], hoje()).find((l) => l.id === parcela);
  if (!linha) return senao;
  return (
    <GerirParcela
      l={linha}
      aoFechar={aoFechar}
      aoGravar={aoMudar}
      aoAjustar={aoAjustar}
      aoAbrirVenda={(id) => {
        aoFechar();
        pedirPagamentoDaOportunidade(id, undefined, aoMudar);
      }}
    />
  );
}
