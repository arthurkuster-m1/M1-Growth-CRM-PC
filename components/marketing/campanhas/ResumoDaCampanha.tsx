"use client";

import { GrupoDeNumeros, NumeroQueCabe } from "@/components/ui/NumeroQueCabe";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";

import { FunilEmColunas } from "@/components/dashboards/funil";
import { rotuloDaMetrica, textoDoEstado } from "@/components/marketing/campanhas/rotulos";
import { useT } from "@/hooks/i18n/useT";
import type { CampanhaDeDemanda } from "@/lib/marketing/campanhas";
import {
  METRICAS_DO_CANAL,
  resumoDaCampanha,
  somaDoExtra,
  type Alerta,
  type DiaDaCampanha,
} from "@/lib/marketing/campanhas-resumo";
import { moedaDoNumero } from "@/lib/marketing/produtos-csv";
import { agregadoDoDia, somarAgregados } from "@/lib/marketing/colunas-de-resultado";
import {
  Funnel,
  Hourglass,
  Info,
  Check,
  CheckCircle,
  Copy,
  CurrencyDollar,
  Target,
  TrendUp,
  Users,
  Wallet,
  Warning,
} from "@/lib/ui/icons";
import {
  Indicador,
  SecaoDeDetalhe,
  type TomVisual,
} from "@/components/marketing/campanhas/visual/Pecas";
import { cn } from "@/lib/utils";

const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
const decimal = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

type Tom = "blue" | "violet" | "green" | "amber" | "rose" | "slate";

const TOM_VISUAL: Record<Tom, TomVisual> = {
  blue: "blue",
  violet: "violet",
  green: "emerald",
  amber: "amber",
  rose: "rose",
  slate: "slate",
};
const FUNDO: Record<Tom, string> = {
  blue: "bg-blue-500/8",
  violet: "bg-violet-500/8",
  green: "bg-emerald-500/8",
  amber: "bg-amber-500/10",
  rose: "bg-rose-500/8",
  slate: "bg-secondary/60",
};
const BARRA: Record<Tom, string> = {
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-500",
};

function Numero({
  rotulo,
  valor,
  destaque,
  tom,
  fundo,
}: {
  rotulo: string;
  valor: string | null;
  destaque?: boolean;
  tom?: "bom" | "ruim";
  fundo?: Tom;
}) {
  return (
    <div className={cn("min-w-0 rounded-xl px-3 py-2", FUNDO[fundo ?? "slate"])}>
      <p className="truncate text-xs text-muted-foreground">{rotulo}</p>
      <p
        className={cn(
          "mt-0.5 font-semibold tabular-nums",
          destaque ? "text-2xl" : "text-lg",
          tom === "bom" && "text-success-fg",
          tom === "ruim" && "text-error-fg",
          valor === null && "text-muted-foreground",
        )}
      >
        <NumeroQueCabe>{valor ?? "—"}</NumeroQueCabe>
      </p>
    </div>
  );
}

