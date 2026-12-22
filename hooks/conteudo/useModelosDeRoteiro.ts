"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { EntradaDoModelo, ModeloDeRoteiro } from "@/lib/conteudo/modelos-de-roteiro";
import { registrarDesfazer } from "@/lib/motor/desfazer";

const ROTA = "/api/v1/marketing/conteudo/modelos-de-roteiro";
const CHAVE = ["conteudo", "modelos-de-roteiro"] as const;

interface DadosDosModelos {
  modelos: ModeloDeRoteiro[];
  org_id: string;
}

/** Os modelos que a agência montou (os desta empresa e os das outras que a pessoa atende). */
export function useModelosDeRoteiro(ligado = true) {
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: DadosDosModelos }>(ROTA)).data,
    staleTime: 10_000,
    enabled: ligado,
  });
  return {
    modelos: consulta.data?.modelos ?? [],
    orgId: consulta.data?.org_id ?? null,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

export function useAcoesDosModelos() {
  const qc = useQueryClient();
  const tentar = async (acao: () => Promise<unknown>): Promise<boolean> => {
    try {
      await acao();
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      void qc.invalidateQueries({ queryKey: CHAVE });
    }
  };
  const criar = (entrada: EntradaDoModelo) =>
    tentar(async () => {
      const r = await apiClient.post<{ data: { modelo: ModeloDeRoteiro } }>(ROTA, entrada);
      const { id } = r.data.modelo;
      registrarDesfazer({
        rotulo: "Novo modelo",
        desfazer: () => tentar(() => apiClient.delete(`${ROTA}/${id}`)),
      });
    });
  return {
    criar,
    editar: (antes: ModeloDeRoteiro, entrada: EntradaDoModelo) =>
      tentar(async () => {
        await apiClient.patch(`${ROTA}/${antes.id}`, entrada);
        const { nome, descricao, blocos } = antes;
        registrarDesfazer({
          rotulo: "Edição do modelo",
          desfazer: () =>
            tentar(() => apiClient.patch(`${ROTA}/${antes.id}`, { nome, descricao, blocos })),
        });
      }),
    /** Apagar tem volta: desfazer cria o modelo de novo, igual. */
    apagar: ({ id, nome, descricao, blocos }: ModeloDeRoteiro) =>
      tentar(async () => {
        await apiClient.delete(`${ROTA}/${id}`);
        registrarDesfazer({
          rotulo: nome,
          desfazer: () => tentar(() => apiClient.post(ROTA, { nome, descricao, blocos })),
        });
      }),
  };
}
