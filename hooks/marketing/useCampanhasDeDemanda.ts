"use client";

import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { CampanhaDeDemanda, NotaDaCampanha, TipoDeNota } from "@/lib/marketing/campanhas";
import type { DiaDaCampanha } from "@/lib/marketing/campanhas-resumo";
import type { Abordagem } from "@/lib/marketing/abordagens";
import type { LandingPage } from "@/lib/marketing/landing-pages";
import type { Criativo } from "@/lib/marketing/criativos";

const BASE = "/api/v1/demand-campaigns";
const CHAVE = ["demand-campaigns"] as const;

export interface DadosDasCampanhas {
  campanhas: CampanhaDeDemanda[];
  funis: Array<{ id: string; name: string; ao_ganhar_funil_id: string | null }>;
  pode_editar: boolean;
}

export type EdicaoDeCampanha = Partial<
  Omit<
    CampanhaDeDemanda,
    | "id"
    | "position"
    | "created_at"
    | "ultima_analise"
    | "ultimo_planejamento"
    | "ultima_otimizacao"
    | "meta_synced_at"
    | "meta_sync_error"
    | "estado"
  >
>;

/** As campanhas de demanda da empresa. Editar muda a tela na hora e desfaz se o servidor recusar. */
export function useCampanhasDeDemanda() {
  const queryClient = useQueryClient();
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: DadosDasCampanhas }>(BASE)).data,
    staleTime: 15_000,
  });

  const recarregar = () => queryClient.invalidateQueries({ queryKey: CHAVE });

  const criar = useMutation({
    mutationFn: async (entrada: EdicaoDeCampanha & { name: string }) =>
      (await apiClient.post<{ data: { campanha: CampanhaDeDemanda } }>(BASE, entrada)).data
        .campanha,
    onSuccess: (campanha) => {
      void recarregar();
      // Ctrl+Z: a campanha criada é apagada de novo.
      registrarDesfazer({
        rotulo: campanha.name,
        desfazer: () => apagar([campanha.id]),
      });
    },
    onError: showApiError,
  });

  async function editar(ids: string[], patch: EdicaoDeCampanha) {
    const antes = queryClient.getQueryData<DadosDasCampanhas>(CHAVE);
    queryClient.setQueryData<DadosDasCampanhas>(CHAVE, (d) =>
      d
        ? {
            ...d,
            campanhas: d.campanhas.map((c) => (ids.includes(c.id) ? { ...c, ...patch } : c)),
          }
        : d,
    );
    try {
      await Promise.all(ids.map((id) => apiClient.patch(`${BASE}/${id}`, patch)));
      // Ctrl+Z: cada campanha volta ao que era (os valores antigos podem diferir entre elas).
      const anteriores = (antes?.campanhas ?? []).filter((c) => ids.includes(c.id));
      if (anteriores.length > 0) {
        registrarDesfazer({
          rotulo: anteriores.length === 1 ? anteriores[0]!.name : `${anteriores.length} campanhas`,
          desfazer: async () => {
            // A tela volta na hora; o servidor confirma por baixo.
            queryClient.setQueryData<DadosDasCampanhas>(CHAVE, (d) =>
              d
                ? {
                    ...d,
                    campanhas: d.campanhas.map((c) => {
                      const volta = anteriores.find((a) => a.id === c.id);
                      return volta
                        ? { ...c, ...valoresAntes(volta, patch as Record<string, unknown>) }
                        : c;
                    }),
                  }
                : d,
            );
            await Promise.all(
              anteriores.map((c) =>
                apiClient.patch(
                  `${BASE}/${c.id}`,
                  valoresAntes(c, patch as Record<string, unknown>),
                ),
              ),
            );
            void recarregar();
          },
        });
      }
    } catch (e) {
      queryClient.setQueryData(CHAVE, antes);
      showApiError(e);
    } finally {
      void recarregar();
    }
  }

  /** Apaga as campanhas e os funis delas; os leads dos funis passam para `destino`. */
  async function apagar(ids: string[], destino?: string | null): Promise<boolean> {
    try {
      await apiClient.post(`${BASE}/apagar`, { ids, destino: destino ?? null });
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      void recarregar();
      void queryClient.invalidateQueries({ queryKey: ["clientes"] });
    }
  }

  return {
    campanhas: consulta.data?.campanhas ?? [],
    funis: consulta.data?.funis ?? [],
    podeEditar: consulta.data?.pode_editar ?? false,
    carregando: consulta.isLoading,
    falhou: consulta.isError,
    criar: (entrada: EdicaoDeCampanha & { name: string }) =>
      criar.mutateAsync(entrada).catch(() => undefined),
    editar,
    apagar,
  };
}