/** Uma barra de progresso com legenda e porcentagem. */
function Barra({
  rotulo,
  detalhe,
  porcentagem,
  tom,
}: {
  rotulo: string;
  detalhe?: string;
  porcentagem: number | null;
  tom: Tom;
}) {
  const p = porcentagem === null ? 0 : Math.max(0, Math.min(100, porcentagem));
  return (
    <div className="col-span-full grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium">{rotulo}</span>
        <span className="text-muted-foreground tabular-nums">
          {detalhe ? `${detalhe} · ` : ""}
          <strong className="text-foreground">
            {porcentagem === null ? "—" : pct(porcentagem)}
          </strong>
        </span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-valuenow={Math.round(p)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={rotulo}
      >
        <div
          className={cn("h-full rounded-full transition-all", BARRA[tom])}
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}

/** Uma seção da Visão geral que ABRE E FECHA (lembra o que a pessoa abriu neste navegador). */
function SecaoRecolhivel({
  titulo,
  nota,
  resumo,
  icone,
  tom = "slate",
  abertaPorPadrao,
  children,
}: {
  titulo: string;
  nota?: string;
  resumo?: ReactNode;
  icone: ComponentProps<typeof SecaoDeDetalhe>["icone"];
  tom?: TomVisual;
  abertaPorPadrao?: boolean;
  children: ReactNode;
}) {
  return (
    <SecaoDeDetalhe
      titulo={titulo}
      nota={nota}
      resumo={resumo}
      icone={icone}
      tom={tom}
      abertaPorPadrao={abertaPorPadrao}
    >
      {children}
    </SecaoDeDetalhe>
  );
}

function Cartao({
  titulo,
  children,
  icone,
  tom = "slate",
}: {
  titulo: string;
  children: ReactNode;
  icone: ComponentProps<typeof SecaoDeDetalhe>["icone"];
  tom?: Tom;
}) {
  return (
    <SecaoRecolhivel titulo={titulo} icone={icone} tom={TOM_VISUAL[tom]}>
      <GrupoDeNumeros>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>
      </GrupoDeNumeros>
    </SecaoRecolhivel>
  );
}

function textoDoAlerta(t: (s: string) => string, a: Alerta): string {
  switch (a.codigo) {
    case "sem_periodo":
      return t("Defina início e fim da campanha para ver o pace de gastos e de leads.");
    case "orcamento_estourado":
      return t("O investido passou do orçamento líquido da campanha.");
    case "aumentar_orcamento":
      return `${t("Aumentar o orçamento diário para")} ${moedaDoNumero(a.valor ?? 0)}.`;
    case "testar_criativos":
      return t("Testar novos criativos: o CTR está baixo.");
    case "conexao_da_lp":
      return t("Verificar a conexão da LP: muita gente clica e não carrega a página.");
    case "verificar_lp":
      return t("Verificar a LP: poucas visitas viram lead.");
    case "cpl_acima_da_meta":
      return t("O CPL está acima da meta.");
    case "leads_atrasados":
      return `${t("Leads atrasados em relação à meta de hoje:")} ${inteiro(a.valor ?? 0)}.`;
    case "leads_fora_do_periodo":
      return `${inteiro(a.valor ?? 0)} ${t("leads entraram fora do período da campanha (antes do início ou depois do fim) e já estão somados nos totais.")}`;
    case "no_ritmo":
      return t("Tudo no ritmo: nenhum alerta por enquanto.");
  }
}

/**
 * O RESUMO da campanha: a parte de cima da planilha — período, investimento, metas de leads,
 * pace de gastos, funil completo e o que fazer agora. Recalcula a cada dia digitado.
 */
export function ResumoDaCampanha({
  c,
  dias,
  hoje,
  coorte,
  podeEditar,
  aoGravarComentarios,
}: {
  c: CampanhaDeDemanda;
  dias: DiaDaCampanha[];
  hoje: string;
  /** A agência edita os comentários aqui mesmo; o cliente só lê. */
  podeEditar: boolean;
  aoGravarComentarios: (comentarios: string) => void;
  /** O funil dos leads que entraram na campanha (agendaram, fizeram a reunião, compraram). */
  coorte: {
    leads: number;
    agendados: number;
    feitas: number;
    vendas: number;
    faturamento: number;
  } | null;
}) {
  const t = useT();
  const r = resumoDaCampanha(c, dias, hoje);
  // O que o CRM sabe do período inteiro (vendas, total, reuniões): os blocos de Venda e Reunião.
  const totalCrm = somarAgregados(dias.map(agregadoDoDia));
  const funilCrm = coorte ?? {
    leads: r.funil.leads,
    agendados: 0,
    feitas: 0,
    vendas: 0,
    faturamento: 0,
  };
  const comReunioes = funilCrm.agendados > 0 || funilCrm.feitas > 0;
  const dinheiro = (n: number | null) => (n === null ? null : moedaDoNumero(n));
  const trafego = c.channel === "trafego_pago";
  const progresso = r.periodo ? (r.periodo.passados / r.periodo.totais) * 100 : null;
  const adiant = r.metas.adiantamento;
  const progressoLeads =
    r.metas.metaDeLeads && r.metas.metaDeLeads > 0
      ? (r.metas.captados / r.metas.metaDeLeads) * 100
      : null;
  const orcamentoGasto =
    r.investimentoLiquido !== null && r.investimentoLiquido > 0
      ? (r.funil.investido / r.investimentoLiquido) * 100
      : null;
  const ajuste = r.pace.ajusteDiario;
  // Menos de 5% de diferença é "no ritmo"; acima disso, quanto gastar a mais ou a menos por dia.
  const noRitmo =
    ajuste !== null &&
    r.pace.ideal !== null &&
    Math.abs(ajuste) <= Math.max(r.pace.ideal * 0.05, 0.5);

  return (
    <div className="grid grid-cols-1 gap-3">
      <section aria-label={t("Status atual")} className="grid grid-cols-1 gap-3">
        <h2 className="text-base font-semibold">{t("Status atual")}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Indicador
            icone={Users}
            tom="blue"
            rotulo={t("Leads")}
            valor={inteiro(r.funil.leads)}
            progresso={progressoLeads}
            detalhe={
              r.metas.metaDeLeads === null
                ? t("Sem meta de leads")
                : `${t("Meta")}: ${inteiro(r.metas.metaDeLeads)}`
            }
          />
          <Indicador
            icone={CurrencyDollar}
            tom="emerald"
            rotulo={t("Investido")}
            valor={moedaDoNumero(r.funil.investido)}
            progresso={orcamentoGasto}
            situacao={orcamentoGasto !== null && orcamentoGasto > 100 ? "ruim" : null}
            detalhe={
              r.investimentoLiquido === null
                ? t("Sem orçamento definido")
                : `${t("Orçamento líquido")}: ${moedaDoNumero(r.investimentoLiquido)}`
            }
          />
          <Indicador
            icone={Target}
            tom="amber"
            rotulo={t("CPL")}
            valor={dinheiro(r.funil.cpl) ?? "—"}
            situacao={
              r.funil.cpl !== null && r.metas.metaDeCpl !== null
                ? r.funil.cpl <= r.metas.metaDeCpl
                  ? "bom"
                  : "ruim"
                : null
            }
            detalhe={
              r.metas.metaDeCpl === null
                ? t("Sem meta de CPL")
                : `${t("Meta")}: ${moedaDoNumero(r.metas.metaDeCpl)}`
            }
          />
          <Indicador
            icone={TrendUp}
            tom="violet"
            rotulo={t("Vendas")}
            valor={inteiro(funilCrm.vendas)}
            detalhe={`${t("Faturamento")}: ${moedaDoNumero(funilCrm.faturamento)}`}
          />
          <Indicador
            icone={Hourglass}
            tom="rose"
            rotulo={r.periodo?.mensal ? t("Dias do mês") : t("Dias restantes")}
            valor={r.periodo ? inteiro(r.periodo.restantes) : "—"}
            progresso={progresso}
            detalhe={
              r.periodo
                ? `${inteiro(r.periodo.passados)} ${t("de")} ${inteiro(r.periodo.totais)} ${t("dias")}`
                : t("Defina o período no Cadastro")
            }
          />
        </div>
        <CamposDoStatus
          c={c}
          podeEditar={podeEditar}
          aoGravarComentarios={aoGravarComentarios}
          textoDoEstado={textoDoEstado(t, c.estado)}
        />
      </section>

      {trafego ? (
        <SecaoRecolhivel
          titulo={t("Funil completo")}
          nota={t("Na ordem em que acontece")}
          icone={Funnel}
          tom="violet"
          abertaPorPadrao
        >
          <FunilEmColunas
            colunas={[
              {
                rotulo: t("Impressões"),
                valor: inteiro(r.funil.impressoes),
                itens: [
                  {
                    rotulo: t("Frequência"),
                    valor:
                      r.funil.alcance > 0
                        ? (r.funil.impressoes / r.funil.alcance).toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        : "—",
                  },
                  { rotulo: t("CPM"), valor: dinheiro(r.funil.cpm) ?? "—" },
                ],
              },
              {
                rotulo: t("Cliques no link"),
                valor: inteiro(r.funil.cliques),
                itens: [
                  { rotulo: t("CPC"), valor: dinheiro(r.funil.cpc) ?? "—" },
                  { rotulo: t("CTR"), valor: r.funil.ctr === null ? "—" : pct(r.funil.ctr) },
                ],
              },
              {
                rotulo: t("Visitas à LP"),
                valor: inteiro(r.funil.visitas),
                itens: [
                  { rotulo: t("Custo por visita"), valor: dinheiro(r.funil.custoPorVisita) ?? "—" },
                  {
                    rotulo: t("Connect rate"),
                    valor: r.funil.connectionRate === null ? "—" : pct(r.funil.connectionRate),
                  },
                ],
              },
              {
                rotulo: t("Leads"),
                valor: inteiro(r.funil.leads),
                itens: [
                  { rotulo: t("CPL"), valor: dinheiro(r.funil.cpl) ?? "—" },
                  {
                    rotulo: t("Conversão da LP"),
                    valor: r.funil.conversaoDaLp === null ? "—" : pct(r.funil.conversaoDaLp),
                  },
                ],
              },
              ...(comReunioes
                ? [
                    {
                      rotulo: t("Reuniões agendadas"),
                      valor: inteiro(funilCrm.agendados),
                      itens: [
                        {
                          rotulo: t("Custo por agendamento"),
                          valor:
                            funilCrm.agendados > 0 && r.funil.investido > 0
                              ? moedaDoNumero(r.funil.investido / funilCrm.agendados)
                              : "—",
                        },
                        {
                          rotulo: t("Taxa de agendamento"),
                          valor:
                            funilCrm.leads > 0
                              ? pct((funilCrm.agendados / funilCrm.leads) * 100)
                              : "—",
                        },
                      ],
                    },
                    {
                      rotulo: t("Reuniões feitas"),
                      valor: inteiro(funilCrm.feitas),
                      itens: [
                        {
                          rotulo: t("Custo por reunião"),
                          valor:
                            funilCrm.feitas > 0 && r.funil.investido > 0
                              ? moedaDoNumero(r.funil.investido / funilCrm.feitas)
                              : "—",
                        },
                        {
                          rotulo: t("Taxa de comparecimento"),
                          valor:
                            funilCrm.agendados > 0
                              ? pct((funilCrm.feitas / funilCrm.agendados) * 100)
                              : "—",
                        },
                      ],
                    },
                  ]
                : []),
              {
                rotulo: t("Vendas"),
                valor: inteiro(funilCrm.vendas),
                itens: [
                  {
                    rotulo: t("Total de vendas"),
                    valor: moedaDoNumero(funilCrm.faturamento),
                  },
                  {
                    rotulo: t("CAC"),
                    valor:
                      funilCrm.vendas > 0 && r.funil.investido > 0
                        ? moedaDoNumero(r.funil.investido / funilCrm.vendas)
                        : "—",
                  },
                  {
                    rotulo: t("Conversão dos leads"),
                    valor: funilCrm.leads > 0 ? pct((funilCrm.vendas / funilCrm.leads) * 100) : "—",
                  },
                ],
              },
            ]}
          />
        </SecaoRecolhivel>
      ) : (
        <FunilDoCanal c={c} dias={dias} leads={r.funil.leads} investido={r.funil.investido} />
      )}
      {r.alertas.length > 0 ? (
        <section
          aria-label={t("O que fazer agora")}
          className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {t("O que fazer agora")}
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {r.alertas.length} {r.alertas.length === 1 ? t("ponto") : t("pontos")}
            </span>
          </h2>
          <ul className="grid grid-cols-1 gap-2">
            {r.alertas.map((a) => (
              <li
                key={a.codigo}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm",
                  a.nivel === "atencao" && "bg-warning-bg text-warning-fg",
                  a.nivel === "ok" && "bg-success-bg text-success-fg",
                  a.nivel === "info" && "bg-secondary text-foreground",
                )}
              >
                {a.nivel === "atencao" ? (
                  <Warning size={18} weight="duotone" aria-hidden className="mt-0.5 shrink-0" />
                ) : a.nivel === "ok" ? (
                  <CheckCircle size={18} weight="duotone" aria-hidden className="mt-0.5 shrink-0" />
                ) : (
                  <Info size={18} weight="duotone" aria-hidden className="mt-0.5 shrink-0" />
                )}
                <span>{textoDoAlerta(t, a)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {trafego ? (
        <SecaoRecolhivel
          titulo={t("Metas de leads")}
          icone={Target}
          tom="blue"
          abertaPorPadrao
          resumo={
            <Barra
              rotulo={t("Leads captados da meta")}
              detalhe={
                r.metas.metaDeLeads === null
                  ? undefined
                  : `${inteiro(r.metas.captados)} / ${inteiro(r.metas.metaDeLeads)}`
              }
              porcentagem={progressoLeads}
              tom="blue"
            />
          }
        >
          <div className="grid gap-4">
            <FunilEmColunas
              colunas={[
                {
                  rotulo: t("Meta de leads até ontem"),
                  valor: r.metas.metaParaHoje === null ? "—" : inteiro(r.metas.metaParaHoje),
                  itens: [
                    { rotulo: t("Leads captados"), valor: inteiro(r.metas.captados) },
                    {
                      rotulo: t("Quantos faltam"),
                      valor:
                        r.metas.adiantamento === null
                          ? "—"
                          : inteiro(Math.max(0, -r.metas.adiantamento)),
                    },
                  ],
                },
                {
                  rotulo: t("Meta de CPL"),
                  valor: dinheiro(r.metas.metaDeCpl) ?? "—",
                  itens: [
                    {
                      rotulo: t("CPL atual"),
                      valor: (
                        <span
                          className={cn(
                            r.funil.cpl !== null &&
                              r.metas.metaDeCpl !== null &&
                              (r.funil.cpl <= r.metas.metaDeCpl
                                ? "text-success-fg"
                                : "text-error-fg"),
                          )}
                        >
                          {dinheiro(r.funil.cpl) ?? "—"}
                        </span>
                      ),
                    },
                    {
                      rotulo: t("CPL necessário"),
                      valor: dinheiro(r.metas.cplNecessario) ?? "—",
                    },
                  ],
                },
                {
                  rotulo: t("Meta de leads por dia"),
                  valor: r.metas.porDia === null ? "—" : decimal(r.metas.porDia),
                  itens: [
                    {
                      rotulo: t("Leads por dia"),
                      valor: (
                        <span
                          className={cn(
                            r.metas.mediaPorDia !== null &&
                              r.metas.porDia !== null &&
                              (r.metas.mediaPorDia >= r.metas.porDia
                                ? "text-success-fg"
                                : "text-error-fg"),
                          )}
                        >
                          {r.metas.mediaPorDia === null ? "—" : decimal(r.metas.mediaPorDia)}
                        </span>
                      ),
                    },
                    {
                      rotulo: t("Nova meta por dia"),
                      valor:
                        r.metas.novaMetaDiaria === null ? "—" : decimal(r.metas.novaMetaDiaria),
                    },
                  ],
                },
                {
                  rotulo: r.periodo?.mensal
                    ? r.periodo.fracao < 1
                      ? `${t("Meta de leads do mês")} (${r.periodo.totais}/${r.periodo.diasDoMes} ${t("dias")})`
                      : t("Meta de leads do mês")
                    : t("Meta de leads da campanha"),
                  valor: r.metas.metaDeLeads === null ? "—" : inteiro(r.metas.metaDeLeads),
                  itens: [
                    {
                      rotulo: t("Previsão de leads"),
                      valor: r.metas.previsaoTotal === null ? "—" : inteiro(r.metas.previsaoTotal),
                    },
                    {
                      rotulo: t("Meta × previsão"),
                      valor:
                        r.metas.diferencaDaPrevisao === null ? (
                          "—"
                        ) : (
                          <span
                            className={
                              r.metas.diferencaDaPrevisao >= 0 ? "text-success-fg" : "text-error-fg"
                            }
                          >
                            {r.metas.diferencaDaPrevisao >= 0 ? "+" : "−"}
                            {inteiro(Math.abs(r.metas.diferencaDaPrevisao))}
                          </span>
                        ),
                    },
                  ],
                },
              ]}
            />
            <p className="text-xs text-muted-foreground">
              {t("Previsão = leads captados + verba restante ÷ CPL médio dos 3 últimos dias.")}
            </p>
          </div>
        </SecaoRecolhivel>
      ) : null}

      {r.hojeAberto ? (
        <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
          {t("Hoje ainda está em andamento: os ritmos de leads e de gasto contam só até ontem.")}
        </p>
      ) : null}

      <SecaoRecolhivel
        titulo={t("Pace de gastos")}
        icone={Wallet}
        tom="emerald"
        resumo={
          <Barra
            rotulo={t("Orçamento já gasto")}
            detalhe={
              r.investimentoLiquido === null
                ? undefined
                : `${moedaDoNumero(r.funil.investido)} / ${moedaDoNumero(r.investimentoLiquido)}`
            }
            porcentagem={orcamentoGasto}
            tom={orcamentoGasto !== null && orcamentoGasto > 100 ? "rose" : "green"}
          />
        }
      >
        <div className="grid gap-4">
          <FunilEmColunas
            colunas={[
              {
                rotulo: t("Investimento bruto"),
                valor: dinheiro(r.investimentoBruto) ?? "—",
                itens: [
                  {
                    rotulo: t("Investimento líquido"),
                    valor: dinheiro(r.investimentoLiquido) ?? "—",
                  },
                  { rotulo: t("Valor investido"), valor: moedaDoNumero(r.funil.investido) },
                ],
              },
              {
                rotulo: t("Verba restante"),
                valor: dinheiro(r.valorRestante) ?? "—",
                itens: [
                  {
                    rotulo: t("Valor diário atual"),
                    valor: dinheiro(r.pace.atualUltimosDias) ?? "—",
                  },
                  { rotulo: t("Valor diário ideal"), valor: dinheiro(r.pace.ideal) ?? "—" },
                ],
              },
            ]}
          />
          {ajuste !== null ? (
            <p
              className={cn(
                "rounded-xl px-3 py-2 text-sm font-medium",
                noRitmo
                  ? "bg-success-bg text-success-fg"
                  : ajuste > 0
                    ? "bg-warning-bg text-warning-fg"
                    : "bg-secondary text-foreground",
              )}
            >
              {noRitmo
                ? t("No ritmo: o gasto diário atual está igual ao ideal.")
                : ajuste > 0
                  ? `${t("Gastar")} ${moedaDoNumero(ajuste)} ${t("a mais por dia para fechar o orçamento.")}`
                  : `${t("Gastar")} ${moedaDoNumero(Math.abs(ajuste))} ${t("a menos por dia para não estourar o orçamento.")}`}
            </p>
          ) : null}
        </div>
      </SecaoRecolhivel>

      <Cartao titulo={t("Dias")} icone={Hourglass} tom="violet">
        <Barra
          rotulo={
            r.periodo?.mensal
              ? t("Tempo do mês da campanha que já passou")
              : t("Tempo da campanha que já passou")
          }
          detalhe={
            r.periodo ? `${inteiro(r.periodo.passados)} / ${inteiro(r.periodo.totais)}` : undefined
          }
          porcentagem={progresso}
          tom="violet"
        />
        <Numero
          rotulo={t("Dias totais")}
          valor={r.periodo ? inteiro(r.periodo.totais) : null}
          fundo="violet"
        />
        <Numero
          rotulo={t("Dias passados")}
          valor={r.periodo ? inteiro(r.periodo.passados) : null}
          fundo="violet"
        />
        <Numero
          rotulo={t("Dias restantes")}
          valor={r.periodo ? inteiro(r.periodo.restantes) : null}
          fundo="violet"
        />
      </Cartao>
    </div>
  );
}

/** Uma nota da campanha como a tabela mostra: "dd/mm | texto". */
const notaEmLinha = (n: { data: string; texto: string } | null | undefined) =>
  n ? `${n.data.slice(5).split("-").reverse().join("/")} | ${n.texto}` : "—";

/** Comentários: um texto que grava ao sair do campo, só se mudou. */
function ComentariosEditaveis({
  valor,
  aoGravar,
}: {
  valor: string;
  aoGravar: (v: string) => void;
}) {
  const t = useT();
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  return (
    <textarea
      value={v}
      rows={2}
      maxLength={4000}
      aria-label={t("Comentários")}
      placeholder={t("Escreva um comentário sobre a campanha…")}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== valor && aoGravar(v)}
      className="min-h-16 w-full resize-y rounded-xl border bg-background px-3 py-2 text-sm outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
    />
  );
}

/**
 * As informações da TABELA de campanhas, no topo da Visão geral: o estado atual (com botão de copiar),
 * os comentários (editáveis) e as últimas notas de análise, planejamento e otimização.
 */
function CamposDoStatus({
  c,
  podeEditar,
  aoGravarComentarios,
  textoDoEstado: estado,
}: {
  c: CampanhaDeDemanda;
  podeEditar: boolean;
  aoGravarComentarios: (comentarios: string) => void;
  textoDoEstado: string;
}) {
  const t = useT();
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(estado);
      setCopiado(true);
      toast.success(t("Estado atual copiado."));
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error(t("Não consegui copiar. Selecione o texto e copie à mão."));
    }
  }
  const linha = "grid gap-1.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-start sm:gap-4";
  const rotulo = "pt-1.5 text-sm font-medium text-muted-foreground";
  return (
    <section
      aria-label={t("Informações da campanha")}
      className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className={linha}>
        <p className={rotulo}>{t("Estado atual")}</p>
        <div className="flex min-w-0 items-start gap-2">
          <p className="min-w-0 flex-1 rounded-xl bg-secondary/60 px-3 py-2 text-sm tabular-nums">
            {estado}
          </p>
          <button
            type="button"
            onClick={() => void copiar()}
            disabled={estado === "—"}
            aria-label={t("Copiar o estado atual")}
            title={t("Copiar o estado atual")}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium hover:bg-secondary disabled:opacity-40"
          >
            {copiado ? (
              <Check size={14} weight="bold" aria-hidden />
            ) : (
              <Copy size={14} aria-hidden />
            )}
            {copiado ? t("Copiado") : t("Copiar")}
          </button>
        </div>
      </div>

      <div className={linha}>
        <p className={rotulo}>{t("Comentários")}</p>
        {podeEditar ? (
          <ComentariosEditaveis valor={c.comments ?? ""} aoGravar={aoGravarComentarios} />
        ) : (
          <p className="rounded-xl bg-secondary/60 px-3 py-2 text-sm whitespace-pre-line">
            {c.comments?.trim() || "—"}
          </p>
        )}
      </div>

      {podeEditar ? (
        <>
          <div className={linha}>
            <p className={rotulo}>{t("Última análise")}</p>
            <p className="rounded-xl bg-secondary/60 px-3 py-2 text-sm">
              {notaEmLinha(c.ultima_analise)}
            </p>
          </div>
          <div className={linha}>
            <p className={rotulo}>{t("Último planejamento")}</p>
            <p className="rounded-xl bg-secondary/60 px-3 py-2 text-sm">
              {notaEmLinha(c.ultimo_planejamento)}
            </p>
          </div>
          <div className={linha}>
            <p className={rotulo}>{t("Última otimização")}</p>
            <p className="rounded-xl bg-secondary/60 px-3 py-2 text-sm">
              {notaEmLinha(c.ultima_otimizacao)}
            </p>
          </div>
        </>
      ) : null}
    </section>
  );
}

/** Os canais sem API: os totais de cada etapa e a taxa de uma etapa para a seguinte. */
function FunilDoCanal({
  c,
  dias,
  leads,
  investido,
}: {
  c: CampanhaDeDemanda;
  dias: DiaDaCampanha[];
  leads: number;
  investido: number;
}) {
  const t = useT();
  if (c.channel === "trafego_pago") return null;
  const metricas = METRICAS_DO_CANAL[c.channel];
  // Cada etapa com a taxa em relação à anterior (calculada à parte: sem variável mudando no render).
  const totais = metricas
    .filter((m) => m.tipo === "contagem")
    .map((m) => ({ m, total: somaDoExtra(dias, m.chave) }));
  const etapas = totais.map((e, i) => {
    const anterior = i > 0 ? totais[i - 1]!.total : null;
    return { ...e, taxa: anterior !== null && anterior > 0 ? (e.total / anterior) * 100 : null };
  });
  const vendas = somaDoExtra(dias, "vendas");
  const valor = somaDoExtra(dias, "valor_total");
  return (
    <>
      <Cartao titulo={t("Resultado do canal")} icone={TrendUp} tom="green">
        <Numero rotulo={t("Valor investido")} valor={moedaDoNumero(investido)} />
        <Numero rotulo={t("Leads")} valor={inteiro(leads)} />
        <Numero
          rotulo={t("Custo por lead")}
          valor={leads > 0 && investido > 0 ? moedaDoNumero(investido / leads) : null}
        />
        <Numero rotulo={t("Vendas")} valor={inteiro(vendas)} />
        <Numero rotulo={t("Valor total")} valor={moedaDoNumero(valor)} />
        <Numero
          rotulo={t("Ticket médio")}
          valor={vendas > 0 ? moedaDoNumero(valor / vendas) : null}
        />
      </Cartao>
      <Cartao titulo={t("Funil do canal")} icone={Funnel} tom="violet">
        {etapas.map(({ m, total, taxa }) => {
          return (
            <Numero
              key={m.chave}
              rotulo={
                taxa === null
                  ? rotuloDaMetrica(t, m.chave)
                  : `${rotuloDaMetrica(t, m.chave)} (${pct(taxa)})`
              }
              valor={inteiro(total)}
            />
          );
        })}
      </Cartao>
    </>
  );
}
