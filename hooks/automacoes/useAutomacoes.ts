"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import type { AlvoDoGatilho, LeadsDoGatilho } from "@/lib/automation/leads-do-gatilho";
import type {
  DetalheDaExecucao,
  DetalheDaRodada,
  ExecucaoDeAutomacao,
  LinhaDeAutomacao,
  RodadaDeAutomacao,
} from "@/lib/automation/leitura-das-automacoes";
import type { ItemTestado } from "@/lib/automation/testar-passo";
import type { SaidaDoPasso } from "@/lib/automation/variaveis";
import type { FlowGraph } from "@/lib/followup/graph-schema";

const LISTA = ["automacoes", "lista"] as const;

export function useAutomacoes() {
  return useQuery({
    queryKey: LISTA,
    queryFn: async () =>
      (await apiClient.get<{ data: LinhaDeAutomacao[] }>("/api/v1/automacoes")).data,
    staleTime: 10_000,
  });
}

export function useExecucoes(automacaoId?: string) {
  return useQuery({
    queryKey: ["automacoes", "execucoes", automacaoId ?? "todas"],
    queryFn: async () =>
      (
        await apiClient.get<{
          data: { execucoes: ExecucaoDeAutomacao[]; rodadas: RodadaDeAutomacao[] };
        }>(`/api/v1/automacoes/execucoes${automacaoId ? `?automacao=${automacaoId}` : ""}`)
      ).data,
    refetchInterval: 15_000,
  });
}

/** Uma execução por dentro: o diagrama que rodou e os dados de cada passo. */
export function useDetalheDaExecucao(id: string | null) {
  return useQuery({
    queryKey: ["automacoes", "execucao", id],
    enabled: id !== null,
    queryFn: async () =>
      (await apiClient.get<{ data: DetalheDaExecucao }>(`/api/v1/automacoes/execucoes/${id}`)).data,
    refetchInterval: (q) =>
      q.state.data?.situacao === "andando" || q.state.data?.situacao === "esperando"
        ? 10_000
        : false,
  });
}

export function useDetalheDaRodada(id: string | null) {
  return useQuery({
    queryKey: ["automacoes", "rodada", id],
    enabled: id !== null,
    queryFn: async () =>
      (
        await apiClient.get<{ data: DetalheDaRodada }>(
          `/api/v1/automacoes/execucoes/${id}?tipo=rodada`,
        )
      ).data,
  });
}

/** Quem o gatilho pegaria agora. Sem `gatilho`, o que está salvo. */
export const buscarLeadsDoGatilho = async (
  automacaoId: string,
  gatilho?: Record<string, unknown>,
): Promise<LeadsDoGatilho> =>
  (
    await apiClient.post<{ data: LeadsDoGatilho }>(`/api/v1/automacoes/${automacaoId}/testar`, {
      acao: "gatilho",
      ...(gatilho ? { gatilho } : {}),
    })
  ).data;

export const buscarLeadPorNome = async (
  automacaoId: string,
  busca: string,
): Promise<LeadsDoGatilho> =>
  (
    await apiClient.post<{ data: LeadsDoGatilho }>(`/api/v1/automacoes/${automacaoId}/testar`, {
      acao: "buscar",
      busca,
    })
  ).data;

export const executarPasso = async (
  automacaoId: string,
  no: unknown,
  itens: ReadonlyArray<IdsDoLead & { passos: Record<string, SaidaDoPasso> }>,
): Promise<ItemTestado[]> =>
  (
    await apiClient.post<{ data: { itens: ItemTestado[] } }>(
      `/api/v1/automacoes/${automacaoId}/testar`,
      {
        acao: "passo",
        no,
        itens: itens.map(({ contact_id, lead_id, appointment_id, passos }) => ({
          contact_id,
          lead_id,
          appointment_id,
          passos,
        })),
      },
    )
  ).data.itens;

export type IdsDoLead = Pick<AlvoDoGatilho, "contact_id" | "lead_id" | "appointment_id">;

export function useExecutarAutomacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, alvos }: { id: string; alvos: readonly IdsDoLead[] }) =>
      (
        await apiClient.post<{
          data: { iniciados: number; nao_comecaram: Record<string, number> };
        }>(`/api/v1/automacoes/${id}/executar`, {
          alvos: alvos.map(({ contact_id, lead_id, appointment_id }) => ({
            contact_id,
            lead_id,
            appointment_id,
          })),
        })
      ).data,
    onSettled: () => qc.invalidateQueries({ queryKey: ["automacoes"] }),
  });
}