/** O diário de bordo de uma campanha. */
export function useNotasDaCampanha(campanhaId: string) {
  const queryClient = useQueryClient();
  const chave = ["demand-campaign-notes", campanhaId] as const;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (await apiClient.get<{ data: { notas: NotaDaCampanha[] } }>(`${BASE}/${campanhaId}/notes`))
        .data.notas,
    staleTime: 10_000,
  });
  const depois = async () => {
    await queryClient.invalidateQueries({ queryKey: chave });
    await queryClient.invalidateQueries({ queryKey: CHAVE });
  };
  return {
    notas: consulta.data ?? [],
    carregando: consulta.isLoading,
    adicionar: async (n: { kind: TipoDeNota; body: string; note_date?: string }) => {
      try {
        await apiClient.post(`${BASE}/${campanhaId}/notes`, n);
        await depois();
      } catch (e) {
        showApiError(e);
      }
    },
    apagar: async (noteId: string) => {
      try {
        await apiClient.delete(`${BASE}/${campanhaId}/notes/${noteId}`);
        await depois();
      } catch (e) {
        showApiError(e);
      }
    },
  };
}

/** O dia a dia de uma campanha (a "aba diária" da planilha). */
export function useDiasDaCampanha(campanhaId: string) {
  const queryClient = useQueryClient();
  const chave = ["demand-campaign-days", campanhaId] as const;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: {
            dias: DiaDaCampanha[];
            funil_definido: boolean;
            automatico?: { chaves: string[]; investimento: boolean };
            coorte?: {
              leads: number;
              agendados: number;
              feitas: number;
              vendas: number;
              faturamento: number;
            } | null;
          };
        }>(`${BASE}/${campanhaId}/days`)
      ).data,
    staleTime: 10_000,
  });
  const recarregar = () => queryClient.invalidateQueries({ queryKey: chave });
  return {
    dias: consulta.data?.dias ?? [],
    /** O funil dos leads que entraram na campanha: quantos agendaram, fizeram reunião e compraram. */
    coorte: consulta.data?.coorte ?? null,
    funilDefinido: consulta.data?.funil_definido ?? true,
    /** Fora do tráfego pago: as colunas calculadas pelo sistema (nada se digita). */
    automatico: consulta.data?.automatico ?? { chaves: [], investimento: false },
    carregando: consulta.isLoading,
    gravar: async (
      dias: Array<Omit<DiaDaCampanha, "id" | "source">>,
      source: "manual" | "csv" = "manual",
    ) => {
      // Muda a tela na hora; o servidor confirma em seguida.
      queryClient.setQueryData<{ dias: DiaDaCampanha[]; funil_definido: boolean }>(
        chave,
        (atual) => {
          const mapa = new Map((atual?.dias ?? []).map((d) => [d.day, d]));
          // O `leads` da linha é do CRM: a edição não o troca.
          for (const d of dias)
            mapa.set(d.day, { ...d, leads: mapa.get(d.day)?.leads ?? 0, source });
          return {
            funil_definido: atual?.funil_definido ?? true,
            dias: [...mapa.values()].sort((x, y) => x.day.localeCompare(y.day)),
          };
        },
      );
      try {
        await apiClient.put(`${BASE}/${campanhaId}/days`, { dias, source });
        return true;
      } catch (e) {
        showApiError(e);
        return false;
      } finally {
        void recarregar();
      }
    },
    apagar: async (day: string) => {
      try {
        await apiClient.delete(`${BASE}/${campanhaId}/days?day=${day}`);
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
  };
}

export interface OpcoesDoMeta {
  /** O `id` (act_…) é o que vale para os motores; o `nome` é o que a tela mostra. */
  contas: Array<{ id: string; nome: string; moeda?: string; status?: number }>;
  conta_padrao: string | null;
  account_id: string | null;
  campanhas: Array<{
    id: string;
    name: string;
    status: string | null;
    associada_a: { id: string; name: string } | null;
  }>;
}

/** As contas e campanhas do Meta que dá para atrelar (só busca quando `ativo`). */
export function useOpcoesDoMeta(conta: string, ativo: boolean) {
  const consulta = useQuery({
    queryKey: ["demand-campaign-meta-options", conta],
    enabled: ativo,
    staleTime: 60_000,
    retry: false,
    queryFn: async () =>
      (
        await apiClient.get<{ data: OpcoesDoMeta }>(
          `${BASE}/meta-options${conta ? `?account_id=${encodeURIComponent(conta)}` : ""}`,
        )
      ).data,
  });
  return {
    opcoes: consulta.data ?? null,
    carregando: consulta.isFetching,
    erro: consulta.isError ? ((consulta.error as { message?: string } | null)?.message ?? "") : "",
    recarregar: () => void consulta.refetch(),
  };
}

/** Puxa agora o dia a dia do Meta desta campanha. */
export function useSincronizarComMeta(campanhaId: string) {
  const queryClient = useQueryClient();
  return async (): Promise<{ ok: true; dias: number } | { ok: false; motivo: string }> => {
    try {
      const r = await apiClient.post<{ data: { dias: number } }>(
        `${BASE}/${campanhaId}/sync-meta`,
        {},
      );
      return { ok: true, dias: r.data.dias };
    } catch (e) {
      const motivo = (e as { message?: string } | null)?.message ?? "transitorio";
      return { ok: false, motivo };
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["demand-campaign-days", campanhaId] });
      await queryClient.invalidateQueries({ queryKey: CHAVE });
    }
  };
}

