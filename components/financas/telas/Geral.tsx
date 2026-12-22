"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@/components/financas/rota";
import { Bank, CreditCard, Scales } from "@/lib/ui/icons";
import { Button, Card, Page, Skeleton, Stat, brl } from "@/components/financas/kit";
import {
  listarLancamentos,
  listarParaHistorico,
  usePlano,
  listarPorFatura,
  listarSaldos,
  listarSaldosNoInicio,
  patrimonioMensal,
  useFinancas,
  type Conta,
  type Lancamento,
  type PatrimonioDoMes,
  type Saldo,
} from "@/lib/financas/dados";
import {
  faturaPadrao,
  hoje as hojeISO,
  intervaloDoMes,
  mesAnterior,
  mesAtual,
  mesCurto,
  mesSeguinte,
  nomeDoMes,
} from "@/lib/financas/formato";
import { calcularMes } from "@/lib/financas/mes";
import {
  itensDoHistorico,
  listaDeMeses,
  mediaJanela,
  resumoPorMes,
  totaisPorCategoria,
} from "@/lib/financas/historico";
import { ConferirSaldo } from "./ConferirSaldo";
import { AlertasMes } from "./AlertasMes";
import { GraficoLinha } from "./graficos";
import { PlanejamentoRenda } from "./PlanejamentoRenda";
import { RankingCategorias } from "./RankingCategorias";
import { rs } from "./comuns";
import { ritmoDiario } from "@/lib/financas/ritmo";
import { metaDoMes, tetoDoMes } from "@/lib/financas/teto";

const MESES = 12;
const SEM_ESPORADICAS = new Set<string>();
type Dados = {
  patrimonio: PatrimonioDoMes[];
  historico: Lancamento[];
  saldos: Saldo[];
  doMes: Lancamento[];
  daFatura: Lancamento[];
  inicio: Record<string, number>;
};
const textoRendimento = (c: Conta) =>
  !c.rendimento_base || c.rendimento_pct == null
    ? null
    : c.rendimento_base === "cdi"
      ? `${String(c.rendimento_pct).replace(".", ",")}% do CDI`
      : `${String(c.rendimento_pct).replace(".", ",")}% ao ano`;
const rotuloMes = (m: string) => mesCurto(m).slice(0, 3);

/**
 * Barra dos cartões da Visão geral. "gasto": vermelho = já consumido, verde = livre (passou do teto → tudo vermelho).
 * "ganho": o contrário — verde = já ganho, vermelho = o que falta ganhar (meta batida → tudo verde).
 */
function BarraDoCartao({
  modo,
  razao,
  linha1,
  linha2,
  rotulo,
  testid,
}: {
  modo: "gasto" | "ganho";
  razao: number;
  linha1: string;
  linha2: string;
  rotulo: string;
  testid: string;
}) {
  const pct = Math.min(Math.max(razao, 0), 1) * 100;
  return (
    <div
      className={`teto-barra ${modo === "ganho" ? "teto-barra--ganho" : ""}`}
      role="img"
      data-testid={testid}
      aria-label={rotulo}
    >
      <span className="teto-barra__usado" style={{ width: `${pct}%` }} />
      <span className="teto-barra__txt">
        <span>{linha1}</span>
        <span>{linha2}</span>
      </span>
    </div>
  );
}

/** Barra do teto: vermelho = já consumido, verde = livre. Passou do teto → tudo vermelho. */
function BarraTeto({
  teto,
  usado,
  definido,
  testid,
}: {
  teto: number;
  usado: number;
  definido: boolean;
  testid: string;
}) {
  if (!definido) return null;
  const livre = teto - usado;
  return (
    <BarraDoCartao
      modo="gasto"
      razao={usado / teto}
      testid={testid}
      rotulo={`Teto ${brl(teto)}, ${livre >= 0 ? `livre ${brl(livre)}` : `passou ${brl(-livre)}`}`}
      linha1={`Teto ${brl(teto)}`}
      linha2={livre >= 0 ? `Livre ${brl(livre)}` : `Passou ${brl(-livre)}`}
    />
  );
}

