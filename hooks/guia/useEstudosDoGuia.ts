"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { EstudoId, ModoDoEstudo } from "@/lib/guia/estudos";
import type { EstudosDaEmpresa } from "@/lib/guia/estudos-guardado";

export const CHAVE_DOS_ESTUDOS = ["guia", "estudos"] as const;

export type RespostaDosEstudos = EstudosDaEmpresa & { prompts: Record<EstudoId, string> };

/** Os estudos da empresa ativa: texto, modo, etiqueta de IA, prompts prontos e custo do mês. */
export function useEstudosDoGuia() {
  return useQuery({
    queryKey: CHAVE_DOS_ESTUDOS,
    queryFn: async () =>
      (await apiClient.get<{ data: RespostaDosEstudos }>("/api/v1/guia/estudos")).data,
    staleTime: 15_000,
  });
}

/** Salva um estudo à mão (e o modo). Edição otimista: a tela já mostra o texto novo. */
export function useSalvarEstudo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { estudo: EstudoId; modo: ModoDoEstudo; texto: string }) =>
      (await apiClient.put("/api/v1/guia/estudos", p)) as unknown,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DOS_ESTUDOS }),
  });
}

/** "Preencher com IA": gera um rascunho do estudo com a chave da agência. */
export function useGerarEstudoComIa() {
  const qc = useQueryClient();
  return useMutation({
    // A IA leva de 20s a 2min: o prazo padrão (10s) cortaria a chamada.
    mutationFn: async (p: { estudo: EstudoId; comPesquisa?: boolean }) =>
      (
        await apiClient.post<{ data: { pagina: string | null; paginaMotivo: string | null } }>(
          "/api/v1/guia/estudos/gerar",
          p,
          { timeoutMs: 150_000 },
        )
      ).data,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DOS_ESTUDOS }),
  });
}

/** Coloca o estudo como RASCUNHO da página da Estratégia. `substituir` só depois de a pessoa confirmar. */
export function useEnviarEstudoParaPagina() {
  return useMutation({
    mutationFn: async (p: { estudo: EstudoId; substituir?: boolean }) =>
      (await apiClient.post<{ data: { pagina: string } }>("/api/v1/guia/estudos/enviar", p)).data,
  });
}
