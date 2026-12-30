"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import type { ModeloDeAtendimentoDoTipo } from "@/lib/agenda/modelos-de-atendimento";
import { apiClient } from "@/lib/api/client";
import type { RoteirosDaAgenda, TextoDoRoteiro } from "@/lib/vendas/roteiros";

/** Começa igual à da página do compromisso: salvar em qualquer lugar atualiza todos. */
const DA_AGENDA = ["agenda", "modelos-de-atendimento"];
const ROTA = "/api/v1/agenda/roteiros";
const ROTA_DO_TIPO = "/api/v1/agenda/modelos-de-atendimento";

/** Os roteiros da empresa e qual deles cada tipo de agendamento usa. */
export const useRoteiros = () =>
  useQuery({
    queryKey: [...DA_AGENDA, "com-nome"],
    queryFn: async () => (await apiClient.get<{ data: RoteirosDaAgenda }>(ROTA_DO_TIPO)).data,
  });

/** Cria (sem `id`) ou grava um roteiro, e devolve o id dele. */
export function useSalvarRoteiro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...r }: TextoDoRoteiro & { id: string | null }) => {
      const resposta = id
        ? await apiClient.put<{ data: { id: string } }>(`${ROTA}/${id}`, r)
        : await apiClient.post<{ data: { id: string } }>(ROTA, r);
      return resposta.data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: DA_AGENDA }),
    onError: showApiError,
  });
}

export function useApagarRoteiro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`${ROTA}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: DA_AGENDA }),
    onError: showApiError,
  });
}

/** O que aparece no atendimento de um tipo, e com qual roteiro. */
export type TelaDoTipo = Pick<ModeloDeAtendimentoDoTipo, "modelo" | "blocos"> & {
  roteiro_id: string | null;
};
export const salvarTelaDoTipo = (tipo: string, { modelo, blocos, roteiro_id }: TelaDoTipo) =>
  apiClient.put(ROTA_DO_TIPO, { event_type_id: tipo, modelo, blocos, roteiro_id });

export function useSalvarTelaDoTipo() {
  const qc = useQueryClient();
  return useMutation({
    // Uma de cada vez: dois toques seguidos chegariam trocados.
    scope: { id: "tela-do-tipo" },
    mutationFn: ({ tipo, tela }: { tipo: string; tela: TelaDoTipo }) =>
      salvarTelaDoTipo(tipo, tela),
    onSuccess: () => qc.invalidateQueries({ queryKey: DA_AGENDA }),
    onError: showApiError,
  });
}
