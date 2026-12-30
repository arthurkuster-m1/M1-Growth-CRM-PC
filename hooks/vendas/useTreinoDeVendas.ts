"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import type { AcaoNoBanco, ItemDoBanco } from "@/lib/vendas/banco";
import type { AcaoNaSituacao, OQueCriar, SituacaoDaEmpresa } from "@/lib/vendas/criar-com-ia";
import type { PainelDaEquipe } from "@/lib/vendas/equipe";
import { itemDaLicao, type LicoesEditadas, type TextoDaLicao } from "@/lib/vendas/metodos";
import type { Tecnica, TecnicaNova, TecnicasEditadas, TextoDaTecnica } from "@/lib/vendas/tecnicas";
import type { PedidoNaHora, RespostaNaHora } from "@/lib/vendas/na-hora";
import type { RoteirosDaAgenda } from "@/lib/vendas/roteiro";
import type { Avaliacao, DesfechoDaConversa, PedidoDaSimulacao } from "@/lib/vendas/simulacao";
import type { Resultado, RespostaDoTreino } from "@/lib/vendas/treino";

const BANCO = ["vendas", "objecoes"] as const;
const RESPOSTAS = ["vendas", "treino"] as const;
const METODOS = ["vendas", "metodos"] as const;

export interface BancoDeObjecoes {
  itens: ItemDoBanco[];
  escondidas: { chave: string; objecao: string }[];
  ofertas: { chave: string; titulo: string }[];
  podeEditar: boolean;
  /** A atualização do banco ainda não foi aplicada: dá para ver e treinar, não para guardar. */
  semBanco: boolean;
}

export const useBancoDeObjecoes = () =>
  useQuery({
    queryKey: BANCO,
    queryFn: async () =>
      (await apiClient.get<{ data: BancoDeObjecoes }>("/api/v1/treino-de-vendas/objecoes")).data,
  });

export function useAcaoNoBanco() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: AcaoNoBanco) =>
      (await apiClient.post<{ data: { chave: string } }>("/api/v1/treino-de-vendas/objecoes", a))
        .data,
    onError: showApiError,
    onSettled: () => qc.invalidateQueries({ queryKey: BANCO }),
  });
}

export const useRespostasDoTreino = () =>
  useQuery({
    queryKey: RESPOSTAS,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { respostas: RespostaDoTreino[]; semBanco: boolean } }>(
          "/api/v1/treino-de-vendas/respostas",
        )
      ).data,
  });

/** Guarda uma resposta sem parar o jogo. Entra na tela na hora; `semBanco` = só vale até recarregar. */
export function useGuardarResposta() {
  const qc = useQueryClient();
  return (r: Omit<RespostaDoTreino, "em">) => {
    type Guardadas = { respostas: RespostaDoTreino[]; semBanco: boolean };
    const antes = qc.getQueryData<Guardadas>(RESPOSTAS);
    // Fora do Treino a lista ainda não foi lida: não se inventa uma com uma resposta só.
    if (antes)
      qc.setQueryData<Guardadas>(RESPOSTAS, {
        ...antes,
        respostas: [{ ...r, em: new Date().toISOString() }, ...antes.respostas],
      });
    if (antes?.semBanco) return;
    void apiClient.post("/api/v1/treino-de-vendas/respostas", r).then(
      () => (antes ? undefined : qc.invalidateQueries({ queryKey: RESPOSTAS })),
      (e: unknown) => {
        // Sem a atualização do banco o treino vale assim mesmo; a tela do Treino já avisa.
        if (!(e instanceof ApiError && e.code === "vendas_sem_migration")) showApiError(e);
      },
    );
  };
}

/** O roteiro de cada tipo de reunião, como está na Agenda. */
export const useRoteiros = () =>
  useQuery({
    // Começa igual à da Agenda: salvar em qualquer um dos lugares atualiza os dois.
    queryKey: ["agenda", "modelos-de-atendimento", "com-nome"],
    queryFn: async () =>
      (await apiClient.get<{ data: RoteirosDaAgenda }>("/api/v1/agenda/modelos-de-atendimento"))
        .data,
  });

interface LicoesDaPessoa {
  editadas: LicoesEditadas;
  tecnicasEditadas: TecnicasEditadas;
  /** As que a agência criou no aplicativo. */
  tecnicasNovas: Tecnica[];
  /** Os ids das lições e das técnicas cujo exercício a pessoa já acertou. */
  feitas: string[];
  podeEditar: boolean;
}

export const useLicoes = () =>
  useQuery({
    queryKey: METODOS,
    queryFn: async () =>
      (await apiClient.get<{ data: LicoesDaPessoa }>("/api/v1/treino-de-vendas/metodos")).data,
  });

/** Guarda a resposta do exercício; acertou, a lição fica feita na hora. */
export function useFazerLicao() {
  const qc = useQueryClient();
  const guardar = useGuardarResposta();
  return (id: string, resultado: Resultado) => {
    guardar({ jogo: "escolha", item: itemDaLicao(id), tipo: null, resultado });
    if (resultado === 2)
      qc.setQueryData<LicoesDaPessoa>(METODOS, (antes) =>
        antes && !antes.feitas.includes(id) ? { ...antes, feitas: [...antes.feitas, id] } : antes,
      );
  };
}

