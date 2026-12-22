"use client";

import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "@/components/financas/rota";
import { CaretLeft, CaretRight, PencilSimple, X } from "@/lib/ui/icons";
import { Button, Card, MultiSelect, Page, Skeleton, Stat, brl } from "@/components/financas/kit";
import {
  listarParaHistorico,
  patrimonioMensal,
  useFinancas,
  useOrcamentosCategorias,
  usePlano,
  type Lancamento,
  type PatrimonioDoMes,
} from "@/lib/financas/dados";
import { hoje, mesAtual, mesCurto, nomeDoMes } from "@/lib/financas/formato";
import {
  agruparDetalhes,
  detalharCategorias,
  empilharPorMes,
  mesesComInformacao,
  patrimonioPrevisto,
} from "@/lib/financas/anual";
import { itensDoHistorico, listaDeMeses, resumoPorMes } from "@/lib/financas/historico";
import { TabelaAno } from "./TabelaAno";
import { PizzaAno } from "./PizzaAno";
import { PilulaPct, rs } from "./comuns";
import { EditarTeto } from "./EditarTeto";
import { PrevisaoDoAno } from "./OrcamentoPorCategoria";
import { tetoDoAno } from "@/lib/financas/teto";
import { achatar } from "@/lib/financas/tabelaAno";
import { metaDoMes, tetoDoMes } from "@/lib/financas/teto";
import { anualEfetivo } from "@/lib/financas/orcamentos";
import { CompararAnos } from "./CompararAnos";
import { GraficoEmpilhado, type SelecaoBarra } from "./graficos";

const rotulo = (m: string) => mesCurto(m).slice(0, 3);

