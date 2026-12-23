"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import {
  CHAVE_DA_TRILHA,
  type RespostaDaTrilha,
  type TarefaLigada,
} from "@/hooks/guia/useTrilhaDoGuia";
import { apiClient } from "@/lib/api/client";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";

/** O id da tarefa que a tela já mostra enquanto o servidor ainda a está criando. */
export const CRIANDO = "criando";

type Criadas = { criadas: Array<{ acaoId: string; taskId: string }> };

/**
 * EDITAR A TAREFA DE UMA AÇÃO DO GUIA na própria linha. A tarefa é a de Tarefas (`crm_tasks`), a mesma:
 * não há cópia para sincronizar. Se a ação ainda não tem tarefa, a primeira edição a cria já com o valor
 * escolhido; a segunda, feita antes de o servidor responder, espera a tarefa nascer. A tela muda na hora
 * e volta se o servidor recusar.
 */
export function useEditarTarefaDoGuia(
  /** Cria a tarefa da ação (cada aba tem a sua rota). */
  criar: (acaoId: string, ajuste: AjusteDaTarefa) => Promise<Criadas>,
) {
  const qc = useQueryClient();
  const nascendo = useRef(new Map<string, Promise<string>>());
  const abertas = useRef(0);

  const ligada = (acaoId: string) =>
    qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA)?.tarefas[acaoId];

  const pintar = (acaoId: string, mudar: (t: TarefaLigada) => TarefaLigada | null) =>
    qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, (atual) => {
      if (!atual) return atual;
      const antes = atual.tarefas[acaoId]?.tarefa ?? null;
      const nova = mudar(antes ?? VAZIA);
      return {
        ...atual,
        tarefas: {
          ...atual.tarefas,
          [acaoId]: {
            taskId: nova?.id ?? null,
            status: nova?.status ?? null,
            prazo: atual.tarefas[acaoId]?.prazo ?? null,
            tarefa: nova,
          },
        },
      };
    });

  /** Só a última gravação relê: reler no meio mostraria por um instante o valor antigo. */
  async function gravando<T>(acao: () => Promise<T>): Promise<T> {
    abertas.current++;
    try {
      return await acao();
    } finally {
      if (--abertas.current === 0) {
        void qc.invalidateQueries({ queryKey: ["crm_tasks"] });
        void qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA });
      }
    }
  }

  const enviarEdicao = (taskId: string, enviar: AjusteDaTarefa) =>
    apiClient.patch(`/api/v1/tasks/${taskId}`, enviar);

  async function nascer(acaoId: string, ajuste: AjusteDaTarefa): Promise<string> {
    const { criadas } = await criar(acaoId, ajuste);
    const criada = criadas.find((c) => c.acaoId === acaoId)?.taskId;
    if (criada) {
      registrarDesfazer({
        rotulo: "Tarefa criada",
        desfazer: () => gravando(() => apiClient.delete(`/api/v1/tasks/${criada}`)),
      });
      return criada;
    }
    // Alguém criou a mesma tarefa antes (outra aba, outra pessoa): a edição vai para ela.
    await qc.refetchQueries({ queryKey: CHAVE_DA_TRILHA });
    const existente = ligada(acaoId)?.taskId;
    if (!existente || existente === CRIANDO) throw new Error("Não foi possível criar a tarefa.");
    await enviarEdicao(existente, ajuste);
    return existente;
  }

  /** `local` é o que a tela já mostra enquanto o servidor não responde (o grupo do status, por exemplo). */
  return async function editar(
    acaoId: string,
    enviar: AjusteDaTarefa,
    local: Partial<TarefaLigada> = {},
  ): Promise<void> {
    await gravando(async () => {
      const antes = ligada(acaoId)?.tarefa ?? null;
      const aEspera = nascendo.current.get(acaoId);
      const existe = antes !== null && antes.id !== CRIANDO;
      pintar(acaoId, (t) => ({ ...t, ...enviar, ...local }) as TarefaLigada);
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      try {
        if (existe) {
          await enviarEdicao(antes.id, enviar);
          const voltar = valoresAntes(antes, enviar) as AjusteDaTarefa;
          const voltarLocal = valoresAntes(antes, local) as Partial<TarefaLigada>;
          registrarDesfazer({
            rotulo: antes.title,
            desfazer: () => editar(acaoId, voltar, voltarLocal),
          });
        } else if (aEspera) {
          await enviarEdicao(await aEspera, enviar);
        } else {
          const nasce = nascer(acaoId, enviar);
          nascendo.current.set(acaoId, nasce);
          try {
            const id = await nasce;
            pintar(acaoId, (t) => ({ ...t, id }));
          } finally {
            nascendo.current.delete(acaoId);
          }
        }
      } catch (e) {
        pintar(acaoId, () => antes);
        showApiError(e);
      }
    });
  };
}

const VAZIA: TarefaLigada = {
  id: CRIANDO,
  organization_id: "",
  title: "",
  due_date: null,
  start_date: null,
  priority: "medium",
  status: "pending",
  status_option_id: null,
  lead_id: null,
  contact_id: null,
  assigned_to: null,
  created_by: null,
  created_at: "",
  updated_at: "",
  custom_fields: {},
};
