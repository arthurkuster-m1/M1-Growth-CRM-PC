"use client";

import { useQuery } from "@tanstack/react-query";

import {
  GradeDeKpis,
  GradeDeNumeros,
  Kpi,
  Painel,
  TabelaDeDados,
  inteiro,
} from "@/components/dashboards/base";
import { GraficoComparativo } from "@/components/dashboards/GraficoComparativo";
import { useT } from "@/hooks/i18n/useT";
import type { AnalisesDaAgenda as Analises, GrupoDaAgenda } from "@/lib/agenda/analises";
import { apiClient } from "@/lib/api/client";

type Resposta = Analises & {
  de: string;
  ate: string;
  remarcados: number;
  tipos: Array<{ id: string; name: string }>;
  campanhas: Array<{ id: string; name: string }>;
};

const pct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("pt-BR")}%`);

/** As ANÁLISES da Agenda (aba do Comercial): comparecimento, no-show e conversão, pela data do compromisso. */
export function AnalisesDaAgenda({
  periodo: janela,
}: {
  /** O período escolhido no cabeçalho dos Dashboards. */
  periodo: { de: string; ate: string };
}) {
  const t = useT();
  const dados = useQuery({
    queryKey: ["agenda", "analises", janela.de, janela.ate],
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: Resposta }>(
          `/api/v1/agenda/analises?de=${janela.de}&ate=${janela.ate}`,
        )
      ).data,
  });
  const equipe = useQuery({
    queryKey: ["team", "assignable", "analises-agenda"],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: Array<{ user_id: string; full_name: string | null }> }>(
          "/api/v1/team/assignable",
        )
      ).data,
  });
  const nomeDoAtendente = (id: string) =>
    id === ""
      ? t("Sem responsável")
      : ((equipe.data ?? []).find((p) => p.user_id === id)?.full_name?.trim() ??
        t("Membro da equipe"));
  const nomeDoTipo = (id: string) =>
    id === "" ? t("Sem tipo") : (dados.data?.tipos.find((x) => x.id === id)?.name ?? "—");
  const nomeDaCampanha = (id: string) =>
    id === ""
      ? t("Sem campanha (atendimento ao cliente ou sem oportunidade)")
      : (dados.data?.campanhas.find((x) => x.id === id)?.name ?? "—");

  const d = dados.data;

  const tabela = (titulo: string, grupos: GrupoDaAgenda[], nome: (id: string) => string) => (
    <Painel titulo={titulo}>
      {grupos.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Nenhum compromisso no período.")}</p>
      ) : (
        <TabelaDeDados
          colunas={[
            { titulo },
            { titulo: t("Agendados") },
            { titulo: t("Compareceram") },
            { titulo: t("Faltaram") },
            { titulo: t("Cancelados") },
            { titulo: t("Sem desfecho") },
            { titulo: t("Comparecimento") },
            { titulo: t("Conversão") },
          ]}
          linhas={grupos.map((g) => [
            <span key="nome" className="block max-w-72 truncate font-medium">
              {nome(g.id)}
            </span>,
            inteiro(g.agendados),
            inteiro(g.compareceram),
            inteiro(g.faltaram),
            inteiro(g.cancelados),
            inteiro(g.semDesfecho),
            pct(g.taxaDeComparecimento),
            pct(g.taxaDeConversao),
          ])}
        />
      )}
    </Painel>
  );

  if (dados.isLoading) {
    return <div className="h-40 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />;
  }
  if (!d) {
    return (
      <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
        {t("Não consegui carregar as análises da agenda agora. Tente de novo em instantes.")}
      </p>
    );
  }
  const x = d.totais;
  return (
    <div className="grid min-w-0 gap-4">
      <GradeDeKpis className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo={t("Agendados")}
          valor={inteiro(x.agendados)}
          apoio={`${inteiro(x.proximos)} ${t("ainda vão acontecer")}`}
        />
        <Kpi
          rotulo={t("Taxa de comparecimento")}
          valor={pct(x.taxaDeComparecimento)}
          destaque
          apoio={`${inteiro(x.compareceram)} ${t("compareceram")}`}
        />
        <Kpi
          rotulo={t("Taxa de no-show")}
          valor={pct(
            x.compareceram + x.faltaram > 0
              ? Math.round((x.faltaram / (x.compareceram + x.faltaram)) * 1000) / 10
              : null,
          )}
          apoio={`${inteiro(x.faltaram)} ${t("faltaram")}`}
        />
        <Kpi
          rotulo={t("Conversão")}
          valor={pct(x.taxaDeConversao)}
          destaque
          apoio={t("Dos que compareceram, quantos já compraram")}
        />
      </GradeDeKpis>

      <Painel titulo={t("A agenda em números")} nota={t("Pela data do compromisso")}>
        <GradeDeNumeros
          itens={[
            { rotulo: t("Compareceram"), valor: inteiro(x.compareceram) },
            { rotulo: t("Faltaram"), valor: inteiro(x.faltaram) },
            { rotulo: t("Próximos"), valor: inteiro(x.proximos) },
            { rotulo: t("Cancelados"), valor: inteiro(x.cancelados) },
            { rotulo: t("Remarcados"), valor: inteiro(d.remarcados) },
            { rotulo: t("Sem desfecho"), valor: inteiro(x.semDesfecho) },
            { rotulo: t("Confirmaram pelo lembrete"), valor: inteiro(x.confirmaram) },
            { rotulo: t("Com oportunidade"), valor: inteiro(x.comOportunidade) },
          ]}
        />
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "Presença e falta são sempre declaradas por uma pessoa. Sem desfecho = já passou e ninguém declarou.",
          )}
        </p>
      </Painel>

      {d.porDia.length > 1 ? (
        <Painel titulo={t("Agenda por dia")} nota={t("Compare duas métricas")}>
          <GraficoComparativo
            dados={d.porDia.map((l) => ({ ...l, data: l.dia }))}
            metricas={[
              { id: "agendados", rotulo: t("Agendados"), formato: inteiro },
              { id: "compareceram", rotulo: t("Compareceram"), formato: inteiro },
              { id: "faltaram", rotulo: t("Faltaram"), formato: inteiro },
            ]}
            inicial={["agendados", "compareceram"]}
          />
        </Painel>
      ) : null}

      {tabela(t("Por atendente"), d.porAtendente, nomeDoAtendente)}
      {tabela(t("Por tipo de agendamento"), d.porTipo, nomeDoTipo)}
      {tabela(t("Por campanha"), d.porCampanha, nomeDaCampanha)}

      <Painel titulo={t("Dia a dia")}>
        {d.porDia.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("Nenhum compromisso no período.")}</p>
        ) : (
          <TabelaDeDados
            colunas={[
              { titulo: t("Dia") },
              { titulo: t("Agendados") },
              { titulo: t("Compareceram") },
              { titulo: t("Faltaram") },
            ]}
            linhas={d.porDia.map((l) => [
              l.dia.split("-").reverse().join("/"),
              inteiro(l.agendados),
              inteiro(l.compareceram),
              inteiro(l.faltaram),
            ])}
          />
        )}
      </Painel>
    </div>
  );
}
