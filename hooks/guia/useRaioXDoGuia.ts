"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { CampoDoRaioX, ChaveDoRaioX } from "@/lib/guia/raio-x";

export const CHAVE_DO_RAIO_X = ["guia", "raio-x"] as const;

export interface RespostaDoRaioX {
  /** `false` quando falta a migration 0711 (o Raio-X aparece, só não dá para editar). */
  disponivel: boolean;
  campos: CampoDoRaioX[];
}

/** O Raio-X do cliente da empresa ativa: automático das respostas da Fase 0, com as edições à mão. */
export function useRaioXDoGuia() {
  return useQuery({
    queryKey: CHAVE_DO_RAIO_X,
    queryFn: async () =>
      (await apiClient.get<{ data: RespostaDoRaioX }>("/api/v1/guia/trilha/raio-x")).data,
    staleTime: 15_000,
  });
}

/** Corrige à mão um campo (`texto`) ou devolve ao automático (`null`). */
export function useEditarRaioX() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { campo: ChaveDoRaioX; texto: string | null }) =>
      (await apiClient.put("/api/v1/guia/trilha/raio-x", p)) as unknown,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DO_RAIO_X }),
  });
}
