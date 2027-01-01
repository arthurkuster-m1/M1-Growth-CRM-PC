"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type {
  ConfigDoCronograma,
  DadosDaMeta,
  ItemDoCronograma,
  MetaDoCronograma,
  TarefaDoCronograma,
} from "@/lib/marketing/cronograma";
import type { PreviaDoGuia } from "@/lib/marketing/cronograma-do-guia";

const BASE = "/api/v1/marketing/cronograma";
export const CHAVE_DA_PREVIA_DO_GUIA = ["cronograma-guia"] as const;

export interface DadosDoCronograma {
  config: ConfigDoCronograma;
  itens: ItemDoCronograma[];
  metas: MetaDoCronograma[];
  pode_editar: boolean;
  /** Metas do Guia que alguém tirou da tela. */
  metas_ocultas?: Array<{ id: string; titulo: string }>;
  /** As tarefas ligadas a alguma ação (de qualquer semana), para o andamento de cada ação. */
  ligadas?: TarefaLigada[];
}

export type TarefaLigada = Pick<TarefaDoCronograma, "id" | "title" | "status" | "due_date"> & {
  item_id: string;
};

export interface EventoDoHistorico {
  id: string;
  task_id: string;
  tipo: string;
  de_prazo: string | null;
  para_prazo: string | null;
  situacao: string | null;
  motivo: string | null;
  semana_inicio: string | null;
  created_at: string;
  crm_tasks: {
    title: string;
    cronograma_lado: string | null;
    prazo_original: string | null;
    adiamentos: number;
  } | null;
}

/** O cronograma geral (config, metas e ações) e a semana escolhida. Cada escrita espera o servidor. */
export function useCronograma(inicioDaSemana: string, ativarHistorico: boolean) {
  const qc = useQueryClient();
  const chaveGeral = ["cronograma"] as const;
  const chaveSemana = ["cronograma-semana", inicioDaSemana] as const;
  const chaveHistorico = ["cronograma-historico", inicioDaSemana] as const;

  const geral = useQuery({
    queryKey: chaveGeral,
    queryFn: async () => (await apiClient.get<{ data: DadosDoCronograma }>(BASE)).data,
    staleTime: 15_000,
  });
  const semana = useQuery({
    queryKey: chaveSemana,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { inicio: string; tarefas: TarefaDoCronograma[] } }>(
          `${BASE}/semana?inicio=${inicioDaSemana}`,
        )
      ).data.tarefas,
    staleTime: 10_000,
  });
  const historico = useQuery({
    queryKey: chaveHistorico,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { eventos: EventoDoHistorico[] } }>(
          `${BASE}/historico?inicio=${inicioDaSemana}`,
        )
      ).data.eventos,
    enabled: ativarHistorico,
    staleTime: 10_000,
  });

  // As linhas são as tarefas: mexer numa muda também a aba Tarefas e a prévia do Guia.
  const recarregarGeral = async () => {
    void qc.invalidateQueries({ queryKey: ["crm_tasks"] });
    void qc.invalidateQueries({ queryKey: CHAVE_DA_PREVIA_DO_GUIA });
    await qc.invalidateQueries({ queryKey: chaveGeral });
  };
  const recarregarSemana = async () => {
    await qc.invalidateQueries({ queryKey: ["cronograma-semana"] });
    await qc.invalidateQueries({ queryKey: ["cronograma-historico"] });
  };

  const executar = <T>(fn: () => Promise<T>, depois: () => Promise<unknown> | unknown) =>
    fn().then(
      async (r) => {
        await depois();
        return r;
      },
      (e) => {
        showApiError(e);
        return null;
      },
    );

  return {
    dados: geral.data,
    carregando: geral.isLoading,
    falhou: geral.isError,
    tarefas: semana.data ?? [],
    carregandoSemana: semana.isLoading,
    historico: historico.data ?? [],
    salvarConfig: (c: ConfigDoCronograma) =>
      executar(() => apiClient.put(BASE, c), recarregarGeral),
    criarItem: (i: Omit<ItemDoCronograma, "id" | "ordem">) =>
      executar(() => apiClient.post(`${BASE}/itens`, i), recarregarGeral),
    editarItem: (id: string, i: Partial<Omit<ItemDoCronograma, "id">>) =>
      executar(() => apiClient.patch(`${BASE}/itens/${id}`, i), recarregarGeral),
    apagarItem: (id: string, comTarefa = false) =>
      executar(
        () => apiClient.delete(`${BASE}/itens/${id}${comTarefa ? "?com_tarefa=1" : ""}`),
        recarregarGeral,
      ),
    /** Cria em Tarefas a tarefa desta linha e devolve o id dela. */
    criarTarefaDoItem: (id: string) =>
      executar(
        async () =>
          (await apiClient.post<{ data: { task_id: string } }>(`${BASE}/itens/${id}/tarefa`, {}))
            .data.task_id,
        recarregarGeral,
      ),
    /** Tudo o que mostra tarefas, depois que a ficha fecha. */
    recarregarTudo: async () => {
      await Promise.all([recarregarGeral(), recarregarSemana()]);
    },
    criarMeta: (m: DadosDaMeta) =>
      executar(() => apiClient.post(`${BASE}/metas`, m), recarregarGeral),
    editarMeta: (
      id: string,
      m: Partial<DadosDaMeta> & { alvo_manual?: boolean; oculta?: boolean },
    ) => executar(() => apiClient.patch(`${BASE}/metas/${id}`, m), recarregarGeral),
    apagarMeta: (id: string) =>
      executar(() => apiClient.delete(`${BASE}/metas/${id}`), recarregarGeral),
    adicionarTarefa: (t: {
      id?: string;
      title?: string;
      due_date?: string | null;
      start_date?: string | null;
      lado: "agencia" | "cliente";
      item_id?: string | null;
    }) =>
      executar(
        () => apiClient.post(`${BASE}/tarefas`, t),
        async () => {
          await recarregarSemana();
          await recarregarGeral();
        },
      ),
    editarTarefa: (
      id: string,
      t: {
        lado?: "agencia" | "cliente" | null;
        due_date?: string | null;
        status?: string;
        motivo?: string;
        title?: string;
        item_id?: string | null;
      },
    ) =>
      executar(
        async () => apiClient.patch(`${BASE}/tarefas/${id}`, t),
        async () => {
          await recarregarSemana();
          await recarregarGeral();
        },
      ),
    fecharSemana: (
      decisoes: Array<{
        task_id: string;
        acao: "concluir" | "adiar" | "manter" | "cancelar";
        novo_prazo?: string | null;
        motivo?: string;
      }>,
    ) =>
      executar(
        () => apiClient.post(`${BASE}/fechar-semana`, { inicio: inicioDaSemana, decisoes }),
        recarregarSemana,
      ),
    disponiveis: async (q: string) =>
      (
        await apiClient.get<{
          data: {
            tarefas: Array<{
              id: string;
              title: string;
              due_date: string | null;
              start_date?: string | null;
            }>;
          };
        }>(`${BASE}/disponiveis?q=${encodeURIComponent(q)}`)
      ).data.tarefas,
  };
}

