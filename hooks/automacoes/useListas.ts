"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { LinhaDaTabela } from "@/lib/listas/colunas";
import type { Filtro } from "@/lib/listas/filtro";

export interface ListaNaTela {
  id: string;
  nome: string;
  tipo: "manual" | "filtro";
  filtro: Filtro;
  total: number;
}

export interface ClienteNaTela {
  id: string;
  nome: string;
  telefone: string | null;
}

const LISTAS = ["listas"] as const;

export function useListas(ligado = true) {
  return useQuery({
    queryKey: LISTAS,
    enabled: ligado,
    queryFn: async () => (await apiClient.get<{ data: ListaNaTela[] }>("/api/v1/listas")).data,
    staleTime: 30_000,
  });
}

export function useLista(id: string | null) {
  return useQuery({
    queryKey: [...LISTAS, id],
    enabled: id !== null,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: ListaNaTela & { clientes: ClienteNaTela[]; linhas: LinhaDaTabela[] };
        }>(`/api/v1/listas/${id}`)
      ).data,
  });
}

/** Quantos o filtro pega agora; espera a digitação parar. `null` = não perguntar. */
export function usePreviaDoFiltro(filtro: Filtro | null) {
  const chave = filtro ? JSON.stringify(filtro) : "";
  const [parada, setParada] = useState(chave);
  useEffect(() => {
    const id = setTimeout(() => setParada(chave), 500);
    return () => clearTimeout(id);
  }, [chave]);
  return useQuery({
    queryKey: [...LISTAS, "previa", parada],
    enabled: parada !== "",
    queryFn: async () =>
      (
        await apiClient.post<{
          data: { total: number; amostra: string[]; linhas: LinhaDaTabela[] };
        }>("/api/v1/listas/previa", { filtro: JSON.parse(parada) as Filtro })
      ).data,
  });
}

/** Uma escrita nas listas: ao dar certo, relê tudo; o erro vira aviso. */
export function useEscritaDeListas<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => cliente.invalidateQueries({ queryKey: LISTAS }),
    onError: showApiError,
  });
}

/** O que se pode escolher nas regras: tags, anúncios, etapas… */
export function useOpcoesDasListas() {
  return useQuery({
    queryKey: [...LISTAS, "opcoes"],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: Record<string, Array<[string, string]>> }>(
          "/api/v1/listas/opcoes",
        )
      ).data,
  });
}
