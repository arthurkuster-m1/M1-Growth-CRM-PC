"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import { aplicarCatalogo, restaurarCatalogoBase, type AcaoDaTrilha } from "@/lib/guia/trilha";
import {
  alvoDoPeriodo,
  faltandoParaLiberar,
  type AlvoDoPeriodo,
  type NaoTem,
  type RespostasDaFase0,
} from "@/lib/guia/onboarding";

export const CHAVE_DA_TRILHA = ["guia", "trilha"] as const;

export interface RespostaDaTrilha {
  /** O catálogo editado pela agência (`null` = o de código, sem edições). */
  catalogo?: AcaoDaTrilha[] | null;
  /** `false` quando falta a migration 0708 (o resto do Guia segue funcionando). */
  disponivel: boolean;
  respostas: RespostasDaFase0;
  liberadoEm: string | null;
  exigida: boolean;
  /** Ids de ação ou de configuração marcados à mão. */
  feitas: string[];
  /** Ids das perguntas obrigatórias que ainda faltam. */
  faltando: string[];
  alvo: AlvoDoPeriodo;
  /** `false` quando falta a migration 0709 (a trilha funciona, só não gera tarefa). */
  tarefasDisponivel: boolean;
  /** As tarefas já geradas, por id de ação. */
  tarefas: Record<string, TarefaDaAcao>;
  /** O dia em que cada fase começou, por número da fase. */
  inicios: Record<number, string>;
  /** `false` quando falta a migration 0710 (a trilha segue com o motor padrão). */
  motoresDisponivel: boolean;
  /** Os motores que a agência ligou. */
  motores: MotorLigadoDto[];
}

export interface MotorLigadoDto {
  motorId: string;
  responsavelId: string | null;
  meta: string;
  verbaTesteCents: number | null;
  janelaDias: number;
}

export interface TarefaDaAcao {
  taskId: string | null;
  /** `pending`, `in_progress`, `done` ou `cancelled`; nula se a tarefa foi apagada. */
  status: string | null;
  /** YYYY-MM-DD */
  prazo: string | null;
}

export type EntradaDeResposta = {
  valor?: unknown;
  naoSei?: boolean;
  naoTem?: NaoTem;
  por?: string;
} | null;

/** A Fase 0 e as marcas da trilha da empresa ativa. */
export function useTrilhaDoGuia(opts: { ativo?: boolean } = {}) {
  return useQuery({
    enabled: opts.ativo ?? true,
    queryKey: CHAVE_DA_TRILHA,
    queryFn: async () => {
      const dados = (await apiClient.get<{ data: RespostaDaTrilha }>("/api/v1/guia/trilha")).data;
      // O catálogo em vigor é o da instalação: o de código com as edições da agência.
      if (dados.catalogo) aplicarCatalogo(dados.catalogo);
      else restaurarCatalogoBase();
      return dados;
    },
    staleTime: 15_000,
  });
}

const SALVAR_RESPOSTAS = ["guia", "trilha", "salvar-respostas"] as const;

/**
 * Salva respostas (só as que mudaram), com a tela mudando na hora e voltando se o servidor recusar.
 *
 * As gravações saem UMA POR VEZ (`scope`): o servidor lê o mapa inteiro, junta e grava, então duas ao
 * mesmo tempo fariam a segunda apagar a primeira (no modo guia responde-se rápido). E a releitura só
 * acontece depois da última: reler no meio mostraria por um instante a resposta nova apagada.
 */
export function useSalvarRespostas() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: SALVAR_RESPOSTAS,
    scope: { id: "guia-respostas" },
    mutationFn: async (entradas: Record<string, EntradaDeResposta>) =>
      (
        await apiClient.put<{ data: { liberadoEm: string | null; faltando: string[] } }>(
          "/api/v1/guia/trilha/onboarding",
          { respostas: entradas },
        )
      ).data,
    onMutate: async (entradas) => {
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA)?.respostas ?? {};
      const anteriores = Object.fromEntries(
        Object.keys(entradas).map((id) => [id, antes[id] ?? null]),
      );
      aplicarRespostas(qc, entradas);
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      return { anteriores };
    },
    onError: (_e, _v, ctx) => {
      // Só o que esta gravação mudou volta: as respostas dadas depois dela ficam.
      if (ctx) aplicarRespostas(qc, ctx.anteriores);
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: SALVAR_RESPOSTAS }) === 1)
        return qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA });
    },
  });
}

/** Põe (ou tira, com `null`) respostas no que a tela já tem em mãos. */
function aplicarRespostas(qc: QueryClient, entradas: Record<string, EntradaDeResposta>) {
  qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, (atual) => {
    if (!atual) return atual;
    const respostas: Record<string, RespostasDaFase0[string]> = { ...atual.respostas };
    for (const [id, e] of Object.entries(entradas)) {
      if (e === null) delete respostas[id];
      else respostas[id] = { ...e, por: e.por as "cliente" | "agencia" | undefined };
    }
    return {
      ...atual,
      respostas,
      faltando: faltandoParaLiberar(respostas).map((p) => p.id),
      alvo: alvoDoPeriodo(respostas),
    };
  });
}

/** Marca ou desmarca à mão uma ação (ou configuração) da trilha. */
export function useMarcarItemDaTrilha() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, feito }: { itemId: string; feito: boolean }) =>
      (await apiClient.put("/api/v1/guia/trilha/marcas", { itemId, feito })) as unknown,
    onMutate: async ({ itemId, feito }) => {
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA);
      if (antes) {
        const feitas = feito
          ? [...new Set([...antes.feitas, itemId])]
          : antes.feitas.filter((x) => x !== itemId);
        qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, { ...antes, feitas });
      }
      return { antes };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE_DA_TRILHA, ctx.antes);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}

/** Liga ou desliga a trava do app até as perguntas iniciais serem respondidas. */
export function useAlterarTravaDaFase0() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (exigida: boolean) =>
      (await apiClient.put("/api/v1/guia/trilha/exigida", { exigida })) as unknown,
    onMutate: async (exigida) => {
      await qc.cancelQueries({ queryKey: CHAVE_DA_TRILHA });
      const antes = qc.getQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA);
      if (antes) qc.setQueryData<RespostaDaTrilha>(CHAVE_DA_TRILHA, { ...antes, exigida });
      return { antes };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE_DA_TRILHA, ctx.antes);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}

export interface PedidoDeTarefasDaFase {
  fase: 1 | 2 | 3;
  inicio: string;
  contexto: { tipo: string; motores: string[]; fechamento: string[]; temTime: boolean };
  acoes: string[];
}

/** Gera em Tarefas as tarefas de uma fase da trilha (a prévia da tela decide quais). */
export function useGerarTarefasDaFase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pedido: PedidoDeTarefasDaFase) =>
      (
        await apiClient.post<{ data: { criadas: Array<{ acaoId: string; taskId: string }> } }>(
          "/api/v1/guia/trilha/tarefas",
          pedido,
        )
      ).data,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}

export type PedidoDeMotor =
  | { motorId: string; ligado: false }
  | {
      motorId: string;
      ligado: true;
      responsavelId: string;
      meta: string;
      verbaTesteCents: number | null;
      janelaDias: number;
    };

/** Liga, ajusta ou desliga um motor de aquisição. */
export function useAlterarMotor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pedido: PedidoDeMotor) =>
      (await apiClient.put("/api/v1/guia/trilha/motores", pedido)) as unknown,
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA }),
  });
}
