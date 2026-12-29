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
import type { PlanoEditado } from "@/lib/guia/plano-editado";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";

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

/** Leva os números da conta da meta para o plano, todos de uma vez, com um desfazer só. `null` limpa. */
export function useSalvarHipotesesDoGuia() {
  const salvarMut = useSalvarRespostas();
  const qc = useQueryClient();
  return function supor(valores: Record<string, number | string | null>, aoSalvar?: () => void) {
    const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA)?.respostas ?? {};
    const anteriores = Object.fromEntries(
      Object.keys(valores).map((id) => [id, antes[id] ?? null]),
    );
    salvarMut.mutate(
      Object.fromEntries(
        Object.entries(valores).map(([id, valor]) => [id, valor === null ? null : { valor }]),
      ),
      {
        onSuccess: () => {
          aoSalvar?.();
          registrarDesfazer({
            rotulo: "Meta oficial",
            desfazer: () => salvarMut.mutateAsync(anteriores),
          });
          toast.success("Meta oficial salva. O plano já usa estes números.", {
            action: { label: "Desfazer", onClick: () => void desfazerUltimo() },
          });
        },
        onError: () =>
          toast.error("Não foi possível salvar a meta oficial.", {
            action: { label: "Tentar de novo", onClick: () => supor(valores, aoSalvar) },
          }),
      },
    );
  };
}

/** Guarda o que a pessoa mudou no plano (foco, etapas e tarefas), com desfazer. `null` volta ao sugerido. */
export function useSalvarPlanoDoGuia() {
  const salvarMut = useSalvarRespostas();
  const qc = useQueryClient();
  return function salvarPlano(plano: PlanoEditado | null) {
    const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA)?.respostas ?? {};
    // A escolha antiga do foco da semana (K30) passa a morar no plano.
    const anteriores = { K38: antes.K38 ?? null, K30: antes.K30 ?? null };
    salvarMut.mutate(
      { K38: plano ? { valor: plano } : null, K30: null },
      {
        onSuccess: () => {
          registrarDesfazer({
            rotulo: "Plano do Guia",
            desfazer: () => salvarMut.mutateAsync(anteriores),
          });
          toast.success("Plano atualizado.", {
            action: { label: "Desfazer", onClick: () => void desfazerUltimo() },
          });
        },
        onError: () =>
          toast.error("Não foi possível salvar o plano.", {
            action: { label: "Tentar de novo", onClick: () => salvarPlano(plano) },
          }),
      },
    );
  };
}
