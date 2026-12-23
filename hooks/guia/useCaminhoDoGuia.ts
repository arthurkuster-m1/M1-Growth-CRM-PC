"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { CHAVE_DA_TRILHA } from "@/hooks/guia/useTrilhaDoGuia";
import { apiClient } from "@/lib/api/client";
import type { MedidoNoCrm } from "@/lib/guia/caminho";

/** O que o CRM mediu nos últimos 30 dias (contatos, vendas e anúncios). */
export function useMedidoNoCrm() {
  return useQuery({
    queryKey: ["guia", "caminho", "medido"],
    queryFn: async () =>
      (await apiClient.get<{ data: { medido: MedidoNoCrm } }>("/api/v1/guia/caminho")).data.medido,
    staleTime: 60_000,
    retry: 1,
  });
}

/** Cria em Tarefas as tarefas do caminho que a pessoa aprovou. */
export function useCriarTarefasDoCaminho() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pedido: { inicio: string; tarefas: string[] }) =>
      (
        await apiClient.post<{ data: { criadas: Array<{ acaoId: string; taskId: string }> } }>(
          "/api/v1/guia/caminho/tarefas",
          pedido,
        )
      ).data,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}