/** Um nome que ainda não existe: «Boas-vindas», «Boas-vindas 2», … (o banco não aceita dois iguais). */
export function nomeLivre(desejado: string, usados: readonly string[]): string {
  const base = desejado.slice(0, 74);
  const existe = new Set(usados.map((n) => n.trim().toLowerCase()));
  if (!existe.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) if (!existe.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
}

export function useCriarAutomacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (nova: {
      name: string;
      trigger_config: Record<string, unknown>;
      draft_graph?: FlowGraph;
    }) =>
      (
        await apiClient.post<{ data: { id: string } }>("/api/v1/ai/followup-flows", {
          ...nova,
          surface: "crm_automation",
        })
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["automacoes"] }),
    onError: showApiError,
  });
}

/** Liga ou desliga pela lista. A que ainda está no formato antigo usa a chave dela, sem converter. */
export function useLigarAutomacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ linha, ligar }: { linha: LinhaDeAutomacao; ligar: boolean }) => {
      if (linha.origem === "regra") {
        await apiClient.patch(`/api/v1/automation-rules/${linha.id}`, { is_active: ligar });
      } else {
        await apiClient.post(
          `/api/v1/ai/followup-flows/${linha.id}/${ligar ? "publish" : "disable"}`,
          {},
        );
      }
    },
    onMutate: async ({ linha, ligar }) => {
      await qc.cancelQueries({ queryKey: LISTA });
      const antes = qc.getQueryData<LinhaDeAutomacao[]>(LISTA);
      qc.setQueryData<LinhaDeAutomacao[]>(LISTA, (l) =>
        l?.map((x) => (x.id === linha.id ? { ...x, estado: ligar ? "ligada" : "desligada" } : x)),
      );
      return { antes };
    },
    onError: (e, { linha, ligar }, ctx) => {
      qc.setQueryData(LISTA, ctx?.antes);
      const erros =
        e instanceof ApiError && e.code === "validation_failed"
          ? (e.details?.errors as Array<{ message: string }> | undefined)
          : undefined;
      if (ligar && linha.origem === "fluxo" && e instanceof ApiError && e.status === 422) {
        toast.error(`“${linha.nome}” ainda não está pronta para ligar.`, {
          description: erros?.[0]?.message ?? "Abra a automação para ver o que falta.",
        });
        return;
      }
      showApiError(e);
    },
    onSuccess: (_d, { linha, ligar }) =>
      toast.success(ligar ? `“${linha.nome}” está ligada.` : `“${linha.nome}” foi desligada.`),
    onSettled: () => qc.invalidateQueries({ queryKey: ["automacoes"] }),
  });
}

/** A automação do formato antigo vira diagrama ao ser aberta. Devolve o id do diagrama. */
export function useConverterRegra() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ruleId: string): Promise<string> => {
      const r = await apiClient.post<{
        data: { relatorio: Array<{ fluxo_id?: string; motivo?: string; resultado: string }> };
      }>("/api/v1/automation-rules/migrar", { acao: "migrar", rule_id: ruleId });
      const linha = r.data.relatorio[0];
      if (!linha?.fluxo_id || linha.resultado === "desfeita_publicacao_falhou") {
        throw new Error(linha?.motivo ?? "não converteu");
      }
      return linha.fluxo_id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["automacoes"] }),
    onError: (e) =>
      toast.error("Esta automação antiga não pôde virar diagrama.", {
        description: `Ela continua funcionando como estava. Motivo: ${e.message}`,
      }),
  });
}

export function useDuplicarAutomacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (
        await apiClient.post<{ data: { id: string } }>(
          `/api/v1/ai/followup-flows/${id}/duplicate`,
          {},
        )
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["automacoes"] });
      toast.success("Cópia criada, desligada.");
    },
    onError: showApiError,
  });
}

export function useExcluirAutomacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, origem }: Pick<LinhaDeAutomacao, "id" | "origem">) =>
      apiClient.delete(
        origem === "regra" ? `/api/v1/automation-rules/${id}` : `/api/v1/ai/followup-flows/${id}`,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["automacoes"] });
      toast.success("Automação excluída.");
    },
    onError: showApiError,
  });
}
