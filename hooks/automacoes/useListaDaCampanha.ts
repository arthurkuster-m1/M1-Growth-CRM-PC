"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { PainelDaLista } from "@/lib/listas/painel";

export interface ListaDaCampanhaNaTela {
  painel: PainelDaLista;
  leads: Array<{
    contact_id: string;
    nome: string;
    telefone: string | null;
    abordado_em: string | null;
    respondeu_em: string | null;
  }>;
  automacoes: Array<{ id: string; nome: string; ligada: boolean }>;
}

export function useListaDaCampanha(campanhaId: string) {
  return useQuery({
    queryKey: ["campanha-lista", campanhaId],
    queryFn: async () =>
      (
        await apiClient.get<{ data: ListaDaCampanhaNaTela }>(
          `/api/v1/demand-campaigns/${campanhaId}/lista`,
        )
      ).data,
    refetchInterval: 60_000,
  });
}
