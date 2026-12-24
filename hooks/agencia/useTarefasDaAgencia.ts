"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { PrioridadeDaTarefa, SituacaoDaTarefa, Tarefa } from "@/lib/tarefas/tipos";

const BASE = "/api/v1/agencia/tarefas";
const CHAVE = ["agencia", "tarefas"] as const;

interface Resposta {
  tarefas: Tarefa[];
  opcoes: OpcaoDeStatus[];
  truncado: boolean;
}

export interface MudancaDaTarefa {
  title?: string;
  due_date?: string | null;
  priority?: PrioridadeDaTarefa;
  status?: SituacaoDaTarefa;
  status_option_id?: string | null;
  assigned_to?: string | null;
}

export interface NovaTarefaDaAgencia extends MudancaDaTarefa {
  cliente_id: string;
  title: string;
  description?: string | null;
}

/**
 * As tarefas de todos os clientes, num cache só. A edição é otimista (a linha muda na hora e volta se o servidor
 * recusar) e entra no Ctrl+Z, como na tela de Tarefas de cada cliente.
 */
export function useTarefasDaAgencia() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: Resposta }>(BASE)).data,
    staleTime: 15_000,
    refetchInterval: 90_000,
    refetchOnWindowFocus: true,
  });
  const invalidar = () => qc.invalidateQueries({ queryKey: CHAVE });
  const mexer = (f: (l: Tarefa[]) => Tarefa[]) =>
    qc.setQueryData<Resposta>(CHAVE, (r) => (r ? { ...r, tarefas: f(r.tarefas) } : r));
  const guardar = async () => {
    await qc.cancelQueries({ queryKey: CHAVE });
    return { antes: qc.getQueryData<Resposta>(CHAVE) };
  };
  const voltar = (e: unknown, _v: unknown, ctx: { antes?: Resposta } | undefined) => {
    if (ctx?.antes) qc.setQueryData(CHAVE, ctx.antes);
    showApiError(e);
  };

  const editar = useMutation({
    mutationFn: ({ tarefa, mudancas }: { tarefa: Tarefa; mudancas: MudancaDaTarefa }) =>
      apiClient.patch<unknown>(`${BASE}/${tarefa.id}`, {
        cliente_id: tarefa.organization_id,
        mudancas,
      }),
    onMutate: async ({ tarefa, mudancas }) => {
      const ctx = await guardar();
      const agora = new Date().toISOString();
      mexer((l) =>
        l.map((x) => (x.id === tarefa.id ? { ...x, ...mudancas, updated_at: agora } : x)),
      );
      return ctx;
    },
    onError: voltar,
    onSuccess: (_r, { tarefa, mudancas }) =>
      registrarDesfazer({
        rotulo: tarefa.title,
        desfazer: (): Promise<unknown> =>
          editar.mutateAsync({
            tarefa,
            mudancas: valoresAntes(tarefa, mudancas as Record<string, unknown>),
          }),
      }),
    onSettled: invalidar,
  });

  const criar = useMutation({
    mutationFn: async (nova: NovaTarefaDaAgencia) =>
      (await apiClient.post<{ data: { tarefa: Tarefa } }>(BASE, nova)).data.tarefa,
    onSuccess: (tarefa) => {
      mexer((l) => [...l, tarefa]);
      registrarDesfazer({ rotulo: tarefa.title, desfazer: () => apagar.mutateAsync(tarefa) });
    },
    onError: showApiError,
    onSettled: invalidar,
  });

  const apagar = useMutation({
    mutationFn: (t: Tarefa) => apiClient.delete(`${BASE}/${t.id}?cliente=${t.organization_id}`),
    onMutate: async (t) => {
      const ctx = await guardar();
      mexer((l) => l.filter((x) => x.id !== t.id));
      return ctx;
    },
    onError: voltar,
    onSettled: invalidar,
  });

  const opcoesPorCliente = useMemo(() => {
    const m = new Map<string, OpcaoDeStatus[]>();
    for (const o of q.data?.opcoes ?? []) {
      m.set(o.organization_id, [...(m.get(o.organization_id) ?? []), o]);
    }
    return m;
  }, [q.data?.opcoes]);

  return {
    tarefas: q.data?.tarefas ?? VAZIO,
    opcoes: q.data?.opcoes ?? SEM_OPCOES,
    opcoesDe: (cliente: string) => opcoesPorCliente.get(cliente) ?? SEM_OPCOES,
    truncado: q.data?.truncado ?? false,
    carregando: q.isLoading,
    falhou: q.isError && !q.data,
    recarregar: invalidar,
    editar: (tarefa: Tarefa, mudancas: MudancaDaTarefa) => editar.mutate({ tarefa, mudancas }),
    criar: criar.mutateAsync,
    criando: criar.isPending,
    apagar: (t: Tarefa) => apagar.mutate(t),
  };
}

const VAZIO: Tarefa[] = [];
const SEM_OPCOES: OpcaoDeStatus[] = [];

export type TarefasDaAgencia = ReturnType<typeof useTarefasDaAgencia>;

export type EquipePorCliente = Record<string, Array<{ id: string; nome: string }>>;

export function useEquipeDaAgencia() {
  return useQuery({
    queryKey: ["agencia", "equipe"],
    queryFn: async () =>
      (await apiClient.get<{ data: { equipe: EquipePorCliente } }>("/api/v1/agencia/equipe")).data
        .equipe,
    staleTime: 5 * 60_000,
  });
}
