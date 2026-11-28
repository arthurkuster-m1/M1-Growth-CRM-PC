"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { AlvoDoPeriodo, RespostasDaFase0 } from "@/lib/guia/onboarding";

export const CHAVE_DA_TRILHA = ["guia", "trilha"] as const;

export interface RespostaDaTrilha {
  /** `false` quando falta a migration 0708 (o resto do Guia segue funcionando). */
  disponivel: boolean;
  respostas: RespostasDaFase0;
  liberadoEm: string | null;
  exigida: boolean;
  /** Ids de ação ou de configuração marcados à mão. */
  feitas: string[];
  /** Ids das perguntas obrigatórias que ainda faltam. */
  faltando: string[];
  alvo: AlvoDoPeriodo;
}

export type EntradaDeResposta = { valor?: unknown; naoSei?: boolean; por?: string } | null;

/** A Fase 0 e as marcas da trilha da empresa ativa. */
export function useTrilhaDoGuia(opts: { ativo?: boolean } = {}) {
  return useQuery({
    enabled: opts.ativo ?? true,
    queryKey: CHAVE_DA_TRILHA,
    queryFn: async () =>
      (await apiClient.get<{ data: RespostaDaTrilha }>("/api/v1/guia/trilha")).data,
    staleTime: 15_000,
  });
}

/** Salva respostas (só as que mudaram), com a tela mudando na hora e voltando se o servidor recusar. */
export function useSalvarRespostas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entradas: Record<string, EntradaDeResposta>) =>
      (
        await apiClient.put<{ data: { liberadoEm: string | null; faltando: string[] } }>(
          "/api/v1/guia/trilha/onboarding",
          { respostas: entradas },
        )
      ).data,
    onMutate: async (entradas) => {
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA);
      if (antes) {
        const respostas: Record<string, RespostasDaFase0[string]> = { ...antes.respostas };
        for (const [id, e] of Object.entries(entradas)) {
          if (e === null) delete respostas[id];
          else
            respostas[id] = {
              valor: e.valor,
              naoSei: e.naoSei,
              por: e.por as "cliente" | "agencia",
            };
        }
        qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, { ...antes, respostas });
      }
      return { antes };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE_DA_TRILHA, ctx.antes);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}

/** Marca ou desmarca à mão uma ação (ou configuração) da trilha. */
export function useMarcarItemDaTrilha() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, feito }: { itemId: string; feito: boolean }) =>
      (await apiClient.put("/api/v1/guia/trilha/marcas", { itemId, feito })) as unknown,
    onMutate: async ({ itemId, feito }) => {
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA);
      if (antes) {
        const feitas = feito
          ? [...new Set([...antes.feitas, itemId])]
          : antes.feitas.filter((x) => x !== itemId);
        qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, { ...antes, feitas });
      }
      return { antes };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE_DA_TRILHA, ctx.antes);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}

/** Liga ou desliga a trava do app até as perguntas iniciais serem respondidas. */
export function useAlterarTravaDaFase0() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (exigida: boolean) =>
      (await apiClient.put("/api/v1/guia/trilha/exigida", { exigida })) as unknown,
    onMutate: async (exigida) => {
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA);
      if (antes) qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, { ...antes, exigida });
      return { antes };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE_DA_TRILHA, ctx.antes);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}
