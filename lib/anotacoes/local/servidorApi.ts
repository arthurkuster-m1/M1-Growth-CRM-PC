/** O servidor de verdade: as rotas `/api/v1/anotacoes` do CRM. */
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import type { NotaAberta, ResumoDaNota } from "@/lib/anotacoes/paginas";

import type { PreferenciaPendente } from "./armazem";
import { ErroDeCaixaDuplicada, ErroDeMaeSumida, ErroDeRecusa, type ServidorDeNotas } from "./tipos";

const RAIZ = "/api/v1/anotacoes";

/** 4xx que não muda tentando de novo (401 e 429 mudam: ficam como falha passageira). */
const recusa = (e: unknown): never => {
  if (
    e instanceof ApiError &&
    e.status >= 400 &&
    e.status < 500 &&
    ![401, 429].includes(e.status)
  ) {
    throw new ErroDeRecusa(e.message);
  }
  throw e;
};
const sumiu = (e: unknown) => e instanceof ApiError && e.status === 404;

export function criarServidorDaApi(orgId: string): ServidorDeNotas {
  return {
    async listar() {
      const r = await apiClient.get<{
        data: { pages: ResumoDaNota[]; pode_editar: boolean; org_id?: string };
      }>(RAIZ);
      // outra aba trocou de empresa: nada de misturar as anotações de uma no aparelho da outra
      if (r.data.org_id && r.data.org_id !== orgId) {
        throw new Error("Esta aba ficou em outra empresa. Recarregue a página.");
      }
      return { paginas: r.data.pages, podeEditar: r.data.pode_editar };
    },
    async lerPagina(id) {
      try {
        const r = await apiClient.get<{ data: { page: NotaAberta } }>(`${RAIZ}/${id}`);
        return { blocks: r.data.page.blocks, rev: r.data.page.updated_at };
      } catch (e) {
        if (sumiu(e)) return null;
        throw e;
      }
    },
    async inserir(p) {
      try {
        const r = await apiClient.post<{ data: { page: ResumoDaNota } }>(RAIZ, p);
        return { rev: r.data.page.updated_at };
      } catch (e) {
        if (e instanceof ApiError && e.code === "caixa_duplicada") throw new ErroDeCaixaDuplicada();
        if (sumiu(e) && p.parent_id) throw new ErroDeMaeSumida();
        return recusa(e);
      }
    },
    async atualizar(id, campos, baseRev) {
      try {
        const r = await apiClient.patch<{ data: { updated_at: string } }>(`${RAIZ}/${id}`, {
          ...campos,
          ...(baseRev ? { base: baseRev } : {}),
        });
        return { estado: "ok", rev: r.data.updated_at };
      } catch (e) {
        if (e instanceof ApiError && e.code === "conflito") return { estado: "conflito" };
        if (sumiu(e)) return { estado: "sumiu" };
        return recusa(e);
      }
    },
    async excluir(id) {
      try {
        await apiClient.delete(`${RAIZ}/${id}?definitivo=1`);
      } catch (e) {
        if (sumiu(e)) return;
        // ainda não estava na lixeira lá (foi apagada sem internet): manda para lá e apaga
        if (e instanceof ApiError && e.status === 422) {
          try {
            await apiClient.delete(`${RAIZ}/${id}`);
            await apiClient.delete(`${RAIZ}/${id}?definitivo=1`);
            return;
          } catch (outro) {
            if (sumiu(outro)) return;
            recusa(outro);
          }
        }
        recusa(e);
      }
    },
  };
}

export async function enviarPreferencia(p: PreferenciaPendente): Promise<void> {
  try {
    await apiClient.put(`${RAIZ}/${p.id}/estado`, p.corpo);
  } catch (e) {
    if (sumiu(e)) return;
    recusa(e);
  }
}
