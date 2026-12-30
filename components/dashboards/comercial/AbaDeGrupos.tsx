"use client";

import { Painel, TabelaDeDados, brl, inteiro } from "@/components/dashboards/base";
import {
  COR_DO_GANHO,
  COR_DO_PARADO,
  COR_DO_PERDIDO,
  COR_EM_JOGO,
  Legenda,
  LinhasDeBarra,
  SemDados,
  taxa,
} from "@/components/dashboards/comercial/graficos";
import type { LinhaDeGrupo } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import { formatarMinutos } from "@/lib/dashboards/atendimento";

/** Quantas linhas o gráfico mostra; a tabela traz todas. */
const NO_GRAFICO = 8;

/** Comparar pessoas ou campanhas com a mesma régua: o destino dos leads e as taxas de cada uma. */
export function AbaDeGrupos({
  linhas,
  coluna,
  titulo,
}: {
  linhas: readonly LinhaDeGrupo[];
  coluna: string;
  titulo: string;
}) {
  const t = useT();
  if (linhas.length === 0) {
    return (
      <Painel titulo={titulo}>
        <SemDados>{t("Nenhum lead nem venda neste período com estes filtros.")}</SemDados>
      </Painel>
    );
  }
  const comLeads = linhas.filter((l) => l.leads > 0).sort((a, b) => b.leads - a.leads);
  return (
    <>
      <Painel titulo={t("O destino dos leads")} nota={titulo}>
        <div className="grid gap-4">
          <Legenda
            itens={[
              { rotulo: t("Compraram"), cor: COR_DO_GANHO },
              { rotulo: t("Em andamento"), cor: COR_EM_JOGO },
              { rotulo: t("Parados"), cor: COR_DO_PARADO },
              { rotulo: t("Perdidos"), cor: COR_DO_PERDIDO },
              { rotulo: t("Desqualificados"), cor: "bg-muted-foreground/40" },
            ]}
          />
          <LinhasDeBarra
            linhas={comLeads.slice(0, NO_GRAFICO).map((l) => ({
              id: l.id,
              rotulo: l.nome,
              valor: `${inteiro(l.leads)} ${t("leads")}`,
              detalhe: `${taxa(l.taxaDeResposta)} ${t("respondem")} · ${taxa(l.taxaDeVenda, 1)} ${t("compram")} · ${brl(l.dinheiroNaMesa)} ${t("na mesa")}`,
              segmentos: [
                { rotulo: t("Compraram"), valor: l.vendas, cor: COR_DO_GANHO },
                { rotulo: t("Em andamento"), valor: l.andamento, cor: COR_EM_JOGO },
                { rotulo: t("Parados"), valor: l.parados, cor: COR_DO_PARADO },
                { rotulo: t("Perdidos"), valor: l.perdidos, cor: COR_DO_PERDIDO },
                {
                  rotulo: t("Desqualificados"),
                  valor: l.desqualificados,
                  cor: "bg-muted-foreground/40",
                },
              ],
            }))}
          />
        </div>
      </Painel>
      <Painel titulo={titulo} nota={t("Vendas e faturado: fechados no período")}>
        <TabelaDeDados
          colunas={[
            { titulo: coluna },
            { titulo: t("Leads") },
            { titulo: t("Tempo até abordar") },
            { titulo: t("Tentativas") },
            { titulo: t("Responderam") },
            { titulo: t("Agendaram") },
            { titulo: t("Comparecimento") },
            { titulo: t("Fechamento") },
            { titulo: t("Vendas") },
            { titulo: t("Faturado") },
            { titulo: t("Na mesa") },
          ]}
          linhas={linhas.map((l) => [
            <span key="nome" className="block max-w-64 truncate font-medium" title={l.nome}>
              {l.nome}
            </span>,
            inteiro(l.leads),
            formatarMinutos(l.tempoAteAbordar),
            l.tentativasPorLead === null
              ? "—"
              : `${l.tentativasPorLead.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${t("por lead")}`,
            taxa(l.taxaDeResposta),
            taxa(l.taxaDeAgendamento),
            taxa(l.taxaDeComparecimento),
            taxa(l.taxaDeFechamento),
            inteiro(l.vendasFechadas),
            brl(l.faturado),
            brl(l.dinheiroNaMesa),
          ])}
        />
      </Painel>
    </>
  );
}
