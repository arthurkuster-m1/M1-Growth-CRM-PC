"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import type { ClienteNoResumo } from "@/lib/agencia/resumo";
import { apiClient } from "@/lib/api/client";

const CHAVE = ["agencia", "resumo"] as const;

export function useResumoDaAgencia() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async () =>
      (await apiClient.get<{ data: { clientes: ClienteNoResumo[] } }>("/api/v1/agencia/resumo"))
        .data.clientes,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function usePausarAutomacoesDoCliente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pausar }: { id: string; pausar: boolean }) =>
      apiClient.patch("/api/v1/agencia/automacoes", { cliente_id: id, pausar }),
    onError: showApiError,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE }),
  });
}