/** Barra da meta de ganhos: verde = já ganho, vermelho = falta ganhar. */
function BarraMeta({
  meta,
  ganho,
  definida,
  testid,
}: {
  meta: number;
  ganho: number;
  definida: boolean;
  testid: string;
}) {
  if (!definida || meta <= 0) return null;
  const falta = meta - ganho;
  return (
    <BarraDoCartao
      modo="ganho"
      razao={ganho / meta}
      testid={testid}
      rotulo={`Meta ${brl(meta)}, ${falta > 0 ? `faltam ${brl(falta)}` : `passou ${brl(-falta)}`}`}
      linha1={`Meta ${brl(meta)}`}
      linha2={
        falta > 0 ? `Falta ${brl(falta)}` : falta === 0 ? "Meta batida" : `Passou ${brl(-falta)}`
      }
    />
  );
}

/** Quanto das entradas do mês sobrou depois das saídas: verde = sobra, vermelho = o resto (ou tudo, se gastou mais do que entrou). */
function BarraResultado({
  entradas,
  resultado,
  testid,
}: {
  entradas: number;
  resultado: number;
  testid: string;
}) {
  if (entradas <= 0) return null;
  return (
    <BarraDoCartao
      modo="ganho"
      razao={Math.max(resultado, 0) / entradas}
      testid={testid}
      rotulo={`Entraram ${brl(entradas)}; ${resultado >= 0 ? `sobram ${brl(resultado)}` : `faltaram ${brl(-resultado)}`}`}
      linha1={`Entrou ${brl(entradas)}`}
      linha2={resultado >= 0 ? `Sobra ${brl(resultado)}` : `Faltou ${brl(-resultado)}`}
    />
  );
}

