"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useAnotacoesLocais } from "@/hooks/anotacoes/useAnotacoesLocais";
import type { PreferenciaPendente } from "@/lib/anotacoes/local/armazem";
import { apiClient } from "@/lib/api/client";

const CHAVE = ["anotacoes", "estado"] as const;

interface Estado {
  /** A página fixada no cartão "Notas" do Início (a escolhida por último). */
  inicio: string | null;
  favoritas: string[];
  recentes: string[];
}
const VAZIO: Estado = { inicio: null, favoritas: [], recentes: [] };

/**
 * O que é só DESTA pessoa: favoritas, abertas há pouco e a fixada no Início. Funciona sem internet:
 * a lista fica no aparelho e as mudanças entram numa fila que sobe sozinha.
 */
export function useEstadoDasNotas() {
  const queryClient = useQueryClient();
  const base = useAnotacoesLocais();
  const consulta = useQuery({
    queryKey: CHAVE,
    enabled: base !== null,
    networkMode: "always",
    queryFn: async (): Promise<Estado> => {
      const armazem = base!.armazem;
      const guardado = armazem.lerMeta<Estado>("estado");
      // com mudança na fila, a lista do aparelho é a mais nova
      const fila = armazem.lerMeta<PreferenciaPendente[]>("preferencias") ?? [];
      if (guardado && fila.length > 0) return guardado;
      try {
        const r = await apiClient.get<{ data: Estado }>("/api/v1/anotacoes/estado");
        armazem.gravarMeta("estado", r.data);
        return r.data;
      } catch {
        return guardado ?? VAZIO;
      }
    },
    staleTime: 30_000,
  });

  /** Muda na hora, guarda no aparelho e põe na fila de envio. */
  const mudar = useCallback(
    async (fn: (e: Estado) => Estado, pendencia: PreferenciaPendente) => {
      const armazem = base?.armazem;
      const antes = queryClient.getQueryData<Estado>(CHAVE) ?? armazem?.lerMeta<Estado>("estado");
      const novo = fn(antes ?? VAZIO);
      queryClient.setQueryData<Estado>(CHAVE, novo);
      if (!armazem) return;
      armazem.gravarMeta("estado", novo);
      armazem.gravarMeta("preferencias", [
        ...(armazem.lerMeta<PreferenciaPendente[]>("preferencias") ?? []),
        pendencia,
      ]);
      await base.sync.sincronizar();
    },
    [base, queryClient],
  );

  const favoritar = useCallback(
    (id: string, favorita: boolean) =>
      mudar(
        (e) => ({
          ...e,
          favoritas: favorita
            ? [...e.favoritas.filter((x) => x !== id), id]
            : e.favoritas.filter((x) => x !== id),
        }),
        { id, corpo: { favorite: favorita } },
      ),
    [mudar],
  );

  /** Anota que a página foi aberta agora (a lista de recentes sobe na hora). */
  const registrarAbertura = useCallback(
    (id: string) => {
      void mudar(
        (e) => ({ ...e, recentes: [id, ...e.recentes.filter((x) => x !== id)].slice(0, 8) }),
        {
          id,
          corpo: { opened: true },
        },
      );
    },
    [mudar],
  );

  /** Fixa a página no Início: a escolhida por último é a que fica. */
  const fixarNoInicio = useCallback(
    (id: string) => mudar((e) => ({ ...e, inicio: id }), { id, corpo: { home: true } }),
    [mudar],
  );

  return {
    carregado: consulta.data !== undefined,
    inicio: consulta.data?.inicio ?? null,
    fixarNoInicio,
    favoritas: consulta.data?.favoritas ?? [],
    recentes: consulta.data?.recentes ?? [],
    favoritar,
    registrarAbertura,
  };
}
