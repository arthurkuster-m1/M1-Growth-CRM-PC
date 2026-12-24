"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import type { PromptsEditados } from "@/lib/guia/prompts";

export interface PromptsDaAgencia {
  /** `false` quando falta a migration 0739. */
  disponivel: boolean;
  podeEditar: boolean;
  editados: PromptsEditados;
}

const CHAVE = ["guia", "prompts"] as const;

/** Os prompts que a agência editou. `ativo` = ler agora. */
export const usePromptsDaAgencia = (ativo = true) =>
  useQuery({
    queryKey: CHAVE,
    queryFn: async () =>
      (await apiClient.get<{ data: PromptsDaAgencia }>("/api/v1/guia/prompts")).data,
    enabled: ativo,
    refetchOnWindowFocus: false,
  });

/** Salva o texto de um prompt; `null` volta ao padrão. */
export function useSalvarPrompt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (corpo: { id: string; texto: string | null }) =>
      apiClient.put("/api/v1/admin/guia/prompts", corpo),
    onSuccess: (_r, { id, texto }) => {
      qc.setQueryData<PromptsDaAgencia>(CHAVE, (antes) => {
        if (!antes) return antes;
        const { [id]: _antigo, ...editados } = antes.editados;
        return { ...antes, editados: texto === null ? editados : { ...editados, [id]: texto } };
      });
      return qc.invalidateQueries({ queryKey: CHAVE });
    },
  });
}