/**
 * A agência edita uma lição ou uma técnica, ou volta ao original (`texto: null`, que apaga a que ela criou).
 * Sem `id`, cria uma técnica. Vale para todas as empresas.
 */
export function useEditarLicao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      texto,
    }: {
      id: string | null;
      texto: TextoDaLicao | TextoDaTecnica | TecnicaNova | null;
    }) =>
      id
        ? apiClient.put("/api/v1/admin/vendas/licoes", { id, texto })
        : apiClient.post("/api/v1/admin/vendas/licoes", { texto }),
    onError: showApiError,
    onSettled: () => qc.invalidateQueries({ queryKey: METODOS }),
  });
}

/** A IA põe a anotação no formato das técnicas. O erro aparece na própria janela, para a anotação não se perder. */
export const useEscreverTecnica = () =>
  useMutation({
    mutationFn: async (anotacao: string) =>
      (
        await apiClient.post<{ data: { tecnicas: TecnicaNova[] } }>(
          "/api/v1/admin/vendas/tecnicas/escrever",
          { anotacao },
          { timeoutMs: 125_000 },
        )
      ).data.tecnicas,
  });

/** O painel do gerente. */
export const usePainelDaEquipe = () =>
  useQuery({
    queryKey: ["vendas", "equipe"],
    queryFn: async () =>
      (
        await apiClient.get<{ data: PainelDaEquipe & { semBanco: boolean } }>(
          "/api/v1/treino-de-vendas/equipe",
        )
      ).data,
  });

export type ImpedimentoDaIa = "sem_chave" | "teto_do_mes" | "limite_do_dia";
const SIMULACAO = "/api/v1/treino-de-vendas/simulacao";

/** O cliente com IA pode atender agora? */
export const useSituacaoDaSimulacao = () =>
  useQuery({
    queryKey: ["vendas", "simulacao"],
    queryFn: async () =>
      (await apiClient.get<{ data: { impedimento: ImpedimentoDaIa | null } }>(SIMULACAO)).data,
  });

/** A fala do cliente, ou a avaliação. A tela mostra o erro no lugar da resposta, com "Tentar de novo". */
export function useSimulacao() {
  const qc = useQueryClient();
  // A IA pensa antes de escrever: mais espera que uma gravação comum.
  const enviar = async <T>(p: PedidoDaSimulacao) =>
    (await apiClient.post<{ data: T }>(SIMULACAO, p, { timeoutMs: 75_000 })).data;
  return {
    responder: useMutation({
      mutationFn: (p: Omit<PedidoDaSimulacao, "acao">) =>
        enviar<{ texto: string; fim: DesfechoDaConversa | null }>({ ...p, acao: "responder" }),
    }),
    avaliar: useMutation({
      mutationFn: (p: Omit<PedidoDaSimulacao, "acao">) =>
        enviar<{ avaliacao: Avaliacao }>({ ...p, acao: "avaliar" }),
      onSuccess: () => qc.invalidateQueries({ queryKey: RESPOSTAS }),
    }),
  };
}

const SITUACOES_DA_EMPRESA = ["vendas", "situacoes"] as const;

export const useSituacoesDaEmpresa = () =>
  useQuery({
    queryKey: SITUACOES_DA_EMPRESA,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { situacoes: SituacaoDaEmpresa[]; semBanco: boolean } }>(
          "/api/v1/treino-de-vendas/situacoes",
        )
      ).data,
  });

export function useAcaoNaSituacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: AcaoNaSituacao) => apiClient.post("/api/v1/treino-de-vendas/situacoes", a),
    onError: showApiError,
    onSettled: () => qc.invalidateQueries({ queryKey: SITUACOES_DA_EMPRESA }),
  });
}

/** A IA cria a partir de uma oferta. O aviso sai daqui: vale mesmo se a pessoa fechar a janela antes. */
export function useCriarComIa(oque: OQueCriar) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (oferta: string) =>
      (
        await apiClient.post<{ data: { criadas: number } }>(
          "/api/v1/treino-de-vendas/criar",
          { oque, oferta },
          { timeoutMs: 125_000 },
        )
      ).data,
    onSuccess: ({ criadas: n }) => {
      const [uma, varias] =
        oque === "cartoes"
          ? ["cartão novo", "cartões novos"]
          : ["situação nova", "situações novas"];
      toast.success(`${n} ${n === 1 ? uma : varias}. Leia e aprove para entrar no treino.`);
    },
    onError: showApiError,
    onSettled: () =>
      qc.invalidateQueries({ queryKey: oque === "cartoes" ? BANCO : SITUACOES_DA_EMPRESA }),
  });
}

/** O que responder agora. O erro aparece na própria janela, e não num aviso que some. */
export const useRespostaNaHora = () =>
  useMutation({
    mutationFn: async (p: PedidoNaHora) =>
      (
        await apiClient.post<{ data: RespostaNaHora }>("/api/v1/treino-de-vendas/na-hora", p, {
          timeoutMs: 38_000,
        })
      ).data,
  });
