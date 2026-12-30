"use client";

import { GradeDeKpis, Kpi, Painel, Variacao, brl, inteiro } from "@/components/dashboards/base";
import { FunilComTaxas, FunilEmColunas } from "@/components/dashboards/funil";
import { GraficoComparativo } from "@/components/dashboards/GraficoComparativo";
import {
  BarraDividida,
  COR_DO_GANHO,
  COR_DO_PARADO,
  COR_DO_PERDIDO,
  COR_EM_JOGO,
  SemDados,
  taxa,
} from "@/components/dashboards/comercial/graficos";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import { formatarMinutos } from "@/lib/dashboards/atendimento";
import { DIAS_PARA_PARADO } from "@/lib/dashboards/comercial";
import {
  diagnosticar,
  type AbaDoComercial,
  type Aviso,
} from "@/lib/dashboards/comercial-diagnostico";
import { CaretRight, CheckCircle, Warning, WarningCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const TOM: Record<Aviso["tom"], { rotulo: string; classe: string; icone: typeof Warning }> = {
  critico: {
    rotulo: "Urgente",
    classe: "text-red-600 dark:text-red-400",
    icone: WarningCircle,
  },
  atencao: { rotulo: "Atenção", classe: "text-amber-600 dark:text-amber-400", icone: Warning },
  bom: { rotulo: "Vai bem", classe: "text-green-600 dark:text-green-400", icone: CheckCircle },
};

/** A VISÃO DO GESTOR: os números que importam, o que fazer primeiro e o funil inteiro. */
export function AbaGeral({
  dados,
  abas,
  aoAbrir,
}: {
  dados: DadosDoComercial;
  /** As abas que esta pessoa vê: um aviso só leva a uma delas. */
  abas: readonly AbaDoComercial[];
  aoAbrir: (aba: AbaDoComercial) => void;
}) {
  const t = useT();
  const { atual: a, anterior: p } = dados;
  const avisos = diagnosticar(dados);
  const situacoes = [
    { rotulo: t("Compraram"), valor: a.vendas, cor: COR_DO_GANHO },
    { rotulo: t("Em andamento"), valor: a.andamento, cor: COR_EM_JOGO },
    { rotulo: t("Parados"), valor: a.parados, cor: COR_DO_PARADO },
    { rotulo: t("Perdidos"), valor: a.perdidos, cor: COR_DO_PERDIDO },
    { rotulo: t("Desqualificados"), valor: a.desqualificados, cor: "bg-muted-foreground/40" },
  ];
  return (
    <>
      <GradeDeKpis className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo={t("Leads que chegaram")}
          valor={inteiro(a.leads)}
          variacao={<Variacao atual={a.leads} anterior={p.leads} />}
          apoio={`${inteiro(a.abordados)} ${t("abordados")} · ${inteiro(a.leads - a.abordados)} ${t("sem abordagem")}`}
        />
        <Kpi
          rotulo={t("Tempo até abordar")}
          valor={formatarMinutos(a.tempoAteAbordar)}
          variacao={
            <Variacao atual={a.tempoAteAbordar} anterior={p.tempoAteAbordar} menorEMelhor />
          }
          apoio={`${taxa(a.abordadosEm5min)} ${t("em até 5 min")}`}
        />
        <Kpi
          rotulo={t("Taxa de resposta")}
          valor={taxa(a.taxaDeResposta)}
          variacao={<Variacao atual={a.taxaDeResposta} anterior={p.taxaDeResposta} />}
          apoio={`${inteiro(a.abordados - a.responderam)} ${t("abordados sem resposta")}`}
        />
        <Kpi
          rotulo={t("Taxa de agendamento")}
          valor={taxa(a.taxaDeAgendamento)}
          variacao={<Variacao atual={a.taxaDeAgendamento} anterior={p.taxaDeAgendamento} />}
          apoio={`${inteiro(a.agendaram)} ${t("de")} ${inteiro(a.responderam)} ${t("que responderam")}`}
        />
        <Kpi
          rotulo={t("Comparecimento")}
          valor={taxa(a.taxaDeComparecimento)}
          variacao={<Variacao atual={a.taxaDeComparecimento} anterior={p.taxaDeComparecimento} />}
          apoio={`${t("No-show")} ${taxa(a.taxaDeNoShow)} · ${inteiro(a.faltaram)} ${a.faltaram === 1 ? t("falta") : t("faltas")}`}
        />
        <Kpi
          rotulo={t("Fechamento")}
          valor={taxa(a.taxaDeFechamento)}
          destaque
          variacao={<Variacao atual={a.taxaDeFechamento} anterior={p.taxaDeFechamento} />}
          apoio={`${inteiro(a.vendasComReuniao)} ${t("de")} ${inteiro(a.compareceram)} ${t("que compareceram")}`}
        />
        <Kpi
          rotulo={t("Vendas destes leads")}
          valor={inteiro(a.vendas)}
          variacao={<Variacao atual={a.vendas} anterior={p.vendas} />}
          apoio={`${brl(a.valorVendido)} · ${t("ticket")} ${a.vendas > 0 ? brl(a.valorVendido / a.vendas) : "—"}`}
        />
        <Kpi
          rotulo={t("Dinheiro na mesa")}
          valor={brl(a.dinheiroNaMesa)}
          destaque
          variacao={<Variacao atual={a.dinheiroNaMesa} anterior={p.dinheiroNaMesa} menorEMelhor />}
          apoio={`${inteiro(a.perdidos)} ${t("perdidos")} + ${inteiro(a.parados)} ${t("parados")}`}
        />
      </GradeDeKpis>

      {avisos.length > 0 ? (
        <Painel titulo={t("O que fazer primeiro")} nota={t("Do mais urgente para o menos")}>
          <ul className="grid gap-2 lg:grid-cols-2">
            {avisos.map((x) => {
              const { rotulo, classe, icone: Icone } = TOM[x.tom];
              const corpo = (
                <>
                  <Icone
                    size={22}
                    weight="fill"
                    aria-hidden
                    className={cn("mt-0.5 shrink-0", classe)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-xs font-bold uppercase", classe)}>
                      {t(rotulo)}
                    </span>
                    <span className="block text-base font-semibold">{x.titulo}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{x.texto}</span>
                  </span>
                </>
              );
              const caixa = "flex h-full w-full items-start gap-3 rounded-2xl border p-4 text-left";
              return (
                <li key={x.id} className="min-w-0">
                  {abas.includes(x.aba) ? (
                    <button
                      type="button"
                      onClick={() => aoAbrir(x.aba)}
                      className={cn(
                        caixa,
                        "transition-colors hover:border-primary/50 hover:bg-secondary/50",
                      )}
                    >
                      {corpo}
                      <CaretRight
                        size={16}
                        aria-hidden
                        className="mt-1 shrink-0 text-muted-foreground"
                      />
                    </button>
                  ) : (
                    <div className={caixa}>{corpo}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Painel>
      ) : null}

      <Painel titulo={t("Funil completo")} nota={t("Leads que chegaram no período, até hoje")}>
        <FunilEmColunas
          classeDaGrade="grid-cols-2 md:grid-cols-3 lg:grid-cols-6"
          colunas={[
            {
              rotulo: t("Leads"),
              valor: inteiro(a.leads),
              itens: [
                { rotulo: t("Em andamento"), valor: inteiro(a.andamento) },
                { rotulo: t("Desqualificados"), valor: inteiro(a.desqualificados) },
              ],
            },
            {
              rotulo: t("Abordados"),
              valor: inteiro(a.abordados),
              itens: [
                { rotulo: t("Taxa de abordagem"), valor: taxa(a.taxaDeAbordagem) },
                { rotulo: t("Tempo até abordar"), valor: formatarMinutos(a.tempoAteAbordar) },
              ],
            },
            {
              rotulo: t("Responderam"),
              valor: inteiro(a.responderam),
              itens: [
                { rotulo: t("Taxa de resposta"), valor: taxa(a.taxaDeResposta) },
                { rotulo: t("Tempo até responder"), valor: formatarMinutos(a.tempoAteResposta) },
              ],
            },
            {
              rotulo: t("Agendaram"),
              valor: inteiro(a.agendaram),
              itens: [
                { rotulo: t("Dos que responderam"), valor: taxa(a.taxaDeAgendamento) },
                { rotulo: t("Do total de leads"), valor: taxa(a.agendamentoDoTotal) },
              ],
            },
            {
              rotulo: t("Compareceram"),
              valor: inteiro(a.compareceram),
              itens: [
                { rotulo: t("Comparecimento"), valor: taxa(a.taxaDeComparecimento) },
                { rotulo: t("No-show"), valor: taxa(a.taxaDeNoShow) },
              ],
            },
            {
              rotulo: t("Vendas"),
              valor: inteiro(a.vendas),
              itens: [
                { rotulo: t("Dos que compareceram"), valor: taxa(a.taxaDeFechamento) },
                { rotulo: t("Do total de leads"), valor: taxa(a.taxaDeVenda, 1) },
              ],
            },
          ]}
        />
      </Painel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-4">
          <Painel titulo={t("Volume diário")} nota={t("Compare duas métricas")}>
            <GraficoComparativo
              dados={dados.dias}
              metricas={[
                { id: "leads", rotulo: t("Leads"), formato: inteiro },
                { id: "abordados", rotulo: t("Abordados"), formato: inteiro },
                { id: "responderam", rotulo: t("Responderam"), formato: inteiro },
                { id: "agendaram", rotulo: t("Agendaram"), formato: inteiro },
                { id: "compareceram", rotulo: t("Compareceram"), formato: inteiro },
                { id: "tentativas", rotulo: t("Tentativas"), formato: inteiro },
                { id: "vendas", rotulo: t("Vendas fechadas"), formato: inteiro },
                { id: "faturado", rotulo: t("Faturamento fechado"), formato: brl },
              ]}
              inicial={["leads", "responderam"]}
            />
          </Painel>
          <Painel titulo={t("Onde estes leads estão hoje")}>
            {a.leads === 0 ? (
              <SemDados>{t("Nenhum lead chegou neste período com estes filtros.")}</SemDados>
            ) : (
              <div className="grid gap-4">
                <BarraDividida segmentos={situacoes} maximo={a.leads} alta />
                <ul className="grid gap-2 sm:grid-cols-2">
                  {situacoes.map((s) => (
                    <li key={s.rotulo} className="flex items-center gap-2 text-sm">
                      <span aria-hidden className={cn("size-2.5 rounded-[3px]", s.cor)} />
                      <span className="flex-1">{s.rotulo}</span>
                      <span className="font-bold tabular-nums">{inteiro(s.valor)}</span>
                      <span className="w-12 text-right text-muted-foreground tabular-nums">
                        {taxa((s.valor / a.leads) * 100)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-muted-foreground">
                  {t("Parado = em aberto, sem nada marcado e sem nenhum movimento há mais de")}{" "}
                  {DIAS_PARA_PARADO} {t("dias")}.
                </p>
              </div>
            )}
          </Painel>
        </div>
        <Painel titulo={t("Fluxo")} nota={t("Da chegada à venda")}>
          <FunilComTaxas
            etapas={[
              { rotulo: t("Leads"), valor: inteiro(a.leads) },
              { rotulo: t("Abordados"), valor: inteiro(a.abordados) },
              { rotulo: t("Responderam"), valor: inteiro(a.responderam) },
              { rotulo: t("Agendaram"), valor: inteiro(a.agendaram) },
              { rotulo: t("Compareceram"), valor: inteiro(a.compareceram) },
              { rotulo: t("Vendas"), valor: inteiro(a.vendas) },
            ]}
            taxas={[
              {
                rotulo: t("Abordagem"),
                valor: taxa(a.taxaDeAbordagem),
                detalhe: t("abordados ÷ leads"),
              },
              {
                rotulo: t("Resposta"),
                valor: taxa(a.taxaDeResposta),
                detalhe: t("responderam ÷ abordados"),
              },
              {
                rotulo: t("Agendamento"),
                valor: taxa(a.taxaDeAgendamento),
                detalhe: t("agendaram ÷ responderam"),
              },
              {
                rotulo: t("Comparecimento"),
                valor: taxa(a.taxaDeComparecimento),
                detalhe: t("vieram ÷ (vieram + faltaram)"),
              },
              {
                rotulo: t("Fechamento"),
                valor: taxa(a.taxaDeFechamento),
                detalhe: t("compraram ÷ compareceram"),
              },
            ]}
          />
        </Painel>
      </div>
    </>
  );
}
