"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import type { AcaoNoBanco, ItemDoBanco } from "@/lib/vendas/banco";
import type { RespostaDoTreino } from "@/lib/vendas/treino";

const BANCO = ["vendas", "objecoes"] as const;
const RESPOSTAS = ["vendas", "treino"] as const;

export interface BancoDeObjecoes {
  itens: ItemDoBanco[];
  escondidas: { chave: string; objecao: string }[];
  ofertas: { chave: string; titulo: string }[];
  podeEditar: boolean;
  /** A atualização do banco ainda não foi aplicada: dá para ver e treinar, não para guardar. */
  semBanco: boolean;
}

export const useBancoDeObjecoes = () =>
  useQuery({
    queryKey: BANCO,
    queryFn: async () =>
      (await apiClient.get<{ data: BancoDeObjecoes }>("/api/v1/treino-de-vendas/objecoes")).data,
  });

export function useAcaoNoBanco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: AcaoNoBanco) =>
      (await apiClient.post<{ data: { chave: string } }>("/api/v1/treino-de-vendas/objecoes", a))
        .data,
    onError: showApiError,
    onSettled: () => qc.invalidateQueries({ queryKey: BANCO }),
  });
}

export const useRespostasDoTreino = () =>
  useQuery({
    queryKey: RESPOSTAS,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { respostas: RespostaDoTreino[]; semBanco: boolean } }>(
          "/api/v1/treino-de-vendas/respostas",
        )
      ).data,
  });

/** Guarda uma resposta sem parar o jogo. Entra na tela na hora; `semBanco` = só vale até recarregar. */
export function useGuardarResposta() {
  const qc = useQueryClient();
  return (r: Omit<RespostaDoTreino, "em">) => {
    type Guardadas = { respostas: RespostaDoTreino[]; semBanco: boolean };
    const antes = qc.getQueryData<Guardadas>(RESPOSTAS);
    // Fora do Treino a lista ainda não foi lida: não se inventa uma com uma resposta só.
    if (antes)
      qc.setQueryData<Guardadas>(RESPOSTAS, {
        ...antes,
        respostas: [{ ...r, em: new Date().toISOString() }, ...antes.respostas],
      });
    if (antes?.semBanco) return;
    void apiClient.post("/api/v1/treino-de-vendas/respostas", r).then(
      () => (antes ? undefined : qc.invalidateQueries({ queryKey: RESPOSTAS })),
      (e: unknown) => {
        // Sem a atualização do banco o treino vale assim mesmo; a tela do Treino já avisa.
        if (!(e instanceof ApiError && e.code === "vendas_sem_migration")) showApiError(e);
      },
    );
  };
}
