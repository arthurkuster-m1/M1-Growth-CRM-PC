"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { apiClient } from "@/lib/api/client";
import type { ClienteSimples } from "@/lib/crm/clientes-simples";

export interface ListaDeClientesSimples {
  hoje: string;
  clientes: ClienteSimples[];
  recebido_no_mes_cents: number;
  lista_incompleta: boolean;
  pode_editar: boolean;
}

/** A lista do CRM simples. A chave começa em "clientes": tudo que já recarrega clientes a recarrega. */
export function useClientesSimples(ativo = true) {
  return useQuery({
    queryKey: ["clientes", "simples"],
    enabled: ativo,
    staleTime: 15_000,
    queryFn: async () =>
      (await apiClient.get<{ data: ListaDeClientesSimples }>("/api/v1/clientes/simples")).data,
  });
}

/** Um cliente só, com as mesmas contas da lista (ficha e painel do Inbox). */
export function useClienteSimples(contactId: string) {
  return useQuery({
    queryKey: ["clientes", "simples", contactId],
    retry: false,
    staleTime: 15_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: ListaDeClientesSimples }>(
          `/api/v1/clientes/simples?contato=${contactId}`,
        )
      ).data,
  });
}

/** Depois de mexer numa venda ou num cliente: atualiza a lista, a ficha e as vendas. */
export function useRecarregarOCrmSimples() {
  const qc = useQueryClient();
  return useCallback(async () => {
    await Promise.all(
      [["clientes"], ["vendas"], ["vendas-do-cliente"], ["contact-timeline"], ["timeline"]].map(
        (queryKey) => qc.invalidateQueries({ queryKey }),
      ),
    );
  }, [qc]);
}
