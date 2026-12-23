"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  CHAVE_DA_TRILHA,
  useSalvarRespostas,
  type EntradaDeResposta,
  type RespostaDaTrilha,
} from "@/hooks/guia/useTrilhaDoGuia";
import { perguntaPorId } from "@/lib/guia/onboarding";
import { registrarDesfazer } from "@/lib/motor/desfazer";

/**
 * Salva UMA resposta das perguntas iniciais, com desfazer (Ctrl+Z) e "Tentar de novo" se falhar. É a
 * mesma gravação nas Perguntas iniciais e no Caminho.
 */
export function useSalvarRespostaDoGuia() {
  const salvarMut = useSalvarRespostas();
  const qc = useQueryClient();
  return function salvar(id: string, entrada: EntradaDeResposta, por?: "cliente" | "agencia") {
    const p = perguntaPorId(id);
    const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA)?.respostas[id];
    const comPor = entrada && por && p?.bloco === "antes" ? { ...entrada, por } : entrada;
    salvarMut.mutate(
      { [id]: comPor },
      {
        onSuccess: () => {
          registrarDesfazer({
            rotulo: p?.rotulo ?? "Resposta",
            desfazer: async () => {
              await salvarMut.mutateAsync({ [id]: antes ?? null });
              await qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA });
            },
          });
        },
        onError: () =>
          toast.error("Não foi possível salvar a resposta.", {
            action: { label: "Tentar de novo", onClick: () => salvar(id, entrada, por) },
          }),
      },
    );
  };
}