export function Ano() {
  const [params, setParams] = useSearchParams();
  const atual = Number(mesAtual().slice(0, 4));
  const pedido = Number(params.get("ano"));
  const ano = pedido >= 2000 && pedido <= 2100 ? pedido : atual;
  const { contas, categoriasDoAno, grupos, carregando: carregandoBase } = useFinancas();
  const plano = usePlano();
  const orcCat = useOrcamentosCategorias();
  const [tetoMes, setTetoMes] = useState<string | null>(null);
  const [metaMes, setMetaMes] = useState<string | null>(null);
  const categorias = useMemo(() => categoriasDoAno(ano), [categoriasDoAno, ano]);
  const [dados, setDados] = useState<{
    ano: number;
    historico: Lancamento[];
    patrimonio: PatrimonioDoMes[];
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<string[]>([]);
  const [selecao, setSelecao] = useState<SelecaoBarra>(null);

  useEffect(() => {
    let vivo = true;
    setErro(null);
    setSelecao(null);
    // 13 meses de patrimônio: o de dezembro do ano anterior é a base da variação do ano
    Promise.all([
      listarParaHistorico(`${ano}-01`, `${ano + 1}-01`),
      patrimonioMensal(`${ano}-12`, 13),
    ]).then(
      ([historico, patrimonio]) => vivo && setDados({ ano, historico, patrimonio }),
      (e: Error) => vivo && setErro(e.message),
    );
    return () => {
      vivo = false;
    };
  }, [ano]);

  const calc = useMemo(() => {
    if (!dados || dados.ano !== ano) return null;
    const meses = listaDeMeses(`${ano}-01`, `${ano + 1}-01`);
    const itens = itensDoHistorico({
      contas,
      categorias,
      lancamentos: dados.historico,
      de: `${ano}-01`,
      ate: `${ano + 1}-01`,
    });
    const linhas = resumoPorMes(itens, meses);
    // gasto que conta no teto de cada mês: tudo que saiu
    const usadoTeto = meses.map((m) =>
      itens.filter((i) => i.tipo === "saida" && i.mes === m).reduce((a, i) => a + i.valor, 0),
    );
    const hojeMes = mesAtual();
    // Patrimônio = dinheiro nas contas no fim do mês. Fatura em aberto não entra: vira saída no mês em que for paga.
    const pat = new Map(dados.patrimonio.map((p) => [p.mes, p.contas_cents]));
    const base = pat.get(`${ano - 1}-12`) ?? null;
    const patMeses = meses.map((m) => ({
      mes: m,
      valor: m <= hojeMes ? (pat.get(m) ?? null) : null,
    }));
    const ultimo = [...patMeses].reverse().find((p) => p.valor !== null);
    const patPrev = patrimonioPrevisto(
      linhas,
      patMeses.map((p) => p.valor),
      base,
    );
    const soma = (f: (l: (typeof linhas)[number]) => number) =>
      linhas.reduce((a, l) => a + f(l), 0);
    const n = Math.max(mesesComInformacao(linhas), 1);
    const nEnt = Math.max(mesesComInformacao(linhas, "entradas"), 1),
      nSai = Math.max(mesesComInformacao(linhas, "saidas"), 1);
    const ordemCat = new Map(categorias.map((c, i) => [c.id, i]));
    const detalhes = detalharCategorias(itens, categorias, n)
      .filter((d) => d.ativa || d.total !== 0)
      .sort((a, b) => (ordemCat.get(a.id ?? "") ?? 9999) - (ordemCat.get(b.id ?? "") ?? 9999));
    const gruposOrdenados = grupos.filter((g) => !g.sistema);
    const por = (tipo: "entrada" | "saida") =>
      agruparDetalhes(
        detalhes.filter((d) => d.tipo === tipo),
        gruposOrdenados,
        n,
      );
    // cor de cada categoria no ano: a escolhida, ou a automática pela posição entre as maiores
    const cores = new Map<string | null, string>();
    for (const tipo of ["entrada", "saida"] as const)
      detalhes
        .filter((d) => d.tipo === tipo)
        .sort((a, b) => b.total - a.total)
        .forEach((d, i) =>
          cores.set(d.id, d.cor ? `var(--chart-${d.cor})` : `var(--chart-${(i % 10) + 1})`),
        );
    return {
      meses,
      itens,
      linhas,
      patMeses,
      base,
      ultimo,
      cores,
      patPrev,
      usadoTeto,
      nMedia: n,
      nEnt,
      nSai,
      caixa: dados.patrimonio.filter((p) => p.mes <= hojeMes).slice(-1)[0] ?? null,
      entradas: { pago: soma((l) => l.entradas.pago), previsto: soma((l) => l.entradas.previsto) },
      saidas: { pago: soma((l) => l.saidas.pago), previsto: soma((l) => l.saidas.previsto) },
      renda: por("entrada"),
      gastos: por("saida"),
    };
  }, [dados, ano, contas, categorias, grupos, plano.esporadicas]);

  const empilhado = useMemo(
    () => (calc ? empilharPorMes(calc.itens, categorias, calc.meses, filtro) : []),
    [calc, categorias, filtro],
  );
  const irPara = (a: number) => setParams({ ano: String(a) }, { replace: true });
  const totalEnt = calc ? calc.entradas.pago + calc.entradas.previsto : 0;
  const totalSai = calc ? calc.saidas.pago + calc.saidas.previsto : 0;
  // meta e teto do ano = soma dos 12 meses (cada mês vale o seu valor ou o padrão): automático, quem edita é a Visão do mês
  const metaAno = Array.from(
    { length: 12 },
    (_, i) => metaDoMes(plano, `${ano}-${String(i + 1).padStart(2, "0")}`).valor,
  ).reduce((a, v) => a + v, 0);
  const tetoAno = tetoDoAno(plano, ano);
  const filtradas = categorias.filter((c) => filtro.includes(c.id));
  const nomeFiltro =
    filtradas.length <= 2
      ? filtradas.map((c) => c.nome).join(" + ")
      : `${filtradas.length} categorias`;
  const anoEnt = empilhado.reduce((a, m) => a + m.totalEntradas, 0),
    anoSai = empilhado.reduce((a, m) => a + m.totalSaidas, 0);
  const barra = selecao ? empilhado.find((m) => m.mes === selecao.mes) : undefined;
  const segs = barra ? (selecao!.lado === "entradas" ? barra.entradas : barra.saidas) : [];
  const totalBarra = barra
    ? selecao!.lado === "entradas"
      ? barra.totalEntradas
      : barra.totalSaidas
    : 0;

  return (
    <Page wide className="ano-pagina-larga">
      <div className="titulo-com-seletor fi-capa">
        <h1 className="t-display">Visão do ano</h1>
        <div className="fi-row fi-row--wrap seletores-topo" data-testid="seletores-ano">
          <div className="fi-monthnav" role="group" aria-label="Ano">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ano anterior"
              onClick={() => irPara(ano - 1)}
            >
              <CaretLeft size={20} weight="bold" />
            </Button>
            <span>{ano}</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Próximo ano"
              onClick={() => irPara(ano + 1)}
            >
              <CaretRight size={20} weight="bold" />
            </Button>
          </div>
        </div>
      </div>
      {erro && (
        <p className="fi-error-text" role="alert">
          Erro ao carregar: {erro}
        </p>
      )}
      {carregandoBase || !calc ? (
        <Card className="fi-stack">
          <Skeleton h={18} w="40%" />
          <Skeleton h={56} w="60%" />
          <Skeleton h={180} />
        </Card>
      ) : (
        <>
          <div className="fi-grid fi-grid--duo" data-testid="cartoes-ano">
            <PainelGanhoAno
              total={totalEnt}
              pago={calc.entradas.pago}
              previsto={calc.entradas.previsto}
              meta={metaAno}
              media={Math.round(totalEnt / calc.nEnt)}
            />
            <PainelGastoAno
              total={totalSai}
              pago={calc.saidas.pago}
              previsto={calc.saidas.previsto}
              teto={tetoAno}
              media={Math.round(totalSai / calc.nSai)}
            />
          </div>
          <div className="fi-grid fi-grid--duo">
            <Card className="mes-stat-pct">
              <Stat label="Resultado do ano">
                <span className="t-money t-h2 t-money--fit" data-testid="total-resultado-ano">
                  {brl(totalEnt - totalSai)}
                </span>
                <PilulaPct
                  valor={totalEnt > 0 ? ((totalEnt - totalSai) / totalEnt) * 100 : null}
                  dica="do que entrou no ano, o quanto sobrou (guardamos)"
                  testid="pct-resultado-ano"
                />
                <span className="t-caption t-muted" data-testid="detalhe-resultado-ano">
                  {(() => {
                    const n = Math.max(calc.nEnt, calc.nSai, 1),
                      r = totalEnt - totalSai;
                    return `Média de ${r < 0 ? "−" : ""}${brl(Math.abs(Math.round(r / n)))}/mês${totalEnt > 0 ? ` · ${((r / totalEnt) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das rendas` : ""}`;
                  })()}
                </span>
              </Stat>
            </Card>
            {(() => {
              // Patrimônio previsto = o do último mês do ano na tabela "Mês a mês" (realizado hoje + tudo o que ainda é previsto e o que já está lançado até o fim do ano)
              const atual = calc.caixa?.contas_cents ?? null;
              const fim = calc.patPrev[calc.patPrev.length - 1]?.previsto ?? null;
              const ref = fim ?? atual;
              return (
                <Card className="mes-stat-pct">
                  <Stat label="Previsão de patrimônio">
                    <span className="t-money t-h2 t-money--fit" data-testid="patrimonio-previsto">
                      {ref !== null ? brl(ref) : "—"}
                    </span>
                    <PilulaPct
                      valor={
                        ref !== null && calc.base !== null && calc.base > 0
                          ? ((ref - calc.base) / calc.base) * 100
                          : null
                      }
                      dica="quanto o patrimônio cresce (ou cai) neste ano"
                      testid="pct-patrimonio-ano"
                    />
                    {atual !== null && (
                      <span className="t-caption t-muted" data-testid="detalhe-patrimonio">
                        {brl(atual)} hoje
                      </span>
                    )}
                  </Stat>
                </Card>
              );
            })()}
          </div>

          <Card className="fi-stack" data-testid="grafico-ano">
            <div className="fi-row fi-row--between fi-row--wrap">
              <h2 className="t-h3">Entradas × saídas por mês</h2>
              {filtradas.length > 0 && (
                <button type="button" className="mes-chip" onClick={() => setFiltro([])}>
                  <X size={14} weight="bold" aria-hidden />
                  Filtrando: {nomeFiltro}
                </button>
              )}
            </div>
            <div className="ano-filtro ano-filtro--grafico" data-testid="filtro-grafico">
              <MultiSelect
                aria-label="Filtrar o gráfico por uma ou mais categorias"
                values={filtro}
                onChange={(v) => {
                  setFiltro(v);
                  setSelecao(null);
                }}
                grupos={[
                  {
                    label: "Entradas",
                    opcoes: categorias
                      .filter((c) => c.tipo === "entrada" && c.grupo !== "Sistema" && c.ativa)
                      .map((c) => ({ value: c.id, label: c.nome })),
                  },
                  {
                    label: "Saídas",
                    opcoes: categorias
                      .filter((c) => c.tipo === "saida" && c.grupo !== "Sistema" && c.ativa)
                      .map((c) => ({ value: c.id, label: c.nome })),
                  },
                ]}
              />
            </div>
            <GraficoEmpilhado
              meses={empilhado}
              mostrarLucro={filtro.length === 0}
              selecao={selecao}
              onSelecionar={setSelecao}
              rotuloDoMes={rotulo}
              nomeDoMes={nomeDoMes}
            />
            <div className="ano-total-grafico" data-testid="total-ano-grafico">
              <p className="ano-total-grafico__tit">
                <b>{filtradas.length ? nomeFiltro : "Todas as categorias"}</b>
                <span className="t-caption t-muted">soma dos 12 meses</span>
              </p>
              {(filtradas.length === 0 || anoEnt > 0) && (
                <p className="ano-total-grafico__linha">
                  <span>Entradas</span>
                  <b className="t-money is-in">{brl(anoEnt)}</b>
                </p>
              )}
              {(filtradas.length === 0 || anoSai > 0) && (
                <p className="ano-total-grafico__linha">
                  <span>Saídas</span>
                  <b className="t-money">{brl(anoSai)}</b>
                </p>
              )}
              {filtradas.length === 0 || (anoEnt > 0 && anoSai > 0) ? (
                <p className="ano-total-grafico__linha">
                  <span>Resultado</span>
                  <b
                    className="t-money"
                    style={{
                      color:
                        anoEnt - anoSai > 0
                          ? "var(--color-success-fg)"
                          : anoEnt - anoSai < 0
                            ? "var(--color-error-fg)"
                            : undefined,
                    }}
                  >
                    {anoEnt - anoSai < 0 ? "−" : ""}
                    {brl(Math.abs(anoEnt - anoSai))}
                  </b>
                </p>
              ) : null}
            </div>
            {selecao && barra && (
              <div className="ano-divisao" data-testid="divisao-barra" aria-live="polite">
                <b>
                  {nomeDoMes(selecao.mes)} ·{" "}
                  {selecao.lado === "entradas" ? "Entradas por fonte" : "Saídas por categoria"} ·{" "}
                  {brl(totalBarra)}
                </b>
                {segs.length === 0 ? (
                  <span className="t-body-sm t-muted">Nada neste mês.</span>
                ) : (
                  <ul>
                    {segs.map((s) => (
                      <li key={s.categoriaId ?? "sem"}>
                        <span>
                          <span
                            className="mes-dot"
                            style={{
                              background: calc.cores.get(s.categoriaId) ?? "var(--chart-9)",
                            }}
                            aria-hidden
                          />{" "}
                          {s.nome}
                        </span>
                        <span className="t-caption t-muted ano-divisao__prev">
                          {s.previsto > 0 ? "inclui previsto" : ""}
                        </span>
                        <span className="t-money ano-divisao__valor">
                          {brl(s.pago + s.previsto)}
                        </span>
                        <span className="t-caption t-muted ano-divisao__pct">
                          {totalBarra > 0
                            ? Math.round(((s.pago + s.previsto) / totalBarra) * 100)
                            : 0}
                          %
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>

          <CompararAnos anoInicial={ano} />

          <Card className="fi-stack">
            <h2 className="t-h3">Mês a mês</h2>
            <div className="mes-tab__rolagem">
              <table
                className="mes-tab mes-tab--compacta ano-mes"
                style={{ minWidth: 0 }}
                data-testid="tabela-ano"
              >
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th className="mes-tab__v">Entradas</th>
                    <th className="mes-tab__v">Saídas</th>
                    <th className="mes-tab__v">Resultado</th>
                    <th className="mes-tab__v">Patrimônio</th>
                    <th className="mes-tab__v">Meta de ganhos</th>
                    <th className="mes-tab__v">Teto de gastos</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.linhas.map((l, i) => {
                    const mt = metaDoMes(plano, l.mes),
                      bateu = mt.valor > 0 && l.entradas.total >= mt.valor;
                    const tr = tetoDoMes(plano, l.mes),
                      passou = tr.valor > 0 && (calc.usadoTeto[i] ?? 0) > tr.valor;
                    return (
                      <tr key={l.mes}>
                        <td>
                          <Link to={`/financas/mes?mes=${l.mes}`}>{mesCurto(l.mes)}</Link>
                        </td>
                        <td className="mes-tab__v t-money">{rs(l.entradas.total)}</td>
                        <td className="mes-tab__v t-money">{rs(l.saidas.total)}</td>
                        <td
                          className="mes-tab__v t-money"
                          data-testid="resultado-mes-ano"
                          style={{
                            color:
                              l.resultado > 0
                                ? "var(--color-success-fg)"
                                : l.resultado < 0
                                  ? "var(--color-error-fg)"
                                  : undefined,
                          }}
                        >
                          {l.resultado > 0 ? "+" : l.resultado < 0 ? "−" : ""}
                          {rs(Math.abs(l.resultado))}
                        </td>
                        <td
                          className="mes-tab__v t-money"
                          data-testid={`patrimonio-previsto-${l.mes}`}
                        >
                          {typeof calc.patPrev[i]?.previsto === "number"
                            ? rs(calc.patPrev[i].previsto)
                            : "—"}
                        </td>
                        <td className="mes-tab__v">
                          <button
                            type="button"
                            className={`ano-teto ${bateu ? "is-meta-ok" : ""}`}
                            onClick={() => setMetaMes(l.mes)}
                            title={`Meta de ganhos de ${nomeDoMes(l.mes)}: clique para alterar`}
                            data-testid={`meta-${l.mes}`}
                          >
                            {mt.valor > 0 ? (
                              <>
                                <span className="mes-tab__rs">R$&nbsp;</span>
                                {Math.round(mt.valor / 100).toLocaleString("pt-BR")}
                              </>
                            ) : (
                              "—"
                            )}
                            {bateu && " ✓"}
                            <PencilSimple size={10} aria-hidden />
                          </button>
                        </td>
                        <td className="mes-tab__v">
                          <button
                            type="button"
                            className={`ano-teto ${passou ? "is-estouro" : ""}`}
                            onClick={() => setTetoMes(l.mes)}
                            title={`Teto de gastos de ${nomeDoMes(l.mes)}: clique para alterar`}
                            data-testid={`teto-${l.mes}`}
                          >
                            {tr.valor > 0 ? (
                              <>
                                <span className="mes-tab__rs">R$&nbsp;</span>
                                {Math.round(tr.valor / 100).toLocaleString("pt-BR")}
                              </>
                            ) : (
                              "—"
                            )}
                            {passou && " ▲"}
                            <PencilSimple size={10} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <PrevisaoDoAno
            ano={ano}
            gastoDoMes={calc.linhas.map((l) => l.saidas.total)}
            orcamentos={orcCat.valores}
            faltaTabela={orcCat.faltaTabela}
          />

          <PizzaAno
            ano={ano}
            renda={calc.renda}
            gastos={calc.gastos}
            corDe={(id) => calc.cores.get(id) ?? "var(--chart-9)"}
          />

          <TabelaAno
            esporadicas={plano.esporadicas}
            titulo="Renda por fonte"
            tipo="entrada"
            ano={ano}
            grupos={calc.renda}
            totalGeral={totalEnt}
            corDe={(id) => calc.cores.get(id) ?? "var(--chart-9)"}
            vazio={`Nenhuma entrada em ${ano}.`}
          />
          <TabelaAno
            esporadicas={plano.esporadicas}
            titulo="Gasto por categoria"
            tipo="saida"
            ano={ano}
            grupos={calc.gastos}
            totalGeral={totalSai}
            corDe={(id) => calc.cores.get(id) ?? "var(--chart-9)"}
            vazio={`Nenhuma saída em ${ano}.`}
            orc={orcCat.valores}
            recarregarOrc={orcCat.recarregar}
          />
        </>
      )}
      <EditarTeto
        tipo="meta"
        mes={metaMes ?? `${ano}-01`}
        atual={metaDoMes(plano, metaMes ?? `${ano}-01`)}
        tetoPadrao={plano.metaPadrao}
        aberto={metaMes !== null}
        onClose={() => setMetaMes(null)}
        onSalvo={plano.recarregar}
      />
      <EditarTeto
        mes={tetoMes ?? `${ano}-01`}
        atual={tetoDoMes(plano, tetoMes ?? `${ano}-01`)}
        tetoPadrao={plano.tetoPadrao}
        aberto={tetoMes !== null}
        onClose={() => setTetoMes(null)}
        onSalvo={plano.recarregar}
      />
    </Page>
  );
}

/* ───── Cards do ano, no mesmo estilo dos do mês: total grande, barra, quanto falta/resta, meta/teto (soma dos meses) e a média por mês ───── */
function PainelGanhoAno({
  total,
  pago,
  previsto,
  meta,
  media,
}: {
  total: number;
  pago: number;
  previsto: number;
  meta: number;
  media: number;
}) {
  const falta = Math.max(meta - total, 0),
    batida = meta > 0 && total >= meta;
  const pReal = meta > 0 ? Math.min((pago / meta) * 100, 100) : 0;
  const pPrev = meta > 0 ? Math.max(Math.min((total / meta) * 100, 100) - pReal, 0) : 0;
  return (
    <Card
      className="mes-hero"
      data-nivel="ok"
      data-testid="painel-ganho-ano"
      aria-label="Entradas do ano"
    >
      <p className="t-body-sm t-muted">Entradas do ano</p>
      <div className="mes-hero__valor t-money is-in" data-testid="total-entradas-ano">
        {brl(total)}
      </div>
      {meta > 0 && (
        <>
          <p className="t-caption t-muted mes-hero__sub" data-testid="restante-ganho-ano">
            {batida ? "Meta de ganhos do ano batida" : `Ainda falta ganhar ${brl(falta)}`}
          </p>
          <div
            className="mes-bar"
            role="img"
            aria-label={`${Math.round((total / meta) * 100)}% da meta de ganhos do ano, contando o que está previsto`}
          >
            <span className="mes-bar__pago" style={{ width: `${pReal}%` }} />
            <span className="mes-bar__prev" style={{ width: `${pPrev}%` }} />
          </div>
        </>
      )}
      <div className="mes-hero__stats t-body-sm t-muted">
        {meta > 0 ? (
          <span className="mes-teto-linha">
            Meta do ano: <b data-testid="meta-ano-valor">{brl(meta)}</b>
          </span>
        ) : (
          <span className="t-caption">
            Defina a meta de ganhos dos meses na Visão do mês ou na tabela abaixo.
          </span>
        )}
        <span data-testid="media-entradas">
          Média por mês: <b>{brl(media)}</b>
        </span>
      </div>
    </Card>
  );
}

function PainelGastoAno({
  total,
  pago,
  previsto,
  teto,
  media,
}: {
  total: number;
  pago: number;
  previsto: number;
  teto: number;
  media: number;
}) {
  const restante = teto - total;
  const pReal = teto > 0 ? Math.min((pago / teto) * 100, 100) : 0;
  const pPrev = teto > 0 ? Math.max(Math.min((total / teto) * 100, 100) - pReal, 0) : 0;
  const pct = teto > 0 ? (total / teto) * 100 : 0;
  return (
    <Card
      className="mes-hero"
      data-nivel={teto <= 0 ? "" : pct >= 100 ? "bad" : pct >= 90 ? "warn" : "ok"}
      data-testid="painel-gasto-ano"
      aria-label="Gastos do ano"
    >
      <p className="t-body-sm t-muted">Gastamos no ano</p>
      <div
        className="mes-hero__valor mes-hero__valor--gasto t-money"
        data-testid="total-saidas-ano"
      >
        {brl(total)}
      </div>
      {teto > 0 && (
        <>
          <p className="t-caption t-muted mes-hero__sub" data-testid="restante-gasto-ano">
            {restante < 0
              ? `Passamos do teto em ${brl(-restante)}`
              : `Temos ${brl(restante)} restante`}
          </p>
          <div
            className="mes-bar"
            role="img"
            aria-label={`${Math.round(pct)}% do teto do ano usado, contando o que está previsto`}
          >
            <span className="mes-bar__pago" style={{ width: `${pReal}%` }} />
            <span className="mes-bar__prev" style={{ width: `${pPrev}%` }} />
          </div>
        </>
      )}
      <div className="mes-hero__stats t-body-sm t-muted">
        {teto > 0 ? (
          <span className="mes-teto-linha">
            Teto do ano: <b data-testid="teto-ano-valor">{brl(teto)}</b>
          </span>
        ) : (
          <span className="t-caption">
            Defina o teto dos meses na Visão do mês ou na tabela abaixo.
          </span>
        )}
        <span data-testid="media-saidas">
          Média por mês: <b>{brl(media)}</b>
        </span>
      </div>
    </Card>
  );
}
