"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { RascunhoDoCronograma } from "@/lib/guia/cronograma-rascunho-guardado";

export const CHAVE_DO_RASCUNHO = ["guia", "cronograma-rascunho"] as const;
const BASE = "/api/v1/guia/cronograma-rascunho";

/** O rascunho do cronograma que o Guia propõe (só a agência vê). */
export function useRascunhoDoCronograma() {
  return useQuery({
    queryKey: CHAVE_DO_RASCUNHO,
    queryFn: async () => (await apiClient.get<{ data: RascunhoDoCronograma }>(BASE)).data,
    staleTime: 10_000,
  });
}

export function useAcoesDoRascunho() {
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: CHAVE_DO_RASCUNHO });
  const gerar = useMutation({
    mutationFn: async () => (await apiClient.post(BASE, { acao: "gerar" })) as unknown,
    onSettled: recarregar,
  });
  const aprovar = useMutation({
    mutationFn: async () =>
      (await apiClient.post<{ data: { criados: number } }>(BASE, { acao: "aprovar" })).data,
    onSettled: async () => {
      await recarregar();
      // O cronograma real ganhou barras: a tela dele relê.
      await qc.invalidateQueries({ queryKey: ["cronograma"] });
    },
  });
  const descartar = useMutation({
    mutationFn: async (acaoId?: string) =>
      (await apiClient.delete(BASE, acaoId ? { acaoId } : {})) as unknown,
    onSettled: recarregar,
  });
  return { gerar, aprovar, descartar };
}