/** O que falta para o cronograma ficar igual ao plano do Guia, e o botão que atualiza. */
export function useGuiaNoCronograma(ativo: boolean) {
  const qc = useQueryClient();
  const previa = useQuery({
    queryKey: CHAVE_DA_PREVIA_DO_GUIA,
    queryFn: async () => (await apiClient.get<{ data: PreviaDoGuia }>(`${BASE}/guia`)).data,
    enabled: ativo,
    retry: false,
    staleTime: 30_000,
  });
  const atualizar = useMutation({
    mutationFn: async (grupos: string[]) => apiClient.post(`${BASE}/guia`, { grupos }),
    onError: showApiError,
    onSettled: () =>
      Promise.all(
        [
          ["cronograma"],
          ["cronograma-semana"],
          CHAVE_DA_PREVIA_DO_GUIA,
          ["crm_tasks"],
          ["guia"],
        ].map((queryKey) => qc.invalidateQueries({ queryKey })),
      ),
  });
  return { previa, atualizar };
}

/** Baixar o painel como imagem (o "print" para mandar ao cliente), no tema que está na tela (o do app/sistema). */
export function useBaixarImagem() {
  return useMutation({
    mutationFn: async ({ elemento, nome }: { elemento: HTMLElement; nome: string }) => {
      const { toBlob } = await import("html-to-image");
      const painel = elemento.firstElementChild as HTMLElement | null;
      const fundo = painel ? getComputedStyle(painel).backgroundColor : undefined;
      const blob = await toBlob(elemento, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: fundo,
        // Os controles de navegação não vão para a imagem.
        filter: (no) => !(no instanceof HTMLElement && no.hasAttribute("data-sem-imagem")),
      });
      if (!blob) throw new Error("sem imagem");
      const arquivo = new File([blob], nome, { type: "image/png" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], title: nome });
          return;
        } catch {
          /* cancelou o compartilhamento: cai no download */
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: showApiError,
  });
}

/** As tarefas adiadas num período qualquer (só a agência vê): cada adiamento com o motivo. */
export function useTarefasAdiadas(de: string, ate: string, ativo: boolean) {
  return useQuery({
    queryKey: ["cronograma-adiadas", de, ate],
    enabled: ativo,
    staleTime: 10_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { eventos: EventoDoHistorico[] } }>(
          `${BASE}/historico?adiadas=1&de=${de}&ate=${ate}`,
        )
      ).data.eventos,
  });
}
