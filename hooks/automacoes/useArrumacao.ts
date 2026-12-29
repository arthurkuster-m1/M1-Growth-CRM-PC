"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { Acao, Arrumacao, TipoArrumavel } from "@/lib/arrumacao/tipos";

const chave = (tipo: TipoArrumavel) => ["arrumacao", tipo] as const;

export function useArrumacao(tipo: TipoArrumavel, ligado = true) {
  return useQuery({
    queryKey: chave(tipo),
    enabled: ligado,
    queryFn: async () =>
      (await apiClient.get<{ data: Arrumacao }>(`/api/v1/arrumacao?tipo=${tipo}`)).data,
    staleTime: 30_000,
  });
}

export function useArrumar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (acao: Acao) =>
      (await apiClient.post<{ data: { id: string | null } }>("/api/v1/arrumacao", acao)).data,
    // A ordem nova já fica na tela enquanto grava.
    onMutate: (acao: Acao) => {
      if (acao.acao !== "ordenar") return;
      cliente.setQueryData<Arrumacao>(chave(acao.tipo), (a) => {
        if (!a) return a;
        const posicao = new Map(acao.ids.map((id, i) => [id, i + 1]));
        if (acao.de === "pastas") {
          return {
            ...a,
            pastas: a.pastas
              .map((p) => ({ ...p, posicao: posicao.get(p.id) ?? p.posicao }))
              .sort((x, y) => x.posicao - y.posicao),
          };
        }
        const conhecidos = new Set(a.itens.map((i) => i.item_id));
        return {
          ...a,
          itens: [
            ...a.itens.map((i) => ({ ...i, posicao: posicao.get(i.item_id) ?? i.posicao })),
            ...acao.ids
              .filter((id) => !conhecidos.has(id))
              .map((id) => ({
                item_id: id,
                pasta_id: null,
                posicao: posicao.get(id)!,
                categoria_id: null,
                campanha_id: null,
              })),
          ],
        };
      });
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ["arrumacao"] }),
    onError: showApiError,
  });
}

export function useNomesDasCampanhas(ligado = true) {
  return useQuery({
    queryKey: ["demand-campaigns", "nomes"],
    enabled: ligado,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { campanhas: Array<{ id: string; name: string }> } }>(
          "/api/v1/demand-campaigns",
        )
      ).data.campanhas,
    staleTime: 60_000,
  });
}
