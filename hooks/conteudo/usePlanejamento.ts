"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { EntradaDoPlano, PlanoDeConteudo } from "@/lib/conteudo/planejamento";
import { registrarDesfazer } from "@/lib/motor/desfazer";

const URL_DO_PLANO = "/api/v1/marketing/conteudo/planejamento";
const CHAVE = ["conteudo", "planejamento"] as const;

export interface DadosDoPlanejamento {
  planos: PlanoDeConteudo[];
  linhas: { id: string; nome: string }[];
  /** O dia de hoje no fuso da empresa. */
  hoje: string;
}

/** O planejamento é da agência: para o cliente, `ligado = false`. */
export function usePlanejamento(ligado: boolean) {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: DadosDoPlanejamento }>(URL_DO_PLANO)).data,
    staleTime: 10_000,
    enabled: ligado,
  });
  const recarregar = () => qc.invalidateQueries({ queryKey: CHAVE });

  const gravar = async (entrada: EntradaDoPlano): Promise<PlanoDeConteudo | null> => {
    try {
      const r = await apiClient.put<{ data: { plano: PlanoDeConteudo } }>(URL_DO_PLANO, entrada);
      return r.data.plano;
    } catch (e) {
      showApiError(e);
      return null;
    } finally {
      await recarregar();
    }
  };
  const apagar = async (id: string): Promise<boolean> => {
    try {
      await apiClient.delete(`${URL_DO_PLANO}/${id}`);
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      await recarregar();
    }
  };
  const entradaDe = ({ inicio, nome, itens }: PlanoDeConteudo): EntradaDoPlano => ({
    inicio,
    nome,
    itens,
  });

  return {
    dados: consulta.data ?? null,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    salvar: async (entrada: EntradaDoPlano): Promise<boolean> => {
      const antes = consulta.data?.planos.find((p) => p.inicio === entrada.inicio);
      const novo = await gravar(entrada);
      if (!novo) return false;
      registrarDesfazer({
        rotulo: "Planejamento",
        desfazer: async () => (antes ? (await gravar(entradaDe(antes))) !== null : apagar(novo.id)),
      });
      return true;
    },
    cancelar: async (plano: PlanoDeConteudo): Promise<boolean> => {
      const deu = await apagar(plano.id);
      if (deu) {
        registrarDesfazer({
          rotulo: "Planejamento",
          desfazer: async () => (await gravar(entradaDe(plano))) !== null,
        });
      }
      return deu;
    },
  };
}
