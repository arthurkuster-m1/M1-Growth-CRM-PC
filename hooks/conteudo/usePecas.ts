"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import type { ConfigDoConteudo } from "@/lib/conteudo/config";
import {
  passagem,
  textoAberto,
  type AcaoDaPeca,
  type CanalDaPeca,
  type EdicaoDaPeca,
  type Peca,
  type PecaResumida,
  type RegistroDaPeca,
} from "@/lib/conteudo/pecas";
import type { NumerosDaPeca, ResultadoDaPeca } from "@/lib/conteudo/resultados";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";

const BASE = "/api/v1/marketing/conteudo";
const LISTA = ["conteudo", "pecas"] as const;
const RESULTADOS = ["conteudo", "resultados"] as const;
const CONFIG = ["conteudo", "config"] as const;
const umaPeca = (id: string) => ["conteudo", "peca", id] as const;

export interface DadosDasPecas {
  pecas: PecaResumida[];
  linhas: string[];
  canais: CanalDaPeca[];
  pode_editar: boolean;
}
export interface DadosDaPeca {
  peca: Peca;
  /** O gancho do Playbook que ela usa (só para a agência). */
  gancho_id: string | null;
  historico: RegistroDaPeca[];
  pode_editar: boolean;
  org_id: string;
}

/** O inverso de uma etapa, quando existe um que não perde nada: é o que o Ctrl+Z faz. */
const INVERSA: Partial<Record<AcaoDaPeca, AcaoDaPeca>> = {
  virar_peca: "voltar_para_ideia",
  voltar_para_ideia: "virar_peca",
  tirar_do_ar: "por_no_ar",
};

