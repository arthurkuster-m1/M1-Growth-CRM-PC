"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAnotacoesLocais } from "@/hooks/anotacoes/useAnotacoesLocais";
import type { MudancaDePagina } from "@/lib/anotacoes/local/armazem";
import { idsDaSubarvore, type ResumoDaNota } from "@/lib/anotacoes/paginas";

/** O que dá para mudar numa página sem mexer no conteúdo. */
export type MudancaNaArvore = Omit<MudancaDePagina, "deleted_at">;

interface Lista {
  notas: ResumoDaNota[];
  podeEditar: boolean;
  carregando: boolean;
  falhou: boolean;
}

/**
 * A ÁRVORE de anotações: a lista leve de páginas (sem conteúdo) e as ações sobre ela. Como no app
 * Família Kuster, tudo acontece no aparelho, na hora, e o sincronizador leva ao servidor em segundo
 * plano — por isso funciona sem internet.
 */
export function useArvoreDeNotas() {
  const base = useAnotacoesLocais();
  const [lista, setLista] = useState<Lista>({
    notas: [],
    podeEditar: false,
    carregando: true,
    falhou: false,
  });

  useEffect(() => {
    if (!base) return;
    const { armazem, sync } = base;
    let vivo = true;
    let tentou = false;
    const ler = () => {
      if (!vivo) return;
      setLista({
        notas: armazem.listar(),
        podeEditar: armazem.podeEditar,
        carregando: !armazem.baixado && !tentou,
        falhou: !armazem.baixado && tentou,
      });
    };
    const solta = armazem.assinar((e) => {
      if (e.tipo === "resumos") ler();
      else if (e.tipo === "conflito") toast.warning(e.mensagem);
    });
    const desativar = sync.ativar();
    ler();
    void sync.sincronizar().then(() => {
      tentou = true;
      ler();
    });
    return () => {
      vivo = false;
      solta();
      desativar();
    };
  }, [base]);

  /** Aplica no aparelho; devolve falso (e avisa) se a regra recusar. */
  const fazer = useCallback(
    async (acao: (a: NonNullable<typeof base>["armazem"]) => void): Promise<boolean> => {
      if (!base) return false;
      try {
        acao(base.armazem);
        return true;
      } catch (e) {
        toast.error((e as Error).message);
        return false;
      }
    },
    [base],
  );

  const mudar = useCallback(
    (id: string, mudanca: MudancaNaArvore, opcoes: { cascade?: boolean } = {}) =>
      fazer((armazem) => {
        if (opcoes.cascade && mudanca.visible_to_client !== undefined) {
          for (const x of idsDaSubarvore(armazem.listar(), id)) {
            if (!armazem.obter(x)?.deleted_at) {
              armazem.mudar(x, { visible_to_client: mudanca.visible_to_client });
            }
          }
        }
        armazem.mudar(id, mudanca);
      }),
    [fazer],
  );

  const criar = useCallback(
    async (parentId: string | null, title = ""): Promise<ResumoDaNota | null> => {
      let nova: ResumoDaNota | null = null;
      await fazer((armazem) => {
        nova = armazem.criar({ parentId, title });
      });
      return nova;
    },
    [fazer],
  );

  /** Manda para a lixeira (a página e tudo que está dentro dela). */
  const apagar = useCallback((id: string) => fazer((a) => a.mandarParaLixeira(id)), [fazer]);
  const restaurar = useCallback((id: string) => fazer((a) => a.restaurar(id)), [fazer]);
  const apagarDeVez = useCallback((id: string) => fazer((a) => a.apagarDeVez(id)), [fazer]);

  return { ...lista, mudar, criar, apagar, restaurar, apagarDeVez };
}
