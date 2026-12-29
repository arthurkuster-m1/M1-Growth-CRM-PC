"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import type { DadosDaAgendaDaPagina } from "@/lib/marketing/agenda-da-pagina";
import type { EscolhaDaEntrada } from "@/lib/marketing/entrada-da-pagina";
import type {
  EdicaoDaPagina,
  EntradaDaPagina,
  NovaPagina,
  PaginaCompleta,
  PaginaResumida,
  ResultadoDaPagina,
  UsoDaPagina,
} from "@/lib/marketing/landing-pages-central";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";

const BASE = "/api/v1/marketing/landing-pages";
const RAIZ = ["landing-pages"] as const;
const LISTA = ["landing-pages", "lista"] as const;
const umaPagina = (id: string) => ["landing-pages", "ficha", id] as const;

/** O período dos resultados; `null` = desde sempre. */
export type PeriodoDasPaginas = { de: string; ate: string } | null;
const busca = (p: PeriodoDasPaginas) => (p ? `?de=${p.de}&ate=${p.ate}` : "");

export interface PaginaDaLista extends PaginaResumida {
  campanhas: { id: string; name: string }[];
  resultado: ResultadoDaPagina | null;
}
interface DadosDaLista {
  landing_pages: PaginaDaLista[];
  resultados_ok: boolean;
  pode_editar: boolean;
}
export interface DadosDaFicha {
  landing_page: PaginaCompleta;
  resultado: ResultadoDaPagina | null;
  usos: UsoDaPagina[];
  /** O webhook da página; `null` = ainda não foi ligada ao CRM. */
  entrada: EntradaDaPagina | null;
  pode_editar: boolean;
}

/** Todas as landing pages da empresa. */
export function useLandingPages(periodo: PeriodoDasPaginas, ligada = true) {
  const consulta = useQuery({
    queryKey: [...LISTA, periodo],
    queryFn: async () =>
      (await apiClient.get<{ data: DadosDaLista }>(`${BASE}${busca(periodo)}`)).data,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    enabled: ligada,
  });
  return {
    paginas: consulta.data?.landing_pages ?? [],
    resultadosOk: consulta.data?.resultados_ok ?? true,
    podeEditar: consulta.data?.pode_editar ?? false,
    carregando: consulta.isLoading,
    erro: consulta.error,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

/** Os horários livres de verdade, para configurar a agenda da página. */
export function useAgendaDaPagina(id: string, servico: string, profissional: string) {
  const busca = new URLSearchParams({ servico, profissional });
  return useQuery({
    queryKey: [...RAIZ, "agenda", id, servico, profissional],
    queryFn: async () =>
      (await apiClient.get<{ data: DadosDaAgendaDaPagina }>(`${BASE}/${id}/agenda?${busca}`)).data,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/** A ficha de uma landing page. Sem cache ao sair: reabrir traz sempre o texto que está no banco. */
export function useLandingPage(id: string, periodo: PeriodoDasPaginas) {
  const consulta = useQuery({
    queryKey: [...umaPagina(id), periodo],
    queryFn: async () =>
      (await apiClient.get<{ data: DadosDaFicha }>(`${BASE}/${id}${busca(periodo)}`)).data,
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
  return {
    dados: consulta.data,
    carregando: consulta.isLoading,
    erro: consulta.error,
    tentarDeNovo: () => void consulta.refetch(),
  };
}

/** As ações. Tudo muda na tela na hora e volta atrás se o servidor recusar. */
export function useAcoesDasLandingPages() {
  const qc = useQueryClient();
  const recarregar = () => {
    void qc.invalidateQueries({ queryKey: RAIZ });
    // As LPs das campanhas mostram a mesma página.
    void qc.invalidateQueries({ queryKey: ["demand-campaign-lps"] });
  };
  const pintar = (id: string, patch: EdicaoDaPagina) => {
    qc.setQueriesData<DadosDaLista>({ queryKey: LISTA }, (d) =>
      d
        ? {
            ...d,
            landing_pages: d.landing_pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          }
        : d,
    );
    qc.setQueriesData<DadosDaFicha>({ queryKey: umaPagina(id) }, (d) =>
      d ? { ...d, landing_page: { ...d.landing_page, ...patch } } : d,
    );
  };
  const antesDe = (id: string): PaginaResumida | undefined =>
    qc
      .getQueriesData<DadosDaLista>({ queryKey: LISTA })
      .flatMap(([, d]) => d?.landing_pages ?? [])
      .find((p) => p.id === id) ??
    qc
      .getQueriesData<DadosDaFicha>({ queryKey: umaPagina(id) })
      .map(([, d]) => d?.landing_page)
      .find(Boolean);

  const editar = async (
    id: string,
    patch: EdicaoDaPagina,
    comDesfazer = true,
  ): Promise<boolean> => {
    await qc.cancelQueries({ queryKey: RAIZ });
    const antes = antesDe(id);
    pintar(id, patch);
    try {
      await apiClient.patch(`${BASE}/${id}`, patch);
      if (antes && comDesfazer) {
        const volta = valoresAntes(
          antes,
          patch as Record<string, unknown>,
        ) as unknown as EdicaoDaPagina;
        registrarDesfazer({ rotulo: antes.name, desfazer: () => editar(id, volta, false) });
      }
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      recarregar();
    }
  };

  return {
    editar,
    criar: async (nova: NovaPagina): Promise<PaginaResumida | null> => {
      try {
        const r = await apiClient.post<{ data: { landing_page: PaginaResumida } }>(BASE, nova);
        recarregar();
        return r.data.landing_page;
      } catch (e) {
        showApiError(e);
        return null;
      }
    },
    /** Cria ou muda o webhook da página. Espera a ficha voltar com ele. */
    mudarEntrada: async (id: string, escolha: EscolhaDaEntrada, criar = false): Promise<void> => {
      try {
        const rota = `${BASE}/${id}/entrada`;
        await (criar ? apiClient.post(rota, escolha) : apiClient.patch(rota, escolha));
      } catch (e) {
        showApiError(e);
      } finally {
        await qc.invalidateQueries({ queryKey: umaPagina(id) });
        recarregar();
      }
    },
    apagar: async (id: string): Promise<boolean> => {
      try {
        await apiClient.delete(`${BASE}/${id}`);
        return true;
      } catch (e) {
        showApiError(e);
        return false;
      } finally {
        recarregar();
      }
    },
    /** O que a ficha grava sozinha enquanto a pessoa escreve. Lança se não gravou. */
    salvarTextos: async (id: string, lote: EdicaoDaPagina): Promise<void> => {
      await apiClient.patch(`${BASE}/${id}`, lote);
    },
  };
}
