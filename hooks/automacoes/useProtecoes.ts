"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { ProtecoesDasAutomacoes } from "@/lib/automation/protecoes";

const CHAVE = ["automacoes", "protecoes"] as const;
const URL = "/api/v1/automacoes/protecoes";

export function useProtecoes() {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: ProtecoesDasAutomacoes }>(URL)).data,
    refetchInterval: 60_000,
  });
}

export interface MudancaDeProtecao {
  pausar?: boolean;
  limite_por_lead?: number | null;
  limite_da_empresa?: number | null;
  modo_de_teste?: boolean;
}

export function useMudarProtecoes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: MudancaDeProtecao) =>
      (await apiClient.patch<{ data: ProtecoesDasAutomacoes }>(URL, m)).data,
    onSuccess: (dados) => qc.setQueryData(CHAVE, dados),
    onError: showApiError,
  });
}