function pintar(qc: QueryClient, id: string, patch: Partial<Peca>) {
  qc.setQueryData<DadosDasPecas>(LISTA, (d) =>
    d ? { ...d, pecas: d.pecas.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : d,
  );
  qc.setQueryData<DadosDaPeca>(umaPeca(id), (d) =>
    d ? { ...d, peca: { ...d.peca, ...patch } } : d,
  );
}
const pintarGancho = (qc: QueryClient, id: string, gancho_id: string | null) =>
  qc.setQueryData<DadosDaPeca>(umaPeca(id), (d) => (d ? { ...d, gancho_id } : d));
const recarregar = (qc: QueryClient) => qc.invalidateQueries({ queryKey: ["conteudo"] });

/** As ações sobre as peças. Tudo muda na tela na hora e volta atrás se o servidor recusar. */
export function useAcoesDasPecas() {
  const qc = useQueryClient();

  const gravar = async (id: string, patch: EdicaoDaPeca): Promise<boolean> => {
    // Um recarregamento a caminho traria o valor antigo por cima do que a pessoa acabou de mudar.
    await qc.cancelQueries({ queryKey: ["conteudo"] });
    pintar(qc, id, patch as Partial<Peca>);
    try {
      await apiClient.patch(`${BASE}/pecas/${id}`, patch);
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      void recarregar(qc);
    }
  };

  const mudarStatus = async (
    id: string,
    acao: AcaoDaPeca,
    extra: { versao?: number; comentario?: string } = {},
  ): Promise<boolean> => {
    const antes = qc.getQueryData<DadosDasPecas>(LISTA)?.pecas.find((p) => p.id === id);
    await qc.cancelQueries({ queryKey: ["conteudo"] });
    pintar(qc, id, { status: passagem(acao).para });
    try {
      await apiClient.post(`${BASE}/pecas/${id}/status`, { acao, ...extra });
      const inversa = INVERSA[acao];
      if (inversa) {
        registrarDesfazer({
          rotulo: antes?.titulo,
          desfazer: () => mudarStatus(id, inversa),
        });
      }
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      void recarregar(qc);
    }
  };

  return {
    mudarStatus,
    criar: async (
      entrada: EdicaoDaPeca & { titulo: string; status?: "ideia" | "rascunho" },
    ): Promise<Peca | null> => {
      try {
        const r = await apiClient.post<{ data: { peca: Peca } }>(`${BASE}/pecas`, entrada);
        const { peca } = r.data;
        qc.setQueryData<DadosDasPecas>(LISTA, (d) =>
          d && !d.pecas.some((p) => p.id === peca.id) ? { ...d, pecas: [...d.pecas, peca] } : d,
        );
        registrarDesfazer({
          rotulo: peca.titulo,
          desfazer: async () => {
            await apiClient.delete(`${BASE}/pecas/${peca.id}`);
            void recarregar(qc);
          },
        });
        void recarregar(qc);
        return peca;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    editar: async (id: string, patch: EdicaoDaPeca): Promise<boolean> => {
      const antes =
        qc.getQueryData<DadosDasPecas>(LISTA)?.pecas.find((p) => p.id === id) ??
        qc.getQueryData<DadosDaPeca>(umaPeca(id))?.peca;
      const deu = await gravar(id, patch);
      if (deu && antes) {
        const volta = valoresAntes(antes, patch) as EdicaoDaPeca;
        registrarDesfazer({ rotulo: antes.titulo, desfazer: () => gravar(id, volta) });
      }
      return deu;
    },
    /** O texto e os criativos: salvam sozinhos e o editor tem o próprio Ctrl+Z. */
    salvarConteudo: async (id: string, patch: Pick<EdicaoDaPeca, "blocos" | "criativos">) => {
      await apiClient.patch(`${BASE}/pecas/${id}`, patch);
      pintar(qc, id, patch as Partial<Peca>);
    },
    apagar: async (id: string): Promise<boolean> => {
      try {
        await apiClient.delete(`${BASE}/pecas/${id}`);
        qc.setQueryData<DadosDasPecas>(LISTA, (d) =>
          d ? { ...d, pecas: d.pecas.filter((p) => p.id !== id) } : d,
        );
        return true;
      } catch (e) {
        showApiError(e);
        return false;
      } finally {
        void qc.invalidateQueries({ queryKey: LISTA });
      }
    },
    salvarResultado: async (id: string, numeros: NumerosDaPeca): Promise<boolean> => {
      try {
        await apiClient.put(`${BASE}/pecas/${id}/resultados`, numeros);
        await qc.invalidateQueries({ queryKey: RESULTADOS });
        return true;
      } catch (e) {
        showApiError(e);
        return false;
      }
    },
    trocarGancho: async (id: string, gancho_id: string | null): Promise<void> => {
      const trocar = async (novo: string | null) => {
        await qc.cancelQueries({ queryKey: ["conteudo"] });
        pintarGancho(qc, id, novo);
        try {
          await apiClient.patch(`${BASE}/pecas/${id}`, { gancho_id: novo });
          return true;
        } catch (e) {
          showApiError(e);
          return false;
        } finally {
          void recarregar(qc);
        }
      };
      const antes = qc.getQueryData<DadosDaPeca>(umaPeca(id))?.gancho_id ?? null;
      if (await trocar(gancho_id)) {
        registrarDesfazer({ rotulo: "Gancho", desfazer: () => trocar(antes) });
      }
    },
    /** Só as peças com o texto aberto aceitam mudar formato, redes e título. */
    comTextoAberto: (ids: readonly string[]) => {
      const pecas = qc.getQueryData<DadosDasPecas>(LISTA)?.pecas ?? [];
      return ids.filter((id) => pecas.some((p) => p.id === id && textoAberto(p.status)));
    },
  };
}

export function usePecas() {
  const consulta = useQuery({
    queryKey: LISTA,
    queryFn: async () => (await apiClient.get<{ data: DadosDasPecas }>(`${BASE}/pecas`)).data,
    staleTime: 10_000,
  });
  return {
    pecas: consulta.data?.pecas ?? [],
    linhas: consulta.data?.linhas ?? [],
    canais: consulta.data?.canais ?? [],
    podeEditar: consulta.data?.pode_editar ?? false,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

export function usePeca(id: string, ligada = true) {
  const consulta = useQuery({
    queryKey: umaPeca(id),
    queryFn: async () => (await apiClient.get<{ data: DadosDaPeca }>(`${BASE}/pecas/${id}`)).data,
    staleTime: 10_000,
    enabled: ligada,
  });
  return {
    dados: consulta.data ?? null,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

export function useResultadosDoConteudo() {
  const consulta = useQuery({
    queryKey: RESULTADOS,
    queryFn: async () =>
      (await apiClient.get<{ data: { resultados: ResultadoDaPeca[] } }>(`${BASE}/resultados`)).data
        .resultados,
    staleTime: 30_000,
  });
  return {
    resultados: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

export function useConfigDoConteudo() {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: CONFIG,
    queryFn: async () =>
      (await apiClient.get<{ data: ConfigDoConteudo }>(`${BASE}/configuracoes`)).data,
    staleTime: 30_000,
  });
  return {
    config: consulta.data ?? null,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
    salvar: async (nova: ConfigDoConteudo) => {
      await qc.cancelQueries({ queryKey: CONFIG });
      qc.setQueryData<ConfigDoConteudo>(CONFIG, (d) => (d ? { ...d, ...nova } : d));
      try {
        await apiClient.put(`${BASE}/configuracoes`, nova);
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar(qc);
      }
    },
  };
}
