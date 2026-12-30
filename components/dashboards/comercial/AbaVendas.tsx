"use client";

import { FechamentoDoPeriodo } from "@/components/dashboards/FechamentoDoPeriodo";
import { GraficoComparativo } from "@/components/dashboards/GraficoComparativo";
import { GradeDeKpis, Kpi, Painel, Variacao, brl, inteiro } from "@/components/dashboards/base";
import {
  COR_DO_PERDIDO,
  LinhasDeBarra,
  SemDados,
  taxa,
} from "@/components/dashboards/comercial/graficos";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import { rotuloDoMotivoDePerda } from "@/lib/schemas/leads";

const dias = (v: number | null) => {
  if (v === null) return "—";
  if (v < 1) return "menos de 1 dia";
  const n = Math.round(v);
  return `${inteiro(n)} ${n === 1 ? "dia" : "dias"}`;
};

/** AS VENDAS: o que foi fechado no período (não importa quando o lead chegou) e por que se perde. */
export function AbaVendas({ dados }: { dados: DadosDoComercial }) {
  const t = useT();
  const { vendas: v, atual: a, anterior: p } = dados;
  const f = v.fechamento;
  return (
    <>
      <GradeDeKpis className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3">
        <Kpi
          rotulo={t("Faturamento fechado")}
          valor={brl(f.fechado)}
          destaque
          variacao={<Variacao atual={f.fechado} anterior={v.anterior.fechado} />}
          apoio={`${t("Recebido até hoje")} ${brl(f.recebido)}`}
        />
        <Kpi
          rotulo={t("Vendas fechadas")}
          valor={inteiro(f.vendas)}
          variacao={<Variacao atual={f.vendas} anterior={v.anterior.vendas} />}
          apoio={t("Pela data do fechamento")}
        />
        <Kpi
          rotulo={t("Ticket médio")}
          valor={brl(f.ticketMedio)}
          variacao={<Variacao atual={f.ticketMedio} anterior={v.anterior.ticketMedio} />}
          apoio={t("Faturamento fechado ÷ vendas")}
        />
        <Kpi
          rotulo={t("Ciclo de venda")}
          valor={dias(v.cicloMediano)}
          variacao={<Variacao atual={v.cicloMediano} anterior={v.cicloAnterior} menorEMelhor />}
          apoio={`${t("Da chegada ao fechamento")} · ${t("média")} ${dias(v.cicloMedio)}`}
        />
        <Kpi
          rotulo={t("Taxa de fechamento")}
          valor={taxa(a.taxaDeFechamento)}
          variacao={<Variacao atual={a.taxaDeFechamento} anterior={p.taxaDeFechamento} />}
          apoio={`${inteiro(a.vendasComReuniao)} ${t("de")} ${inteiro(a.compareceram)} ${t("que compareceram")}`}
        />
        <Kpi
          rotulo={t("Leads que viram venda")}
          valor={taxa(a.taxaDeVenda, 1)}
          variacao={<Variacao atual={a.taxaDeVenda} anterior={p.taxaDeVenda} />}
          apoio={`${inteiro(a.vendas)} ${t("de")} ${inteiro(a.leads)} ${t("que chegaram no período")}`}
        />
      </GradeDeKpis>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Painel titulo={t("Vendas por dia")} nota={t("Compare duas métricas")}>
          <GraficoComparativo
            dados={dados.dias}
            metricas={[
              { id: "faturado", rotulo: t("Faturamento fechado"), formato: brl },
              { id: "vendas", rotulo: t("Vendas"), formato: inteiro },
              { id: "leads", rotulo: t("Leads"), formato: inteiro },
              { id: "compareceram", rotulo: t("Compareceram"), formato: inteiro },
            ]}
            inicial={["faturado", "vendas"]}
          />
        </Painel>
        <Painel titulo={t("Por que se perde")} nota={t("Leads marcados como perdidos")}>
          {dados.motivos.length === 0 ? (
            <SemDados>{t("Nenhum lead deste período foi marcado como perdido.")}</SemDados>
          ) : (
            <LinhasDeBarra
              linhas={dados.motivos.slice(0, 8).map((m) => ({
                id: m.motivo,
                rotulo: rotuloDoMotivoDePerda(m.motivo),
                valor: inteiro(m.leads),
                detalhe: `${taxa((m.leads / Math.max(1, a.perdidos)) * 100)} ${t("das perdas")} · ${brl(m.valor)}`,
                segmentos: [{ rotulo: t("Perdidos"), valor: m.leads, cor: COR_DO_PERDIDO }],
              }))}
            />
          )}
        </Painel>
      </div>

      <FechamentoDoPeriodo dados={f} />
    </>
  );
}
