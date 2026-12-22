"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { CanalDaPeca } from "@/lib/conteudo/pecas";
import type { ContaConectada, EntradaDaConta, PostDoConteudo } from "@/lib/conteudo/posts";
import { registrarDesfazer } from "@/lib/motor/desfazer";
import type { ContaDaRede, MotivoDaFalha } from "@/lib/redes-sociais/tipos";

const BASE = "/api/v1/marketing/conteudo";
const POSTS = ["conteudo", "posts"] as const;
const CONTAS = ["conteudo", "contas"] as const;
/** Quem lê a rede na hora pode demorar: a primeira vez traz o último ano de posts. */
const LENDO_A_REDE = { timeoutMs: 120_000 };

/** Os posts reais: os de uma peça ou os publicados nos últimos `dias`. */
export function usePosts(filtro: { peca: string } | { dias: number }, ligado = true) {
  const recorte = "peca" in filtro ? `peca=${filtro.peca}` : `dias=${filtro.dias}`;
  const consulta = useQuery({
    queryKey: [...POSTS, recorte],
    queryFn: async () =>
      (await apiClient.get<{ data: { posts: PostDoConteudo[] } }>(`${BASE}/posts?${recorte}`)).data
        .posts,
    staleTime: 30_000,
    enabled: ligado,
  });
  return {
    posts: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

export function useAcoesDosPosts() {
  const qc = useQueryClient();
  // A ligação muda a etapa da peça e os Resultados: recarrega o Conteúdo inteiro.
  const recarregar = () => qc.invalidateQueries({ queryKey: ["conteudo"] });

  const ligar = async (post: PostDoConteudo, peca_id: string | null): Promise<boolean> => {
    try {
      await apiClient.patch(`${BASE}/posts/${post.id}`, { peca_id });
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      await recarregar();
    }
  };

  return {
    ligar: async (post: PostDoConteudo, peca_id: string | null): Promise<boolean> => {
      const deu = await ligar(post, peca_id);
      if (deu) {
        registrarDesfazer({
          rotulo: "Post da peça",
          desfazer: () => ligar({ ...post, peca_id }, post.peca_id),
        });
      }
      return deu;
    },
    ligarPeloLink: async (
      url: string,
      peca_id: string,
      canal: CanalDaPeca | null = null,
    ): Promise<PostDoConteudo | null> => {
      try {
        const r = await apiClient.post<{ data: { post: PostDoConteudo } }>(
          `${BASE}/posts`,
          { url, peca_id, ...(canal === "email" ? { canal } : {}) },
          LENDO_A_REDE,
        );
        return r.data.post;
      } catch (e) {
        showApiError(e);
        return null;
      } finally {
        await recarregar();
      }
    },
    atualizarAgora: async (): Promise<{ contas: number; falhas: number } | null> => {
      try {
        return (
          await apiClient.post<{ data: { contas: number; falhas: number } }>(
            `${BASE}/contas/atualizar`,
            {},
            LENDO_A_REDE,
          )
        ).data;
      } catch (e) {
        showApiError(e);
        return null;
      } finally {
        await recarregar();
      }
    },
  };
}

export interface RespostaDaConexao {
  /** As contas que a chave alcança, para escolher. */
  contas: ContaDaRede[];
  conectada: { id: string; erro: MotivoDaFalha | null } | null;
}

export function useContas() {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: CONTAS,
    queryFn: async () =>
      (await apiClient.get<{ data: { contas: ContaConectada[] } }>(`${BASE}/contas`)).data.contas,
    staleTime: 30_000,
  });
  return {
    contas: consulta.data ?? [],
    carregando: consulta.isLoading,
    erro: consulta.error && !consulta.data ? consulta.error : null,
    tentarDeNovo: () => void consulta.refetch(),
    /** Sem `conta_id`, só lista as contas da chave; com ele, conecta. Nada da chave fica na tela. */
    conectar: async (entrada: EntradaDaConta): Promise<RespostaDaConexao | null> => {
      try {
        const r = await apiClient.post<{ data: RespostaDaConexao }>(
          `${BASE}/contas`,
          entrada,
          LENDO_A_REDE,
        );
        if (r.data.conectada) await qc.invalidateQueries({ queryKey: ["conteudo"] });
        return r.data;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    desconectar: async (id: string): Promise<boolean> => {
      try {
        await apiClient.delete(`${BASE}/contas/${id}`);
        return true;
      } catch (e) {
        showApiError(e);
        return false;
      } finally {
        await qc.invalidateQueries({ queryKey: ["conteudo"] });
      }
    },
  };
}
