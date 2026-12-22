"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { Gancho, Importacao, LinhaEditorial, Playbook } from "@/lib/conteudo/playbook";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";

const BASE = "/api/v1/marketing/conteudo";
const CHAVE = ["conteudo", "playbook"] as const;

export interface DadosDoPlaybook {
  playbook: Playbook;
  linhas: LinhaEditorial[];
  ganchos: Gancho[];
  /** Qual peça usa qual gancho. */
  usos: { peca_id: string; gancho_id: string }[];
  /** O que o Playbook antigo (em texto) tem para trazer. */
  antigo: Importacao | null;
  tem_antigo: boolean;
  pode_editar: boolean;
}
interface Itens {
  linhas: LinhaEditorial;
  ganchos: Gancho;
}
export type TabelaDoPlaybook = keyof Itens;

export function usePlaybook(ligado = true) {
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: DadosDoPlaybook }>(`${BASE}/playbook`)).data,
    staleTime: 10_000,
    enabled: ligado,
  });
  return {
    dados: consulta.data ?? null,
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

/** As ações do Playbook. Mudam na tela na hora; se o servidor recusar, a recarga traz o que vale. */
export function useAcoesDoPlaybook() {
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: ["conteudo"] });
  const pintar = (mudar: (d: DadosDoPlaybook) => DadosDoPlaybook) =>
    qc.setQueryData<DadosDoPlaybook>(CHAVE, (d) => (d ? mudar(d) : d));
  const tentar = async (acao: () => Promise<unknown>): Promise<boolean> => {
    try {
      await acao();
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      void recarregar();
    }
  };
  const tirar = (tabela: TabelaDoPlaybook, id: string) =>
    pintar((d) => ({ ...d, [tabela]: d[tabela].filter((x) => x.id !== id) }));

  const gravar = async (tabela: TabelaDoPlaybook, id: string, patch: object) => {
    await qc.cancelQueries({ queryKey: ["conteudo"] });
    pintar((d) => ({
      ...d,
      [tabela]: d[tabela].map((x) => (x.id === id ? { ...x, ...patch } : x)),
    }));
    return tentar(() => apiClient.patch(`${BASE}/${tabela}/${id}`, patch));
  };
  const apagar = async (tabela: TabelaDoPlaybook, id: string) => {
    await qc.cancelQueries({ queryKey: ["conteudo"] });
    tirar(tabela, id);
    return tentar(() => apiClient.delete(`${BASE}/${tabela}/${id}`));
  };
  const gravarPlaybook = async (patch: Partial<Playbook>) => {
    await qc.cancelQueries({ queryKey: CHAVE });
    pintar((d) => ({ ...d, playbook: { ...d.playbook, ...patch } }));
    return tentar(() => apiClient.put(`${BASE}/playbook`, patch));
  };

  return {
    apagar,
    criar: async <T extends TabelaDoPlaybook>(
      tabela: T,
      entrada: object,
    ): Promise<Itens[T] | null> => {
      let item: Itens[T] | null = null;
      await tentar(async () => {
        const r = await apiClient.post<{ data: { item: Itens[T] } }>(`${BASE}/${tabela}`, entrada);
        const novo = { ...r.data.item, position: Number(r.data.item.position) };
        item = novo;
        pintar((d) => ({ ...d, [tabela]: [...d[tabela], novo] }));
        registrarDesfazer({ rotulo: "Novo item", desfazer: () => apagar(tabela, novo.id) });
      });
      return item;
    },
    editar: async (tabela: TabelaDoPlaybook, id: string, patch: object) => {
      const antes = qc
        .getQueryData<DadosDoPlaybook>(CHAVE)
        ?.[tabela].find((x: { id: string }) => x.id === id);
      const deu = await gravar(tabela, id, patch);
      if (deu && antes) {
        const volta = valoresAntes(antes, patch as Partial<typeof antes>);
        registrarDesfazer({ rotulo: "Edição", desfazer: () => gravar(tabela, id, volta) });
      }
      return deu;
    },
    salvarPlaybook: async (patch: Partial<Playbook>) => {
      const antes = qc.getQueryData<DadosDoPlaybook>(CHAVE)?.playbook;
      const deu = await gravarPlaybook(patch);
      if (deu && antes) {
        const volta = valoresAntes(antes, patch);
        registrarDesfazer({ rotulo: "Playbook", desfazer: () => gravarPlaybook(volta) });
      }
      return deu;
    },
    importar: async (conteudo: Importacao) => {
      let resumo: { linhas: number; ganchos: number } | null = null;
      await tentar(async () => {
        resumo = (
          await apiClient.post<{ data: { linhas: number; ganchos: number } }>(
            `${BASE}/playbook/importar`,
            conteudo,
          )
        ).data;
      });
      return resumo as { linhas: number; ganchos: number } | null;
    },
  };
}