/** Os criativos (anúncios e legendas) de uma campanha. */
export function useCriativosDaCampanha(campanhaId: string) {
  const queryClient = useQueryClient();
  const chave = ["demand-campaign-creatives", campanhaId] as const;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (await apiClient.get<{ data: { criativos: Criativo[] } }>(`${BASE}/${campanhaId}/creatives`))
        .data.criativos,
    staleTime: 10_000,
  });
  const recarregar = () => queryClient.invalidateQueries({ queryKey: chave });
  return {
    criativos: consulta.data ?? [],
    carregando: consulta.isLoading,
    criar: async (entrada: EdicaoDeCriativo & { name: string }): Promise<Criativo | null> => {
      try {
        const r = await apiClient.post<{ data: { criativo: Criativo } }>(
          `${BASE}/${campanhaId}/creatives`,
          entrada,
        );
        await recarregar();
        const criada = r.data.criativo;
        // Ctrl+Z: o item criado some de novo.
        registrarDesfazer({
          rotulo: (criada as { name?: string }).name,
          desfazer: async () => {
            queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
              (l ?? []).filter((i) => i.id !== criada.id),
            );
            await apiClient.delete(`${BASE}/${campanhaId}/creatives/${criada.id}`);
            void recarregar();
          },
        });
        return criada;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    editar: async (id: string, patch: EdicaoDeCriativo) => {
      const anterior = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      queryClient.setQueryData<Criativo[]>(chave, (l) =>
        (l ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
      );
      try {
        await apiClient.patch(`${BASE}/${campanhaId}/creatives/${id}`, patch);
        if (anterior) {
          registrarDesfazer({
            rotulo: (anterior as { name?: string }).name,
            desfazer: async () => {
              // A tela volta na hora; o servidor confirma por baixo.
              const volta = valoresAntes(anterior, patch as Record<string, unknown>);
              queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
                (l ?? []).map((i) => (i.id === id ? { ...i, ...volta } : i)),
              );
              await apiClient.patch(`${BASE}/${campanhaId}/creatives/${id}`, volta);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
    duplicar: async (id: string) => {
      try {
        await apiClient.post(`${BASE}/${campanhaId}/creatives/${id}/duplicate`, {});
        await recarregar();
      } catch (e) {
        showApiError(e);
      }
    },
    apagar: async (id: string) => {
      const apagado = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      try {
        await apiClient.delete(`${BASE}/${campanhaId}/creatives/${id}`);
        if (apagado) {
          // Ctrl+Z: o item volta (com um id novo).
          registrarDesfazer({
            rotulo: (apagado as { name?: string }).name,
            desfazer: async () => {
              await apiClient.post(`${BASE}/${campanhaId}/creatives`, apagado);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
    importarDoMeta: async (): Promise<
      { ok: true; criados: number; existentes: number } | { ok: false; motivo: string }
    > => {
      try {
        const r = await apiClient.post<{ data: { criados: number; existentes: number } }>(
          `${BASE}/${campanhaId}/creatives/import-meta`,
          {},
        );
        return { ok: true, ...r.data };
      } catch (e) {
        return { ok: false, motivo: (e as { message?: string } | null)?.message ?? "transitorio" };
      } finally {
        void recarregar();
      }
    },
  };
}

export type EdicaoDeCriativo = Partial<
  Pick<
    Criativo,
    | "name"
    | "status"
    | "format"
    | "headline"
    | "caption"
    | "media_url"
    | "link_url"
    | "notes"
    | "images"
    | "headlines"
    | "bodies"
    | "descriptions"
    | "position"
  >
>;

export type EdicaoDeAbordagem = Partial<
  Pick<
    Abordagem,
    | "name"
    | "status"
    | "medium"
    | "audience"
    | "hook"
    | "script"
    | "follow_up"
    | "notes"
    | "central_idea"
    | "position"
  >
>;

/** As abordagens (campanhas de contato direto) de uma campanha. */
export function useAbordagensDaCampanha(campanhaId: string) {
  const queryClient = useQueryClient();
  const chave = ["demand-campaign-approaches", campanhaId] as const;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { abordagens: Abordagem[] } }>(
          `${BASE}/${campanhaId}/approaches`,
        )
      ).data.abordagens,
    staleTime: 10_000,
  });
  const recarregar = () => queryClient.invalidateQueries({ queryKey: chave });
  return {
    abordagens: consulta.data ?? [],
    carregando: consulta.isLoading,
    criar: async (entrada: EdicaoDeAbordagem & { name: string }): Promise<Abordagem | null> => {
      try {
        const r = await apiClient.post<{ data: { abordagem: Abordagem } }>(
          `${BASE}/${campanhaId}/approaches`,
          entrada,
        );
        await recarregar();
        const criada = r.data.abordagem;
        // Ctrl+Z: o item criado some de novo.
        registrarDesfazer({
          rotulo: (criada as { name?: string }).name,
          desfazer: async () => {
            queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
              (l ?? []).filter((i) => i.id !== criada.id),
            );
            await apiClient.delete(`${BASE}/${campanhaId}/approaches/${criada.id}`);
            void recarregar();
          },
        });
        return criada;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    editar: async (id: string, patch: EdicaoDeAbordagem) => {
      const anterior = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      queryClient.setQueryData<Abordagem[]>(chave, (l) =>
        (l ?? []).map((a) => (a.id === id ? { ...a, ...patch } : a)),
      );
      try {
        await apiClient.patch(`${BASE}/${campanhaId}/approaches/${id}`, patch);
        if (anterior) {
          registrarDesfazer({
            rotulo: (anterior as { name?: string }).name,
            desfazer: async () => {
              // A tela volta na hora; o servidor confirma por baixo.
              const volta = valoresAntes(anterior, patch as Record<string, unknown>);
              queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
                (l ?? []).map((i) => (i.id === id ? { ...i, ...volta } : i)),
              );
              await apiClient.patch(`${BASE}/${campanhaId}/approaches/${id}`, volta);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
    apagar: async (id: string) => {
      const apagado = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      try {
        await apiClient.delete(`${BASE}/${campanhaId}/approaches/${id}`);
        if (apagado) {
          // Ctrl+Z: o item volta (com um id novo).
          registrarDesfazer({
            rotulo: (apagado as { name?: string }).name,
            desfazer: async () => {
              await apiClient.post(`${BASE}/${campanhaId}/approaches`, apagado);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
  };
}

export type EdicaoDeLp = Partial<
  Pick<LandingPage, "name" | "url" | "status" | "notes" | "position">
>;

/** As landing pages de uma campanha. */
export function useLandingPagesDaCampanha(campanhaId: string) {
  const queryClient = useQueryClient();
  const chave = ["demand-campaign-lps", campanhaId] as const;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { landing_pages: LandingPage[] } }>(
          `${BASE}/${campanhaId}/landing-pages`,
        )
      ).data.landing_pages,
    staleTime: 10_000,
  });
  const recarregar = () => {
    // A mesma página aparece em Meu site e nas outras campanhas que a usam.
    void queryClient.invalidateQueries({ queryKey: ["landing-pages"] });
    return queryClient.invalidateQueries({ queryKey: ["demand-campaign-lps"] });
  };
  return {
    lps: consulta.data ?? [],
    carregando: consulta.isLoading,
    /** `landing_page_id`: a ficha de uma página que já existe na central. */
    criar: async (
      entrada: EdicaoDeLp & { name: string; landing_page_id?: string },
    ): Promise<LandingPage | null> => {
      try {
        const r = await apiClient.post<{ data: { landing_page: LandingPage } }>(
          `${BASE}/${campanhaId}/landing-pages`,
          entrada,
        );
        await recarregar();
        const criada = r.data.landing_page;
        // Ctrl+Z: o item criado some de novo.
        registrarDesfazer({
          rotulo: (criada as { name?: string }).name,
          desfazer: async () => {
            queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
              (l ?? []).filter((i) => i.id !== criada.id),
            );
            await apiClient.delete(`${BASE}/${campanhaId}/landing-pages/${criada.id}`);
            void recarregar();
          },
        });
        return criada;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    editar: async (id: string, patch: EdicaoDeLp) => {
      const anterior = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      queryClient.setQueryData<LandingPage[]>(chave, (l) =>
        (l ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)),
      );
      try {
        await apiClient.patch(`${BASE}/${campanhaId}/landing-pages/${id}`, patch);
        if (anterior) {
          registrarDesfazer({
            rotulo: (anterior as { name?: string }).name,
            desfazer: async () => {
              // A tela volta na hora; o servidor confirma por baixo.
              const volta = valoresAntes(anterior, patch as Record<string, unknown>);
              queryClient.setQueryData<{ id: string }[]>(chave, (l) =>
                (l ?? []).map((i) => (i.id === id ? { ...i, ...volta } : i)),
              );
              await apiClient.patch(`${BASE}/${campanhaId}/landing-pages/${id}`, volta);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
    apagar: async (id: string) => {
      const apagado = queryClient.getQueryData<{ id: string }[]>(chave)?.find((i) => i.id === id);
      try {
        await apiClient.delete(`${BASE}/${campanhaId}/landing-pages/${id}`);
        if (apagado) {
          // Ctrl+Z: o item volta (com um id novo).
          registrarDesfazer({
            rotulo: (apagado as { name?: string }).name,
            desfazer: async () => {
              await apiClient.post(`${BASE}/${campanhaId}/landing-pages`, apagado);
              void recarregar();
            },
          });
        }
      } catch (e) {
        showApiError(e);
      } finally {
        void recarregar();
      }
    },
  };
}

export interface OrigemDosLeads {
  total: number;
  porCriativo: Record<string, number>;
  porLandingPage: Record<string, number>;
  porConjunto: Array<{ id: string; nome: string | null; leads: number; desqualificados?: number }>;
  /** Pessoas desqualificadas e MQL por criativo e por landing page (contagem). */
  desqualificadosPorCriativo?: Record<string, number>;
  desqualificadosPorLandingPage?: Record<string, number>;
  mqlPorCriativo?: Record<string, number>;
  mqlPorLandingPage?: Record<string, number>;
  semCriativo: number;
  semLandingPage: number;
  semConjunto: number;
  /** Dinheiro em centavos: o que caiu (parcelas recebidas) e o que está comprometido. */
  faturamento?: {
    recebido: number;
    aReceber: number;
    vendas: number;
    porCriativo: Record<string, number>;
    porLandingPage: Record<string, number>;
    /** Vendas fechadas por criativo e por landing page (contagem). */
    vendasPorCriativo?: Record<string, number>;
    vendasPorLandingPage?: Record<string, number>;
  };
  /** Gasto do Meta no mesmo período dos leads e das vendas. */
  investido?: number;
  mensal?: boolean;
  de: string | null;
  ate: string | null;
}

/** De onde vieram os leads da campanha (CRM): por criativo, LP e conjunto de anúncios. */
export function useOrigemDosLeads(campanhaId: string, janela?: { de: string; ate: string } | null) {
  const consulta = useQuery({
    queryKey: ["demand-campaign-origem", campanhaId, janela?.de ?? "", janela?.ate ?? ""],
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: OrigemDosLeads }>(
          `${BASE}/${campanhaId}/origem${janela ? `?de=${janela.de}&ate=${janela.ate}` : ""}`,
        )
      ).data,
  });
  return { origem: consulta.data ?? null, carregando: consulta.isLoading };
}

export interface MetaPorAnuncio {
  /** Há base diária por anúncio para esta campanha. */
  base: boolean;
  anuncios: Record<
    string,
    { spend: number; impressions: number; link_clicks: number; lp_views: number; adset_id: string }
  >;
  conjuntos: Array<{
    adset_id: string;
    nome: string;
    anuncios: number;
    /** Status efetivo no Meta (ACTIVE, PAUSED…); vazio quando o cadastro ainda não foi lido. */
    status: string;
    spend: number;
    impressions: number;
    link_clicks: number;
    lp_views: number;
  }>;
  sincronizado_em: string | null;
  /** Diferença (%) entre a soma dos anúncios e o total da campanha, nos dias sincronizados. */
  diferenca_pct: number | null;
}

/**
 * Gasto, impressões, cliques e visitas à LP por ANÚNCIO e por CONJUNTO no período, da base
 * diária do Meta. Com isso CPL e ROAS valem para qualquer período.
 */
export function useMetaPorAnuncio(campanhaId: string, janela: { de: string; ate: string }) {
  const consulta = useQuery({
    queryKey: ["demand-campaign-meta-por-anuncio", campanhaId, janela.de, janela.ate],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: MetaPorAnuncio }>(
          `${BASE}/${campanhaId}/meta-por-anuncio?de=${janela.de}&ate=${janela.ate}`,
        )
      ).data,
  });
  return { dados: consulta.data ?? null, carregando: consulta.isLoading };
}
