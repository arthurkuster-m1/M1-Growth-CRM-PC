"use client";

import { useQuery } from "@tanstack/react-query";

import type { ClienteNoPlacar, SemanaDoPlacar } from "@/lib/agencia/placar";
import { apiClient } from "@/lib/api/client";

export function usePlacarDaAgencia(semana: SemanaDoPlacar) {
  return useQuery({
    queryKey: ["agencia", "placar", semana],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { clientes: ClienteNoPlacar[]; falharam: string[] } }>(
          `/api/v1/agencia/placar?semana=${semana}`,
        )
      ).data,
    staleTime: 5 * 60_000,
  });
}