export function Geral() {
  const { contas, categorias, carregando: carregandoBase } = useFinancas();
  const mes = mesAtual();
  const navegar = useNavigate();
  const plano = usePlano();
  const irParaMes = (m: string) => navegar(`/financas/mes?mes=${m}`);
  const [versao, setVersao] = useState(0);
  const [conferindo, setConferindo] = useState<Conta | null>(null);
  // volta à tela já com os números da última vez (na memória da aba); a busca atualiza por trás
  const consulta = useQuery({
    queryKey: ["financas", "geral", mes],
    queryFn: async (): Promise<Dados> => {
      let de = mes;
      for (let i = 1; i < MESES; i++) de = mesAnterior(de);
      const { de: ini, ate: fim } = intervaloDoMes(mes);
      const [patrimonio, historico, saldos, doMes, daFatura, inicio] = await Promise.all([
        patrimonioMensal(mes, MESES, true),
        listarParaHistorico(de, mesSeguinte(mes)),
        listarSaldos(),
        listarLancamentos(ini, fim),
        listarPorFatura(mes),
        listarSaldosNoInicio(mes, false),
      ]);
      return { patrimonio, historico, saldos, doMes, daFatura, inicio };
    },
  });
  const dados = consulta.data ?? null;
  const erro = consulta.error ? (consulta.error as Error).message : null;
  const { refetch } = consulta;
  const recarregar = useCallback(() => {
    void refetch();
    setVersao((v) => v + 1);
  }, [refetch]);

  // Crédito: uma compra no cartão hoje cai na fatura de outro mês (pela data de fechamento) — o teto que vale é o desse mês
  const cartoesAtivos = useMemo(
    () => contas.filter((c) => c.ativa && c.tipo === "cartao" && c.dia_fechamento != null),
    [contas],
  );
  const mesCredito = useMemo(
    () =>
      cartoesAtivos.length
        ? cartoesAtivos
            .map((c) => faturaPadrao(hojeISO(), c.dia_fechamento, c.dia_vencimento))
            .sort()[0]
        : null,
    [cartoesAtivos],
  );
  const [extra, setExtra] = useState<{
    mes: string;
    doMes: Lancamento[];
    daFatura: Lancamento[];
    inicio: Record<string, number>;
  } | null>(null);
  useEffect(() => {
    if (!mesCredito || mesCredito === mes) return;
    let vivo = true;
    const { de: ini, ate: fim } = intervaloDoMes(mesCredito);
    Promise.all([
      listarLancamentos(ini, fim),
      listarPorFatura(mesCredito),
      listarSaldosNoInicio(mesCredito, false),
    ]).then(
      ([doMes, daFatura, inicio]) => vivo && setExtra({ mes: mesCredito, doMes, daFatura, inicio }),
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [mesCredito, mes, versao]);

  const calc = useMemo(() => {
    if (!dados) return null;
    let de = mes;
    for (let i = 1; i < MESES; i++) de = mesAnterior(de);
    const ate = mesSeguinte(mes);
    const itens = itensDoHistorico({ contas, categorias, lancamentos: dados.historico, de, ate });
    const linhas = resumoPorMes(itens, listaDeMeses(de, ate));
    let de6 = mes;
    for (let i = 1; i < 6; i++) de6 = mesAnterior(de6);
    const itens6 = itens.filter((i) => i.mes >= de6);
    const gastos = totaisPorCategoria(itens6, "saida", categorias, 6).filter((t) => t.total > 0);
    // gasto acumulado do ano até o mês passado (base dos alertas de categoria pelo orçamento do ANO)
    const anoAcumulado: Record<string, number> = {};
    for (const i of itens)
      if (i.categoriaId && i.mes >= `${mes.slice(0, 4)}-01` && i.mes < mes)
        anoAcumulado[i.categoriaId] = (anoAcumulado[i.categoriaId] ?? 0) + i.valor;
    const atual = calcularMes({
      mes,
      hoje: hojeISO(),
      contas,
      categorias,
      doMes: dados.doMes,
      daFatura: dados.daFatura,
      inicio: dados.inicio,
      anoAcumulado,
      teto: tetoDoMes(plano, mes).valor,
      meta: metaDoMes(plano, mes).valor,
      esporadicas: SEM_ESPORADICAS,
    });
    // ano atual: o que mais pesou, contra o orçamento do ano, e a média por mês
    const ano = mes.slice(0, 4),
      mesesDecorridos = Number(mes.slice(5, 7));
    const ranking = totaisPorCategoria(
      itens.filter((i) => i.mes >= `${ano}-01` && i.mes <= mes),
      "saida",
      categorias,
      12,
    ).filter((t) => t.total > 0);
    const rankingRenda = totaisPorCategoria(
      itens.filter((i) => i.mes >= `${ano}-01` && i.mes <= mes),
      "entrada",
      categorias,
      12,
    ).filter((t) => t.total > 0);
    // débito: o que ainda cabe no teto deste mês, por dia até o fim do mês
    const hoje = hojeISO();
    const debito = ritmoDiario({ mes, hoje, restante: atual.teto.restante, cartoes: [] });
    // crédito: o que ainda cabe no teto do mês em que a fatura aberta cai, por dia até o cartão virar
    let credito: {
      mes: string;
      restante: number;
      usado: number;
      ritmo: ReturnType<typeof ritmoDiario>;
    } | null = null;
    if (mesCredito) {
      const base =
        mesCredito === mes
          ? atual
          : extra && extra.mes === mesCredito
            ? calcularMes({
                mes: mesCredito,
                hoje,
                contas,
                categorias,
                doMes: extra.doMes,
                daFatura: extra.daFatura,
                inicio: extra.inicio,
                teto: tetoDoMes(plano, mesCredito).valor,
                meta: 0,
                esporadicas: SEM_ESPORADICAS,
              })
            : null;
      if (base)
        credito = {
          mes: mesCredito,
          restante: base.teto.restante,
          usado: base.teto.usado,
          ritmo: ritmoDiario({
            mes: mesCredito,
            hoje,
            restante: base.teto.restante,
            cartoes: cartoesAtivos,
          }),
        };
    }
    const saldo = new Map(dados.saldos.map((s) => [s.account_id, s.saldo_atual_cents]));
    const naoCartao = contas.filter((c) => c.ativa && c.tipo !== "cartao");
    const cartoes = contas.filter((c) => c.ativa && c.tipo === "cartao");
    const emContas = naoCartao.reduce((a, c) => a + (saldo.get(c.id) ?? 0), 0);
    const faturaAberta = cartoes.reduce((a, c) => a + Math.max(-(saldo.get(c.id) ?? 0), 0), 0);
    // Patrimônio = dinheiro que está nas contas. Fatura de cartão em aberto NÃO entra: ela vira saída no mês em que for paga.
    const serie = dados.patrimonio.map((p) => ({ mes: p.mes, liquido: p.contas_cents }));
    const alertas = [...atual.alertas];
    for (const c of naoCartao.filter((x) => x.tipo === "corrente"))
      if ((saldo.get(c.id) ?? 0) < 0)
        alertas.unshift({
          id: `neg-${c.id}`,
          grupo: "aviso",
          tom: "error",
          texto: `${c.nome} está com saldo negativo (${brl(saldo.get(c.id) ?? 0)}).`,
          para: "/financas/config?aba=contas",
        });
    return {
      linhas,
      media: mediaJanela(linhas, mes, 4),
      meta: atual.metaEntradas,
      atual,
      debito,
      credito,
      ranking,
      rankingRenda,
      mesesDecorridos,
      gastos,
      totalGastos: gastos.reduce((a, g) => a + g.total, 0),
      alertas,
      saldo,
      naoCartao,
      cartoes,
      emContas,
      faturaAberta,
      serie,
    };
  }, [
    dados,
    contas,
    categorias,
    mes,
    plano.tetoPadrao,
    plano.tetos,
    plano.metaPadrao,
    plano.metas,
    mesCredito,
    cartoesAtivos,
    extra,
  ]);

  return (
    <Page wide>
      <div className="fi-row fi-row--between fi-row--wrap fi-capa">
        <h1 className="t-display">Visão geral</h1>
        <span className="t-body-sm">{nomeDoMes(mes)}</span>
      </div>
      {erro && (
        <p className="fi-error-text" role="alert">
          Erro ao carregar: {erro}
        </p>
      )}
      {carregandoBase || !calc || !dados ? (
        <Card className="fi-stack">
          <Skeleton h={18} w="40%" />
          <Skeleton h={56} w="60%" />
          <Skeleton h={160} />
        </Card>
      ) : (
        <>
          <Card className="mes-hero" data-testid="patrimonio-hoje">
            <p className="t-body-sm t-muted">Patrimônio hoje</p>
            <div className="mes-hero__valor t-money" data-testid="patrimonio-valor">
              {brl(calc.emContas)}
            </div>
            {calc.serie.length > 1 &&
              (() => {
                const mAnt = calc.serie[calc.serie.length - 2]!,
                  d = calc.emContas - mAnt.liquido;
                return (
                  <p
                    className="t-body-sm"
                    data-testid="patrimonio-comparacao"
                    style={{
                      margin: 0,
                      fontWeight: 600,
                      color: d >= 0 ? "var(--color-success-fg)" : "var(--color-error-fg)",
                    }}
                  >
                    {d === 0
                      ? "Igual ao"
                      : `${d > 0 ? "+" : "−"} ${brl(Math.abs(d))} ${d > 0 ? "a mais" : "a menos"} que no`}{" "}
                    fim de {mesCurto(mAnt.mes)}
                  </p>
                );
              })()}
          </Card>

          <div className="fi-grid fi-grid--4 ger-cartoes" data-testid="medias">
            <Card>
              <Stat label="Entradas deste mês">
                <span className="t-money t-h2 t-money--fit is-in" data-testid="geral-entradas">
                  {brl(calc.atual.entradas.total)}
                </span>
                <span className="t-caption t-muted">
                  {calc.media ? `Média (4m): ${brl(calc.media.entradas)}` : "sem média ainda"}
                </span>
                <BarraMeta
                  meta={calc.atual.metaEntradas}
                  ganho={calc.atual.entradas.total}
                  definida={calc.atual.metaDefinida}
                  testid="geral-entradas-barra"
                />
                {!calc.atual.metaDefinida && (
                  <span className="t-caption t-muted" data-testid="geral-entradas-dia">
                    defina a meta na Visão do mês
                  </span>
                )}
              </Stat>
            </Card>
            <Card>
              <Stat label="Resultado do mês">
                {(() => {
                  const r = calc.atual.entradas.total - calc.atual.saidas.total;
                  const taxa =
                    calc.atual.entradas.total > 0
                      ? Math.round((r / calc.atual.entradas.total) * 100)
                      : null;
                  return (
                    <>
                      <span
                        className="t-money t-h2 t-money--fit"
                        style={{
                          color:
                            r > 0
                              ? "var(--color-success-fg)"
                              : r < 0
                                ? "var(--color-error-fg)"
                                : undefined,
                        }}
                        data-testid="geral-resultado"
                      >
                        {r < 0 ? "−" : ""}
                        {brl(Math.abs(r))}
                      </span>
                      <span className="t-caption t-muted">
                        {taxa === null
                          ? "entradas − saídas do mês"
                          : r >= 0
                            ? `sobram ${taxa}% do que entrou`
                            : `saiu mais do que entrou`}
                      </span>
                      <BarraResultado
                        entradas={calc.atual.entradas.total}
                        resultado={r}
                        testid="geral-resultado-barra"
                      />
                    </>
                  );
                })()}
              </Stat>
            </Card>
            <Card>
              <Stat label="Mês atual">
                <span className="t-money t-h2 t-money--fit" data-testid="geral-debito">
                  {brl(calc.atual.teto.usado)}
                </span>
                <span className="t-caption t-muted">gasto no mês</span>
                <BarraTeto
                  teto={calc.atual.teto.valor}
                  usado={calc.atual.teto.usado}
                  definido={calc.atual.teto.definido}
                  testid="geral-debito-barra"
                />
                {!calc.atual.teto.definido && (
                  <span className="t-caption t-muted" data-testid="geral-debito-dia">
                    defina o teto na Visão do mês
                  </span>
                )}
              </Stat>
            </Card>
            <Card>
              <Stat label="Fatura atual">
                <span className="t-money t-h2 t-money--fit" data-testid="geral-credito">
                  {calc.credito ? brl(calc.credito.usado) : "—"}
                </span>
                <span className="t-caption t-muted">
                  gasto na fatura de {mesCredito ? mesCurto(mesCredito) : "—"}
                </span>
                {calc.credito && (
                  <BarraTeto
                    teto={tetoDoMes(plano, calc.credito.mes).valor}
                    usado={calc.credito.usado}
                    definido={tetoDoMes(plano, calc.credito.mes).valor > 0}
                    testid="geral-credito-barra"
                  />
                )}
                <span className="t-caption t-muted" data-testid="geral-credito-dia">
                  {!mesCredito
                    ? "nenhum cartão com fechamento cadastrado"
                    : !calc.credito
                      ? "calculando…"
                      : !tetoDoMes(plano, mesCredito).valor
                        ? `defina o teto de ${mesCurto(mesCredito)}`
                        : ""}
                </span>
              </Stat>
            </Card>
          </div>

          <Card className="fi-stack">
            <h2 className="t-h3">Evolução do patrimônio</h2>
            <div className="ger-evolucao">
              <GraficoLinha
                largura={520}
                titulo="Patrimônio no fim de cada mês (com o previsto)"
                pontos={calc.serie.map((p) => ({ rotulo: rotuloMes(p.mes), valor: p.liquido }))}
              />
              <div className="mes-tab__rolagem">
                <table className="mes-tab" style={{ minWidth: 0 }} data-testid="tabela-evolucao">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th className="mes-tab__v">Entradas</th>
                      <th className="mes-tab__v">Saídas</th>
                      <th className="mes-tab__v">Resultado</th>
                      <th className="mes-tab__v">Patrimônio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.patrimonio.map((p) => {
                      const l = calc.linhas.find((x) => x.mes === p.mes);
                      const res = l ? l.entradas.total - l.saidas.total : null;
                      return (
                        <tr
                          key={p.mes}
                          className="ger-evolucao__linha"
                          tabIndex={0}
                          title="Dois cliques para abrir a Visão do mês"
                          aria-label={`${mesCurto(p.mes)}: dois cliques (ou Enter) abrem a Visão do mês`}
                          onDoubleClick={() => irParaMes(p.mes)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") irParaMes(p.mes);
                          }}
                          data-testid={`linha-${p.mes}`}
                        >
                          <td>{mesCurto(p.mes)}</td>
                          <td className="mes-tab__v t-money is-in">
                            {l ? rs(l.entradas.total) : "—"}
                          </td>
                          <td className="mes-tab__v t-money">{l ? rs(l.saidas.total) : "—"}</td>
                          <td
                            className={`mes-tab__v t-money ${res === null || res === 0 ? "" : res > 0 ? "is-lucro" : "is-prejuizo"}`}
                            data-testid="resultado-mes"
                          >
                            {res === null ? (
                              "—"
                            ) : (
                              <>
                                {res > 0 ? "+" : res < 0 ? "−" : ""}
                                {rs(Math.abs(res))}
                              </>
                            )}
                          </td>
                          <td className="mes-tab__v t-money">{rs(p.contas_cents)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="t-caption t-muted" style={{ margin: "6px 0 0" }}>
                  Dê dois cliques no mês para abrir a Visão do mês.
                </p>
              </div>
            </div>
          </Card>

          <PlanejamentoRenda meta={calc.meta} />

          <AlertasMes alertas={calc.alertas} />

          <RankingCategorias
            id="rendas"
            titulo="Maiores rendas por categoria"
            ano={mes.slice(0, 4)}
            vazio="Nenhuma renda neste ano."
            itens={calc.rankingRenda}
            mesesDecorridos={calc.mesesDecorridos}
          />
          <RankingCategorias
            id="gastos"
            titulo="Maiores gastos por categoria"
            ano={mes.slice(0, 4)}
            vazio="Nenhum gasto neste ano."
            itens={calc.ranking}
            mesesDecorridos={calc.mesesDecorridos}
          />

          <Card className="fi-stack">
            <div className="fi-row fi-row--between fi-row--wrap">
              <h2 className="t-h3 mes-titulo">
                <Bank size={18} weight="duotone" aria-hidden />
                Contas
              </h2>
              <Link className="fi-btn fi-btn--ghost fi-btn--sm" to="/financas/config?aba=contas">
                Configurar contas
              </Link>
            </div>
            {calc.naoCartao.length === 0 ? (
              <p className="t-body t-muted">Nenhuma conta cadastrada.</p>
            ) : (
              <ul className="ger-contas" data-testid="contas-atuais">
                {calc.naoCartao.map((c) => (
                  <li key={c.id}>
                    <Link
                      className="ger-contas__nome ger-contas__nome--link"
                      to={`/financas/lancamentos?conta=${c.id}`}
                      aria-label={`Ver lançamentos de ${c.nome}`}
                    >
                      <b>{c.nome}</b>
                      <span className="t-caption t-muted">
                        {[
                          c.tipo === "corrente"
                            ? "Conta corrente"
                            : c.tipo === "investida"
                              ? "Investimento"
                              : c.tipo === "emprestada"
                                ? "Emprestada"
                                : "Bem",
                          textoRendimento(c),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </Link>
                    <b className="t-money">{brl(calc.saldo.get(c.id) ?? 0)}</b>
                    <Button
                      onClick={() => setConferindo(c)}
                      size="sm"
                      variant="secondary"
                      icon={<Scales size={16} />}
                      aria-label={`Conferir saldo de ${c.nome}`}
                    >
                      Conferir
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {calc.cartoes.length > 0 && (
              <>
                <h3 className="t-h3 mes-titulo">
                  <CreditCard size={18} weight="duotone" aria-hidden />
                  Faturas em aberto
                </h3>
                <ul className="ger-contas" data-testid="cartoes-atuais">
                  {calc.cartoes.map((c) => (
                    <li key={c.id}>
                      <span className="ger-contas__nome">
                        <b>{c.nome}</b>
                        <span className="t-caption t-muted">gasto no cartão e ainda não pago</span>
                      </span>
                      <b className="t-money">{brl(Math.max(-(calc.saldo.get(c.id) ?? 0), 0))}</b>
                      <Link
                        className="fi-btn fi-btn--ghost fi-btn--sm"
                        to={`/financas/faturas?cartao=${c.id}`}
                      >
                        Ver fatura
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </>
      )}
      <ConferirSaldo
        conta={conferindo}
        saldoSistema={conferindo && calc ? (calc.saldo.get(conferindo.id) ?? 0) : 0}
        onClose={() => setConferindo(null)}
        onFeito={recarregar}
      />
    </Page>
  );
}
