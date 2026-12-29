"use client";

import { useCelular } from "@/hooks/motor/useCelular";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "@/components/financas/rota";
import {
  CaretDown,
  CaretUp,
  CaretUpDown,
  CreditCard,
  DotsThreeVertical,
  Funnel,
  MagnifyingGlass,
  Minus,
  PencilSimple,
  Plus,
  Target,
  Wallet,
  X,
} from "@/lib/ui/icons";
import { usePopover } from "@/components/financas/kit/popover";
import { pagarLancamento, semParcelaRepetida } from "@/lib/financas/parcela-da-venda";
import { pedirNovaVenda } from "@/lib/vendas-cliente";
import {
  Badge,
  Button,
  Card,
  Combobox,
  EmptyState,
  NavegadorDeMes,
  Page,
  Segmented,
  Skeleton,
  Stat,
  ValorInput,
  brl,
  useToast,
} from "@/components/financas/kit";
import {
  listarLancamentos,
  listarParaHistorico,
  listarPorFatura,
  listarSaldosNoInicio,
  useFinancas,
  useLancamentosDoMes,
  useLista,
  useOrcamentosCategorias,
  ajustarOrcamentoDoMes,
  usePlano,
  type Lancamento,
} from "@/lib/financas/dados";
import { metaDoMes, tetoDoMes } from "@/lib/financas/teto";
import { EditarTeto } from "./EditarTeto";
import { OrcEditavel } from "./OrcEditavel";
import {
  orcamentoDoMes,
  orcamentoLivre,
  type OrcamentosPorMes,
} from "@/lib/financas/orcamentoCategorias";
import {
  dataBR,
  dataCurta,
  intervaloDoMes,
  mesCurto,
  mesAnterior,
  mesAtual,
  mesSeguinte,
  mesValido,
  nomeDoMes,
  hoje as hojeISO,
} from "@/lib/financas/formato";
import { itensDoHistorico } from "@/lib/financas/historico";
import { ritmoDiario, ritmoGanho, type RitmoDiario, type RitmoGanho } from "@/lib/financas/ritmo";
import {
  calcularMes,
  type FatiaCategoria,
  type ItemConsumo,
  type ItensDaTabela,
  type TetoDoMes,
} from "@/lib/financas/mes";
import { projetarInicio } from "@/lib/financas/projecao";
import { EditarLancamento } from "./EditarLancamento";
import { InfoPop, PilulaPct, rs } from "./comuns";
import { EditarEmMassa, emLotes } from "./EditarEmMassa";
import { BarraFlutuante } from "./BarraFlutuante";
import { AlertasMes } from "./AlertasMes";
import {
  FiltroLancamentos,
  SEM_FILTROS,
  contarFiltros,
  passaNosFiltros,
  type Filtros,
} from "./FiltroLancamentos";

const cor = (i: number) => `var(--chart-${(i % 10) + 1})`;
/** Cor escolhida na categoria; sem escolha, a cor automática pela posição. */
const corDe = (f: Pick<FatiaCategoria, "cor">, i: number) =>
  f.cor ? `var(--chart-${f.cor})` : cor(i);
export const SEM = "_sem";
const chave = (id: string | null) => id ?? SEM;

/** O modelo final não tem categoria "esporádica": o único orçamento de gastos é o teto do mês. */
const SEM_ESPORADICAS = new Set<string>();

export function Mes() {
  const [params, setParams] = useSearchParams();
  const mes = mesValido(params.get("mes")) ? params.get("mes")! : mesAtual();
  const irPara = (m: string) => setParams({ mes: m }, { replace: true });
  const { de, ate } = intervaloDoMes(mes);
  const { contas, categorias, carregando: carregandoBase } = useFinancas();
  const [acumulado, setAcumulado] = useState<{ mes: string; v: Record<string, number> } | null>(
    null,
  );

  const doMes = useLancamentosDoMes(de, ate);
  const daFatura = useLista(() => listarPorFatura(mes), [mes]);
  const [inicio, setInicio] = useState<{ mes: string; v: Record<string, number> } | null>(null);
  const [erroSaldo, setErroSaldo] = useState<string | null>(null);
  const [editando, setEditando] = useState<Lancamento | null>(null);
  const plano = usePlano();
  const orcCat = useOrcamentosCategorias();
  const tetoResolvido = tetoDoMes(plano, mes);
  const metaResolvida = metaDoMes(plano, mes);
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [editandoTeto, setEditandoTeto] = useState(false);
  const [vista, setVista] = useState<"saida" | "entrada">("saida");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [situacao, setSituacao] = useState<"todos" | "pendente" | "pago">("todos");
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS);
  useEffect(() => {
    setSituacao("todos");
    setFiltros(SEM_FILTROS);
  }, [vista, mes]);

  const [versao, setVersao] = useState(0);
  useEffect(() => {
    let vivo = true;
    setErroSaldo(null);
    const agora = mesAtual();
    const base = listarSaldosNoInicio(mes <= agora ? mes : agora, false);
    (mes <= agora
      ? base
      : base.then((b) =>
          projetarInicio({
            de: agora,
            ate: mes,
            hoje: hojeISO(),
            inicioDe: b,
            contas,
            categorias,
            carregar: async (m) => {
              const { de: a, ate: z } = intervaloDoMes(m);
              const [doMes, daFatura] = await Promise.all([
                listarLancamentos(a, z),
                listarPorFatura(m),
              ]);
              return { doMes, daFatura };
            },
          }),
        )
    ).then(
      (v) => vivo && setInicio({ mes, v }),
      (e: Error) => vivo && setErroSaldo(e.message),
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, versao, contas, categorias]);
  useEffect(() => setSel(new Set()), [mes, vista]);
  // gasto/ganho acumulado dos meses ANTERIORES do ano: é o que torna o orçamento anual flexível (o mês pode estourar, o ano não)
  useEffect(() => {
    let vivo = true;
    const ano = mes.slice(0, 4);
    if (mes.slice(5, 7) === "01") {
      setAcumulado({ mes, v: {} });
      return;
    }
    listarParaHistorico(`${ano}-01`, mes).then(
      (l) => {
        if (!vivo) return;
        const v: Record<string, number> = {};
        for (const i of itensDoHistorico({
          contas,
          categorias,
          lancamentos: l,
          de: `${ano}-01`,
          ate: mes,
        }))
          if (i.categoriaId) v[i.categoriaId] = (v[i.categoriaId] ?? 0) + i.valor;
        setAcumulado({ mes, v });
      },
      () => vivo && setAcumulado({ mes, v: {} }),
    );
    return () => {
      vivo = false;
    };
  }, [mes, contas, categorias]);

  const carregando =
    carregandoBase ||
    doMes.carregando ||
    daFatura.carregando ||
    !inicio ||
    inicio.mes !== mes ||
    !acumulado ||
    acumulado.mes !== mes;
  const erro = doMes.erro ?? daFatura.erro ?? erroSaldo;
  const r = useMemo(
    () =>
      inicio && inicio.mes === mes
        ? calcularMes({
            mes,
            hoje: hojeISO(),
            contas,
            categorias,
            doMes: doMes.itens,
            daFatura: daFatura.itens,
            inicio: inicio.v,
            anoAcumulado: acumulado?.v,
            teto: tetoResolvido.valor,
            meta: metaResolvida.valor,
            esporadicas: SEM_ESPORADICAS,
          })
        : null,
    [
      mes,
      contas,
      categorias,
      doMes.itens,
      daFatura.itens,
      inicio,
      acumulado,
      tetoResolvido.valor,
      metaResolvida.valor,
    ],
  );
  const recarregar = () => {
    doMes.recarregar();
    daFatura.recarregar();
    setVersao((v) => v + 1);
  };

  return (
    <Page wide>
      <div className="titulo-com-seletor fi-capa">
        <h1 className="t-display">Visão do mês</h1>
        <div className="fi-row seletores-topo" data-testid="seletores-mes">
          <NavegadorDeMes value={mes} onChange={irPara} />
        </div>
      </div>

      {erro && (
        <p className="fi-error-text" role="alert">
          Erro ao carregar: {erro}
        </p>
      )}
      {carregando || !r ? (
        <Card className="fi-stack">
          <Skeleton h={18} w="40%" />
          <Skeleton h={56} w="60%" />
          <Skeleton h={14} />
          <Skeleton h={120} />
        </Card>
      ) : (
        <>
          <div className="fi-grid fi-grid--duo">
            <PainelMeta
              r={r}
              origem={metaResolvida.origem}
              faltaTabela={plano.faltaTabela}
              onEditar={() => setEditandoMeta(true)}
              ritmo={ritmoGanho({ mes, hoje: hojeISO(), restante: r.faltaGanhar })}
            />
            <PainelTeto
              r={r}
              teto={r.teto}
              origem={tetoResolvido.origem}
              faltaTabela={plano.faltaTabela}
              onEditar={() => setEditandoTeto(true)}
              ritmo={
                r.teto.valor > 0
                  ? ritmoDiario({
                      mes,
                      hoje: hojeISO(),
                      restante: r.teto.restante,
                      cartoes: contas.filter((c) => c.tipo === "cartao"),
                    })
                  : null
              }
            />
          </div>

          <div className="fi-grid fi-grid--duo" data-testid="cartoes-resumo">
            <Card className="mes-stat-pct">
              <Stat label="Resultado do mês">
                <span className="t-money t-h2 t-money--fit">{brl(r.resultado.previsto)}</span>
                <PilulaPct
                  valor={
                    r.entradas.total > 0 ? (r.resultado.previsto / r.entradas.total) * 100 : null
                  }
                  dica="do que entrou no mês, o quanto sobrou (guardamos)"
                  testid="pct-resultado"
                />
                <span className="t-caption t-muted">{brl(r.resultado.realizado)} até agora</span>
              </Stat>
            </Card>
            <Card className="mes-stat-pct">
              <Stat label="Previsão de patrimônio">
                <span className="t-money t-h2 t-money--fit">{brl(r.patrimonio.previsto)}</span>
                <PilulaPct
                  valor={
                    r.patrimonio.inicio > 0
                      ? ((r.patrimonio.previsto - r.patrimonio.inicio) / r.patrimonio.inicio) * 100
                      : null
                  }
                  dica="quanto o patrimônio cresce (ou cai) neste mês"
                  testid="pct-patrimonio"
                />
                <span className="t-caption t-muted">{brl(r.patrimonio.realizado)} hoje</span>
              </Stat>
            </Card>
          </div>

          <AlertasMes alertas={r.alertas} />

          <ContasToggle r={r} mes={mes} daFatura={daFatura.itens} />

          <Segmented
            block
            value={vista}
            onChange={setVista}
            options={[
              { value: "saida", label: "Saídas" },
              { value: "entrada", label: "Entradas" },
            ]}
          />
          {vista === "entrada" && (
            <Button
              block
              onClick={() => pedirNovaVenda({ aoGravar: recarregar })}
              data-testid="nova-venda"
            >
              <Plus size={16} weight="bold" aria-hidden />
              Nova venda
            </Button>
          )}
          <Categorias
            r={r}
            vista={vista}
            sel={sel}
            setSel={setSel}
            orc={orcCat.valores}
            mes={mes}
            aoMudarOrc={orcCat.recarregar}
          />
          {vista === "saida" && (
            <OrcamentosToggle r={r} mes={mes} orc={orcCat.valores} aoMudar={orcCat.recarregar} />
          )}
          <Tabela
            mes={mes}
            r={r}
            vista={vista}
            sel={sel}
            setSel={setSel}
            situacao={situacao}
            setSituacao={setSituacao}
            filtros={filtros}
            setFiltros={setFiltros}
            onAbrir={setEditando}
            onMudou={recarregar}
          />
        </>
      )}
      <EditarTeto
        mes={mes}
        atual={tetoResolvido}
        tetoPadrao={plano.tetoPadrao}
        aberto={editandoTeto}
        onClose={() => setEditandoTeto(false)}
        onSalvo={plano.recarregar}
      />
      <EditarTeto
        tipo="meta"
        mes={mes}
        atual={metaResolvida}
        tetoPadrao={plano.metaPadrao}
        aberto={editandoMeta}
        onClose={() => setEditandoMeta(false)}
        onSalvo={plano.recarregar}
      />
      <EditarLancamento l={editando} onClose={() => setEditando(null)} onMudou={recarregar} />
    </Page>
  );
}

/* ───── Painel "Ainda podemos gastar": o TETO do mês manda ───── */
function PainelTeto({
  r,
  teto,
  origem,
  faltaTabela,
  onEditar,
  ritmo,
}: {
  r: ReturnType<typeof calcularMes>;
  teto: TetoDoMes;
  origem: "mes" | "padrao" | "nenhum";
  faltaTabela: boolean;
  onEditar: () => void;
  ritmo: RitmoDiario | null;
}) {
  const total = teto.pago + teto.previsto + teto.reserva;
  const pct = teto.valor > 0 ? (total / teto.valor) * 100 : 0;
  const nivel = teto.valor <= 0 ? "" : pct >= 100 ? "bad" : pct >= 90 ? "warn" : "ok";
  const pReal = teto.valor > 0 ? Math.min(((teto.pago + teto.reserva) / teto.valor) * 100, 100) : 0;
  const pPrev = teto.valor > 0 ? Math.max(Math.min((total / teto.valor) * 100, 100) - pReal, 0) : 0;
  return (
    <Card
      className="mes-hero"
      data-nivel={nivel}
      data-testid="painel-gasto"
      aria-label="Ainda podemos gastar"
    >
      <p className="t-body-sm t-muted">Gastamos no mês</p>
      {teto.valor > 0 ? (
        <>
          <div
            className="mes-hero__valor mes-hero__valor--gasto t-money"
            data-testid="total-saidas"
          >
            {brl(r.saidas.total)}
          </div>
          <div
            className="mes-bar mes-bar--gasto"
            role="img"
            aria-label={`${Math.round(pct)}% do teto do mês usado, contando o que está previsto`}
          >
            <span className="mes-bar__pago" style={{ width: `${pReal}%` }} />
            <span className="mes-bar__prev" style={{ width: `${pPrev}%` }} />
          </div>
          <p className="t-caption t-muted mes-hero__sub" data-testid="restante-gasto">
            {teto.restante < 0
              ? `Passamos do teto em ${brl(-teto.restante)}`
              : `Temos ${brl(teto.restante)} restante`}
          </p>
          <div className="mes-hero__stats t-body-sm t-muted">
            <span className="mes-teto-linha">
              {teto.definido ? "Teto do mês" : "Referência"}:{" "}
              <b data-testid="teto-valor">{brl(teto.valor)}</b>
              <small className="t-caption" data-testid="teto-origem">
                {origem === "mes"
                  ? "só este mês"
                  : origem === "padrao"
                    ? "padrão"
                    : "soma das categorias ÷ 12"}
              </small>
              <button
                type="button"
                className="mes-teto-edit"
                onClick={onEditar}
                data-testid="editar-teto"
                aria-label={teto.definido ? "Alterar o teto do mês" : "Definir o teto fixo do mês"}
                title={teto.definido ? "Alterar o teto" : "Definir o teto fixo"}
              >
                <PencilSimple size={11} weight="bold" aria-hidden />
              </button>
            </span>
          </div>
          {ritmo && (
            <div className="mes-ritmo" data-testid="ritmo-diario">
              {ritmo.esgotado ? (
                <span className="is-vencida">Teto do mês esgotado.</span>
              ) : ritmo.fase === "cartao" ? (
                <span data-testid="ritmo-cartao">
                  <b className="t-money">{brl(ritmo.porDia)}</b> por dia até o cartão virar{" "}
                  <span className="t-muted">
                    ({dataBR(ritmo.ate, true)} · {ritmo.dias} {ritmo.dias === 1 ? "dia" : "dias"})
                  </span>
                </span>
              ) : (
                <span data-testid="ritmo-fim">
                  <b className="t-money">{brl(ritmo.porDia)}</b> por dia até o fim do mês{" "}
                  <span className="t-muted">
                    ({ritmo.dias} {ritmo.dias === 1 ? "dia" : "dias"}
                    {ritmo.faturaAberta ? " · só Pix/débito: o cartão já virou" : ""})
                  </span>
                </span>
              )}
              {ritmo.faturaAberta && (
                <small className="t-caption t-muted" data-testid="aviso-fatura-aberta">
                  {" "}
                  Compras no cartão agora entram em{" "}
                  <Link to={`/financas/mes?mes=${ritmo.faturaAberta}`}>
                    {mesCurto(ritmo.faturaAberta)}
                  </Link>
                  .
                </small>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div
            className="mes-hero__valor mes-hero__valor--gasto t-money"
            data-testid="total-saidas"
          >
            {brl(r.saidas.total)}
          </div>
          <p className="t-body">
            Defina quanto você quer gastar neste mês: um valor fixo, que vale daqui para a frente.
          </p>
          {faltaTabela ? (
            <p className="t-body-sm t-muted">
              Falta criar as tabelas do teto no banco (veja docs/SQL-PENDENTE.sql).
            </p>
          ) : (
            <Button size="sm" onClick={onEditar} data-testid="editar-teto">
              Definir teto do mês
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

/* ───── Painel "Ainda falta ganhar": a META do mês manda (par do painel do teto) ───── */
function PainelMeta({
  r,
  origem,
  faltaTabela,
  onEditar,
  ritmo,
}: {
  r: ReturnType<typeof calcularMes>;
  origem: "mes" | "padrao" | "nenhum";
  faltaTabela: boolean;
  onEditar: () => void;
  ritmo: RitmoGanho | null;
}) {
  const real = r.entradas.pago,
    previsto = r.entradas.previsto,
    meta = r.metaEntradas;
  // o previsto é dinheiro certo: já entra na conta de quanto falta para a meta
  const batida = meta > 0 && real + previsto >= meta;
  const pct = meta > 0 ? ((real + previsto) / meta) * 100 : 0;
  const pReal = meta > 0 ? Math.min(pct, 100) : 0;
  const pPrev = meta > 0 ? Math.max(Math.min(((real + previsto) / meta) * 100, 100) - pReal, 0) : 0;
  return (
    <Card
      className="mes-hero"
      data-nivel={meta > 0 ? "ok" : ""}
      data-testid="painel-ganho"
      aria-label="Ainda falta ganhar"
    >
      <p className="t-body-sm t-muted">Entradas do mês</p>
      {meta > 0 ? (
        <>
          <div className="mes-hero__valor t-money is-in" data-testid="total-entradas">
            {brl(r.entradas.total)}
          </div>
          <div
            className="mes-bar"
            role="img"
            aria-label={`${Math.round(pct)}% da meta de ganhos, contando o que está previsto`}
          >
            <span className="mes-bar__pago" style={{ width: `${pReal}%` }} />
            <span className="mes-bar__prev" style={{ width: `${pPrev}%` }} />
          </div>
          <p className="t-caption t-muted mes-hero__sub" data-testid="restante-ganho">
            {batida
              ? "Meta de ganhos batida"
              : `Ainda falta ganhar ${brl(Math.max(r.faltaGanhar, 0))}`}
          </p>
          <div className="mes-hero__stats t-body-sm t-muted">
            <span className="mes-teto-linha">
              {r.metaDefinida ? "Meta do mês" : "Referência"}:{" "}
              <b data-testid="meta-valor">{brl(meta)}</b>
              <small className="t-caption" data-testid="meta-origem">
                {origem === "mes"
                  ? "só este mês"
                  : origem === "padrao"
                    ? "padrão"
                    : "soma das categorias"}
              </small>
              <button
                type="button"
                className="mes-teto-edit"
                onClick={onEditar}
                data-testid="editar-meta"
                aria-label={r.metaDefinida ? "Alterar a meta do mês" : "Definir a meta fixa do mês"}
                title={r.metaDefinida ? "Alterar a meta" : "Definir a meta fixa"}
              >
                <PencilSimple size={11} weight="bold" aria-hidden />
              </button>
            </span>
          </div>
          {ritmo && (
            <div className="mes-ritmo" data-testid="ritmo-ganho">
              {ritmo.batida ? (
                <span>Meta do mês batida.</span>
              ) : (
                <span>
                  <b className="t-money">{brl(ritmo.porDia)}</b> por dia até o fim do mês{" "}
                  <span className="t-muted">
                    ({ritmo.dias} {ritmo.dias === 1 ? "dia" : "dias"})
                  </span>
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mes-hero__valor t-money is-in" data-testid="total-entradas">
            {brl(r.entradas.total)}
          </div>
          <p className="t-body">
            Defina quanto você quer ganhar neste mês: um valor fixo, que vale daqui para a frente.
          </p>
          {faltaTabela ? (
            <p className="t-body-sm t-muted">
              Falta criar as tabelas da meta no banco (veja docs/SQL-PENDENTE.sql).
            </p>
          ) : (
            <Button size="sm" onClick={onEditar} data-testid="editar-meta">
              Definir meta do mês
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

/* ───── Contas e faturas, recolhidas até a pessoa querer ver ───── */
function ContasToggle({
  r,
  mes,
  daFatura,
}: {
  r: ReturnType<typeof calcularMes>;
  mes: string;
  daFatura: Lancamento[];
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  if (r.contas.length === 0 && r.faturas.length === 0) return null;
  return (
    <Card className="mes-toggle" data-testid="contas-toggle">
      <button
        type="button"
        className="mes-toggle__cab"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((v) => !v)}
      >
        <Wallet size={20} weight="duotone" aria-hidden />
        <span className="mes-toggle__titulo">Contas{r.faturas.length > 0 ? " e faturas" : ""}</span>
        <span className="t-body-sm t-muted mes-toggle__resumo">
          {r.contas.length} {r.contas.length === 1 ? "conta" : "contas"}
        </span>
        <CaretDown size={18} weight="bold" className="mes-toggle__seta" aria-hidden />
      </button>
      {aberto && (
        <div id={id} className="fi-stack" style={{ marginTop: 12 }}>
          <div className="mes-contas" role="table" aria-label="Contas no mês">
            <div className="mes-contas__linha mes-contas__cab" role="row">
              <span role="columnheader">Conta</span>
              <span role="columnheader">Início</span>
              <span role="columnheader">Agora</span>
              <span role="columnheader">Fecha em</span>
            </div>
            {r.contas.map((c) => (
              <div className="mes-contas__linha" role="row" key={c.conta.id}>
                <span role="cell">
                  <b>{c.conta.nome}</b>
                  {c.faturaRestante > 0 && (
                    <span className="t-caption t-muted"> − fatura {brl(c.faturaRestante)}</span>
                  )}
                </span>
                <span role="cell" data-rotulo="Início" className="t-money">
                  {brl(c.inicio)}
                </span>
                <span role="cell" data-rotulo="Agora" className="t-money">
                  {brl(c.realizado)}
                </span>
                <span
                  role="cell"
                  data-rotulo="Fecha em"
                  className="t-money"
                  style={{ fontWeight: 700 }}
                >
                  {brl(c.previsto)}
                </span>
              </div>
            ))}
            <div className="mes-contas__linha mes-contas__total" role="row">
              <span role="cell">
                <b>Patrimônio</b>
              </span>
              <span role="cell" data-rotulo="Início" className="t-money">
                {brl(r.patrimonio.inicio)}
              </span>
              <span role="cell" data-rotulo="Agora" className="t-money">
                {brl(r.patrimonio.realizado)}
              </span>
              <span
                role="cell"
                data-rotulo="Fecha em"
                className="t-money"
                style={{ fontWeight: 700 }}
              >
                {brl(r.patrimonio.previsto)}
              </span>
            </div>
          </div>
          {r.faturas.length > 0 && (
            <>
              <h3 className="t-h3 mes-titulo">
                <CreditCard size={18} weight="duotone" aria-hidden />
                Faturas que saem neste mês
              </h3>
              <ul className="mes-faturas">
                {r.faturas.map((f) => (
                  <li key={f.cartao.id} data-testid="fatura-do-mes">
                    <Link to={`/financas/faturas?cartao=${f.cartao.id}&mes=${mes}`}>
                      <span>
                        <b>{f.cartao.nome}</b>
                        <span className="t-body-sm t-muted">
                          {" "}
                          · {f.paga ? `paga em ${dataBR(f.paga, true)}` : "sem vencimento"}
                          {f.fecha ? ` · fecha em ${dataBR(f.fecha, true)}` : ""}
                        </span>
                      </span>
                      <span className="mes-faturas__vals">
                        <b className="t-money">{brl(f.total)}</b>
                        {f.restante === 0 ? (
                          <Badge tone="success">paga</Badge>
                        ) : f.jaPaga > 0 ? (
                          <Badge tone="warning">faltam {brl(f.restante)}</Badge>
                        ) : (
                          <Badge tone="neutral">a pagar</Badge>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

/* ───── Orçamentos das categorias neste mês, recolhidos até a pessoa querer ───── */
/** Grava o orçamento de uma categoria só neste mês (no modo anual, o total do ano é mantido e o resto vai para os outros meses). */
function salvarOrcDoMes(
  orc: OrcamentosPorMes,
  mes: string,
  categoriaId: string,
  cents: number,
): Promise<void> {
  return ajustarOrcamentoDoMes(categoriaId, mes, cents);
}

function OrcamentosToggle({
  r,
  mes,
  orc,
  aoMudar,
}: {
  r: ReturnType<typeof calcularMes>;
  mes: string;
  orc: OrcamentosPorMes;
  aoMudar: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [novaCat, setNovaCat] = useState<string | null>(null); // não-nulo = escolhendo a categoria do novo orçamento ("" = ainda sem escolher)
  const [novoValor, setNovoValor] = useState(0);
  const toast = useToast();
  const gravar = (categoriaId: string, cents: number, aviso: string) =>
    salvarOrcDoMes(orc, mes, categoriaId, cents).then(
      () => {
        aoMudar();
        toast(aviso);
      },
      (e: Error) => toast(e.message),
    );
  const id = useId();
  const { categorias } = useFinancas();
  // todas as categorias que têm orçamento neste mês (mesmo sem gasto ainda), as mais apertadas primeiro
  const linhas = categorias
    .map((cat) => ({ cat, o: orcamentoDoMes(orc, cat.id, mes) }))
    .filter((x): x is { cat: (typeof categorias)[number]; o: number } => x.o !== null)
    .map(({ cat, o }) => {
      const c = r.categoriasSaida.find((f) => f.categoriaId === cat.id);
      return {
        c: { categoriaId: cat.id, nome: cat.nome, total: c?.total ?? 0 },
        o,
        uso: (c?.total ?? 0) / o,
      };
    })
    .sort((a, b) => b.uso - a.uso);
  const total = linhas.reduce((s, x) => s + x.o, 0),
    gasto = linhas.reduce((s, x) => s + x.c.total, 0);
  const comOrc = new Set(linhas.map((x) => x.c.categoriaId));
  const semOrc = categorias.filter(
    (c) => c.tipo === "saida" && c.ativa && c.grupo !== "Sistema" && !comOrc.has(c.id),
  );
  return (
    <Card className="mes-toggle" data-testid="orcamentos-toggle">
      <button
        type="button"
        className="mes-toggle__cab"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((v) => !v)}
      >
        <Target size={20} weight="duotone" aria-hidden />
        <span className="mes-toggle__titulo">Orçamentos</span>
        <span className="t-body-sm t-muted mes-toggle__resumo">
          {linhas.length === 0 ? "nenhum neste mês" : `${brl(Math.max(total - gasto, 0))} livres`}
        </span>
        <CaretDown size={18} weight="bold" className="mes-toggle__seta" aria-hidden />
      </button>
      {aberto && (
        <div id={id} className="fi-stack" style={{ marginTop: 12 }}>
          {linhas.length === 0 && (
            <p className="t-body-sm t-muted">
              Nenhuma categoria com orçamento em {nomeDoMes(mes)}.
            </p>
          )}
          {linhas.length > 0 && (
            <ul className="orc-lista" data-testid="orcamentos-lista">
              {linhas.map(({ c, o, uso }) => (
                <li key={c.categoriaId}>
                  <span className="orc-lista__nome">{c.nome}</span>
                  <span className="t-body-sm t-money">
                    {brl(c.total)} <span className="t-muted">de</span>{" "}
                    <OrcEditavel
                      valor={o}
                      prefixo=""
                      rotulo={`Orçamento de ${c.nome} em ${nomeDoMes(mes)}`}
                      aoSalvar={(v) =>
                        void gravar(
                          c.categoriaId,
                          v,
                          v > 0 ? "Orçamento salvo" : "Orçamento removido",
                        )
                      }
                    />
                  </span>
                  <span
                    className="t-caption"
                    style={{ color: uso > 1 ? "var(--color-error-fg)" : "var(--color-text-muted)" }}
                  >
                    {uso > 1 ? `passou ${brl(c.total - o)}` : `livre ${brl(o - c.total)}`}
                  </span>
                  <span className="mes-bar orc-lista__barra" aria-hidden>
                    <span
                      className="mes-bar__pago"
                      style={{
                        width: `${Math.min(uso * 100, 100)}%`,
                        background:
                          uso > 1
                            ? "var(--color-error-fg)"
                            : uso >= 0.8
                              ? "var(--color-warning-fg, var(--color-accent))"
                              : undefined,
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {r.reservas.length > 0 && (
            <div className="fi-stack" style={{ gap: 4 }} data-testid="reservas-do-mes">
              <span className="t-caption t-muted">
                Reservas de gasto: o que ainda resta do previsto (cada gasto abate)
              </span>
              {r.reservas.map((x) => (
                <div key={x.id} className="fi-row fi-row--between">
                  <span className="t-body-sm">{x.nome}</span>
                  <b className="t-body-sm t-money">{brl(x.restante)}</b>
                </div>
              ))}
            </div>
          )}
          {novaCat === null ? (
            <div>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus size={16} />}
                onClick={() => {
                  setNovaCat("");
                  setNovoValor(0);
                }}
                data-testid="orc-adicionar"
              >
                Adicionar orçamento
              </Button>
            </div>
          ) : (
            <div className="orc-novo" data-testid="orc-novo">
              <Combobox
                value={novaCat}
                onChange={(e) => setNovaCat(e.target.value)}
                placeholder="Categoria"
                opcoes={semOrc.map((c) => ({
                  value: c.id,
                  label: c.nome,
                  sub: c.grupo ?? undefined,
                }))}
                aria-label="Categoria do orçamento"
              />
              <ValorInput
                value={novoValor}
                onChange={setNovoValor}
                aria-label={`Orçamento em ${nomeDoMes(mes)}`}
              />
              <span className="fi-row">
                <Button
                  size="sm"
                  disabled={!novaCat || novoValor <= 0}
                  onClick={() =>
                    void gravar(novaCat, novoValor, "Orçamento adicionado").then(() =>
                      setNovaCat(null),
                    )
                  }
                  data-testid="orc-novo-salvar"
                >
                  Salvar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setNovaCat(null)}>
                  Cancelar
                </Button>
              </span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/* ───── Pizza por categoria ───── */
const LIMITE_FATIA = 0.03; // fatias menores que 3% do total se juntam em "Outras" no desenho (a lista ao lado mostra todas)

function Categorias({
  r,
  vista,
  sel,
  setSel,
  orc,
  mes,
  aoMudarOrc,
}: {
  r: ReturnType<typeof calcularMes>;
  vista: "saida" | "entrada";
  sel: Set<string>;
  setSel: (s: Set<string>) => void;
  orc: OrcamentosPorMes;
  mes: string;
  aoMudarOrc: () => void;
}) {
  const lista = (vista === "saida" ? r.categoriasSaida : r.categoriasEntrada).filter(
    (c) => c.total > 0,
  );
  const total = lista.reduce((a, c) => a + c.total, 0);
  const [todasNaLegenda, setTodasNaLegenda] = useState(false);
  const [expandida, setExpandida] = useState(false); // padrão: só as maiores (3 no celular, 6 no PC); "Expandir" mostra todas
  const topo = useCelular() ? 3 : 6;
  useEffect(() => setExpandida(false), [mes, vista]);
  const titulo = vista === "saida" ? "Gastos por categoria" : "Entradas por categoria";
  if (!total)
    return (
      <Card>
        <h2 className="t-h3">{titulo}</h2>
        <p className="t-body t-muted" style={{ padding: "16px 0" }}>
          {vista === "saida" ? "Nenhuma despesa neste mês." : "Nenhuma entrada neste mês."}
        </p>
      </Card>
    );
  const R = 120,
    C = 130;
  const alternar = (ks: string[]) => {
    const n = new Set(sel);
    const todas = ks.every((k) => n.has(k));
    ks.forEach((k) => (todas ? n.delete(k) : n.add(k)));
    setSel(n);
  };
  const escolhidas = lista.filter((c) => sel.has(chave(c.categoriaId)));
  const somaSel = escolhidas.reduce((a, c) => a + c.total, 0);
  // orçamento do mês das categorias marcadas (só nas saídas e só as que têm orçamento): total e quanto ainda está livre
  const orcSel = vista === "saida" && sel.size > 0 ? orcamentoLivre(orc, mes, escolhidas) : null;
  // desenho: fatias grandes + "Outras" (se sobrar mais de uma pequena)
  const grandes = lista.filter((c) => c.total / total >= LIMITE_FATIA);
  const pequenas = lista.filter((c) => c.total / total < LIMITE_FATIA);
  const juntar = pequenas.length >= 2;
  type Fatia = { chaves: string[]; nome: string; valor: number; cor: string };
  const fatias: Fatia[] = [
    ...(juntar ? grandes : lista).map((c) => ({
      chaves: [chave(c.categoriaId)],
      nome: c.nome,
      valor: c.total,
      cor: corDe(c, lista.indexOf(c)),
    })),
    ...(juntar
      ? [
          {
            chaves: pequenas.map((c) => chave(c.categoriaId)),
            nome: `Outras (${pequenas.length})`,
            valor: pequenas.reduce((a, c) => a + c.total, 0),
            cor: "var(--chart-9)",
          },
        ]
      : []),
  ];
  let ang = -Math.PI / 2;
  const caminhos = fatias.map((f, i) => {
    const arco = (f.valor / total) * Math.PI * 2;
    const p = (a: number) =>
      `${(C + R * Math.cos(a)).toFixed(2)} ${(C + R * Math.sin(a)).toFixed(2)}`;
    const d =
      fatias.length === 1
        ? `M${C - R} ${C}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`
        : `M${C} ${C}L${p(ang)}A${R} ${R} 0 ${arco > Math.PI ? 1 : 0} 1 ${p(ang + arco)}Z`;
    ang += arco;
    const marcada = f.chaves.every((k) => sel.has(k));
    return (
      <path
        key={f.chaves.join("|") + i}
        d={d}
        fill={f.cor}
        className={sel.size ? (marcada ? "is-sel" : "is-dim") : undefined}
        onClick={() => alternar(f.chaves)}
        aria-hidden
      >
        <title>
          {f.nome}: {brl(f.valor)}
        </title>
      </path>
    );
  });
  return (
    <Card className="fi-stack" data-testid="pizza">
      <div className="fi-row fi-row--between fi-row--wrap">
        <h2 className="t-h3">{titulo}</h2>
        <span className="t-caption t-muted">
          Marque uma ou mais categorias para filtrar e somar
        </span>
      </div>
      <div className="mes-pizza">
        <svg
          viewBox="0 0 260 260"
          className="mes-pizza__svg"
          role="img"
          aria-label={`${titulo}: total ${brl(total)}`}
        >
          {caminhos}
          <circle cx={C} cy={C} r="62" className="mes-pizza__furo" pointerEvents="none" />
          <text
            x={C}
            y={orcSel ? C - 14 : C + 2}
            className="mes-pizza__total"
            textAnchor="middle"
            pointerEvents="none"
          >
            {brl(sel.size ? somaSel : total)}
          </text>
          <text
            x={C}
            y={orcSel ? C + 2 : C + 20}
            className="mes-pizza__sub"
            textAnchor="middle"
            pointerEvents="none"
          >
            {sel.size === 0
              ? "total do mês"
              : escolhidas.length === 1
                ? escolhidas[0]!.nome
                : `${escolhidas.length} categorias`}
          </text>
          {orcSel && (
            <>
              <text
                x={C}
                y={C + 17}
                className="mes-pizza__orc"
                textAnchor="middle"
                pointerEvents="none"
                data-testid="pizza-orc-total"
              >
                Orç. total {brl(orcSel.total)}
              </text>
              <text
                x={C}
                y={C + 30}
                className={`mes-pizza__orc ${orcSel.livre < 0 ? "is-passou" : ""}`}
                textAnchor="middle"
                pointerEvents="none"
                data-testid="pizza-orc-livre"
              >
                {orcSel.livre < 0
                  ? `Passou ${brl(-orcSel.livre)}`
                  : `Orç. livre ${brl(orcSel.livre)}`}
              </text>
            </>
          )}
        </svg>
        <ul className="mes-leg-lista" data-testid="legenda">
          {(sel.size > 0 && !todasNaLegenda
            ? lista.filter((c) => sel.has(chave(c.categoriaId)))
            : expandida || sel.size > 0
              ? lista
              : [...lista].sort((a, b) => b.total - a.total).slice(0, topo)
          ).map((c) => (
            <Legenda
              key={chave(c.categoriaId)}
              c={c}
              i={lista.indexOf(c)}
              total={total}
              sel={sel.has(chave(c.categoriaId))}
              onClick={() => alternar([chave(c.categoriaId)])}
              ganho={vista === "entrada"}
            />
          ))}
        </ul>
      </div>
      {vista === "saida" && escolhidas.length === 1 && escolhidas[0]!.categoriaId && (
        <p className="t-caption t-muted orc-linha-mes" data-testid="orc-da-categoria">
          Orçamento de {escolhidas[0]!.nome} em {nomeDoMes(mes)}:{" "}
          <OrcEditavel
            valor={orcamentoDoMes(orc, escolhidas[0]!.categoriaId, mes) ?? 0}
            prefixo=""
            rotulo={`Orçamento de ${escolhidas[0]!.nome} em ${nomeDoMes(mes)}`}
            aoSalvar={(c) => {
              void ajustarOrcamentoDoMes(escolhidas[0]!.categoriaId!, mes, c).then(
                aoMudarOrc,
                () => undefined,
              );
            }}
          />
        </p>
      )}
      {sel.size === 0 && lista.length > topo && (
        <button
          type="button"
          className="mes-chip mes-leg-todas"
          aria-expanded={expandida}
          data-testid="legenda-expandir"
          onClick={() => setExpandida((v) => !v)}
        >
          {expandida ? "Recolher" : `Expandir (todas as categorias: ${lista.length})`}
        </button>
      )}
      {sel.size > 0 && lista.length > escolhidas.length && (
        <button
          type="button"
          className="mes-chip mes-leg-todas"
          data-testid="legenda-todas"
          onClick={() => setTodasNaLegenda((v) => !v)}
        >
          {todasNaLegenda
            ? "Mostrar só as selecionadas"
            : `Mostrar todas as categorias (${lista.length})`}
        </button>
      )}
    </Card>
  );
}

function Legenda({
  c,
  i,
  total,
  sel,
  onClick,
  ganho,
}: {
  c: FatiaCategoria;
  i: number;
  total: number;
  sel: boolean;
  onClick: () => void;
  ganho: boolean;
}) {
  const nivel =
    c.uso === null ? null : ganho ? "ok" : c.uso >= 1 ? "bad" : c.uso >= 0.8 ? "warn" : "ok";
  const temInfo = c.previsto > 0 || c.esporadica || c.uso !== null;
  return (
    <li className="mes-leg-li">
      <button
        type="button"
        className={sel ? "mes-leg-item is-sel" : "mes-leg-item"}
        aria-pressed={sel}
        onClick={onClick}
      >
        <span className="mes-dot" style={{ background: corDe(c, i) }} aria-hidden />
        <span className="mes-leg-item__nome">{c.nome}</span>
        <span className="t-money">{brl(c.total)}</span>
        <span className="mes-leg-item__pct t-caption t-muted">
          {Math.round((c.total / total) * 100)}%
        </span>
      </button>
      {!temInfo && <span className="info-pop info-pop--vazio" aria-hidden />}
      {temInfo && (
        <InfoPop
          titulo={c.nome}
          resumo={[
            c.previsto > 0 ? `${brl(c.previsto)} previsto` : null,
            c.esporadica ? "esporádica" : null,
            c.uso !== null ? `${Math.round(c.uso * 100)}%` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {c.previsto > 0 && (
            <p>
              <b>{brl(c.previsto)}</b> previsto
            </p>
          )}
          {c.esporadica && <p>Categoria esporádica</p>}
          {c.uso !== null &&
            (ganho ? (
              <p className="mes-leg-item__orc" data-tone={nivel}>
                {Math.round(c.uso * 100)}% da meta de {brl(c.orcamento)}
              </p>
            ) : (
              <p className="mes-leg-item__orc" data-tone={nivel}>
                No ano: {brl(c.acumuladoAno)} de {brl(c.orcamentoAnual)} ({Math.round(c.uso * 100)}
                %)
              </p>
            ))}
        </InfoPop>
      )}
    </li>
  );
}

/* ───── Tabela ───── */
export type VistaDaTabela = "saida" | "entrada" | "todos" | "transferencia";
type ColunaOrdem = "data" | "conta" | "categoria" | "valor" | "nota" | "status";
type Ordem = { col: ColunaOrdem; dir: "asc" | "desc" } | null;

export function Tabela({
  periodo = "do mês",
  comAno = false,
  mes,
  r,
  vista,
  sel,
  setSel,
  situacao,
  setSituacao,
  filtros,
  setFiltros,
  onAbrir,
  onMudou,
}: {
  filtros: Filtros;
  setFiltros: (f: Filtros) => void;
  situacao: "todos" | "pendente" | "pago";
  setSituacao: (s: "todos" | "pendente" | "pago") => void;
  mes: string;
  r: ItensDaTabela;
  vista: VistaDaTabela;
  sel: Set<string>;
  setSel: (s: Set<string>) => void;
  onAbrir: (l: Lancamento) => void;
  onMudou: () => void;
  periodo?: string;
  comAno?: boolean;
}) {
  const { conta, categoria } = useFinancas();
  const [ordem, setOrdem] = useState<Ordem>(null);
  useEffect(() => setOrdem(null), [vista]);
  const base = useMemo(
    () =>
      vista === "saida"
        ? r.itensSaida
        : vista === "entrada"
          ? r.itensEntrada
          : vista === "transferencia"
            ? (r.itensTransferencia ?? [])
            : [
                ...r.itensSaida,
                ...r.itensEntrada.map((i) => ({ ...i, valor: -i.valor })),
                ...(r.itensTransferencia ?? []),
              ].sort((a, b) => b.l.data.localeCompare(a.l.data)),
    [r, vista],
  );
  const cats = (
    vista === "saida"
      ? r.categoriasSaida
      : vista === "entrada"
        ? r.categoriasEntrada
        : vista === "todos"
          ? [...r.categoriasSaida, ...r.categoriasEntrada]
          : []
  ).filter((c) => c.total > 0);
  const [selecionando, setSelecionando] = useState(false);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [emMassa, setEmMassa] = useState<Lancamento[] | null>(null);
  const [soMarcados, setSoMarcados] = useState(false);
  useEffect(() => {
    setSelecionando(false);
    setMarcados(new Set());
    setSoMarcados(false);
  }, [vista]);
  useEffect(() => {
    if (marcados.size === 0) setSoMarcados(false);
  }, [marcados]);
  const ancora = useRef<{ k: number; marca: boolean; base: Set<string> } | null>(null);
  const arrastou = useRef(false);
  useEffect(() => {
    const fim = () => {
      ancora.current = null;
    };
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Element | null;
      if (!alvo || alvo.closest('[data-testid="tabela-mes"], [role="dialog"], dialog, [popover]'))
        return;
      setSelecionando(false);
      setMarcados(new Set());
      setSoMarcados(false);
    };
    window.addEventListener("mouseup", fim);
    document.addEventListener("dblclick", fora);
    return () => {
      window.removeEventListener("mouseup", fim);
      document.removeEventListener("dblclick", fora);
    };
  }, []);
  const marcar = (id: string) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toast = useToast();
  const [pagando, setPagando] = useState<Set<string>>(new Set());
  const pagar = async (ls: Lancamento[]) => {
    const alvo = semParcelaRepetida(ls.filter((l) => l.status === "pendente"));
    if (alvo.length === 0) return;
    setPagando((s) => new Set([...s, ...alvo.map((l) => l.id)]));
    const { ok, falhas } = await emLotes(alvo, pagarLancamento);
    setPagando(new Set());
    if (ok) toast(`${ok} ${ok === 1 ? "lançamento marcado" : "lançamentos marcados"} como pago.`);
    if (falhas.length) toast(`Não consegui marcar ${falhas.length}: ${falhas[0]}`);
    setMarcados(new Set());
    onMudou();
  };
  const [busca, setBusca] = useState("");
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    setBusca("");
    setBuscando(false);
  }, [vista]);
  const norm = (t: string) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const termos = norm(busca).split(/\s+/).filter(Boolean);
  const [abrindoFiltro, setAbrindoFiltro] = useState(false);
  const nFiltros = contarFiltros(filtros);
  const porCategoria = base.filter(
    (i) =>
      passaNosFiltros(filtros, {
        data: i.l.data,
        valor: i.valor,
        nota: i.l.nota,
        contaId: i.l.account_id,
        categoriaId: i.categoriaId,
        grupo: categoria(i.l.category_id)?.grupo ?? null,
      }) &&
      (sel.size === 0 || sel.has(chave(i.categoriaId))) &&
      (situacao === "todos" ||
        (situacao === "pendente" ? i.l.status === "pendente" : i.l.status !== "pendente")),
  );
  const texto = (i: ItemConsumo) =>
    norm(
      [
        categoria(i.l.category_id)?.nome ?? "Sem categoria",
        conta(i.l.account_id)?.nome ?? "",
        i.l.nota ?? "",
        dataBR(i.l.data),
        brl(Math.abs(i.valor)),
        String(Math.abs(i.valor) / 100).replace(".", ","),
        i.l.status === "pendente" ? "previsto" : "",
      ].join(" | "),
    );
  const filtrados = termos.length
    ? porCategoria.filter((i) => {
        const t = texto(i);
        return termos.every((x) => t.includes(x));
      })
    : porCategoria;
  const nomeConta = (i: ItemConsumo) =>
    i.l.tipo === "transferencia"
      ? `${conta(i.l.account_id)?.nome ?? "—"} → ${conta(i.l.account_destino_id)?.nome ?? "—"}`
      : (conta(i.l.account_id)?.nome ?? "");
  const nomeCat = (i: ItemConsumo) =>
    i.l.tipo === "transferencia"
      ? "Transferência"
      : (categoria(i.l.category_id)?.nome ?? "Sem categoria");
  const chaves: Record<ColunaOrdem, (i: ItemConsumo) => string | number> = {
    data: (i) => i.l.data,
    conta: nomeConta,
    categoria: nomeCat,
    valor: (i) => i.valor,
    nota: (i) => i.l.nota ?? "",
    status: (i) => (i.l.status === "pendente" ? "1 previsto" : "2 pago"),
  };
  const itensOrdem = ordem
    ? [...filtrados].sort((a, b) => {
        const x = chaves[ordem.col](a),
          y = chaves[ordem.col](b);
        const c =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y), "pt-BR", { numeric: true, sensitivity: "base" });
        return ordem.dir === "asc" ? c : -c;
      })
    : filtrados;
  const itens = soMarcados ? itensOrdem.filter((i) => marcados.has(i.l.id)) : itensOrdem;
  const somaMarcados = itensOrdem
    .filter((i) => marcados.has(i.l.id))
    .reduce((a, i) => a + i.valor, 0);
  const comecarArrasto = (e: React.MouseEvent, k: number, id: string) => {
    if (e.button !== 0 || (e.target as Element).closest("button, input, a")) return;
    arrastou.current = false;
    ancora.current = {
      k,
      marca: !marcados.has(id),
      base: selecionando ? new Set(marcados) : new Set(),
    };
  };
  const arrastarSobre = (k: number) => {
    const a = ancora.current;
    if (!a || k === a.k) return;
    arrastou.current = true;
    if (!selecionando) setSelecionando(true);
    const n = new Set(a.base);
    for (let x = Math.min(a.k, k); x <= Math.max(a.k, k); x++) {
      const id = itens[x]?.l.id;
      if (!id) continue;
      if (a.marca) n.add(id);
      else n.delete(id);
    }
    setMarcados(n);
  };
  /** 1 clique = crescente, 2 = decrescente, 3 = sem ordenar (volta à ordem do mês). */
  const ciclar = (col: ColunaOrdem) =>
    setOrdem((o) =>
      !o || o.col !== col ? { col, dir: "asc" } : o.dir === "asc" ? { col, dir: "desc" } : null,
    );
  const corLinha = (id: string | null) => {
    const k = cats.findIndex((c) => chave(c.categoriaId) === chave(id));
    return k < 0 ? cor(0) : corDe(cats[k]!, k);
  };
  const escolhidas = cats.filter((c) => sel.has(chave(c.categoriaId)));
  const somaFiltro = filtrados.reduce((a, i) => a + i.valor, 0);
  const rotuloValor = vista === "saida" ? "Custo" : "Valor";
  const cab = ({ col, texto, classe }: { col: ColunaOrdem; texto: string; classe?: string }) => {
    const ativo = ordem?.col === col ? ordem.dir : null;
    return (
      <th
        className={classe}
        aria-sort={ativo === "asc" ? "ascending" : ativo === "desc" ? "descending" : "none"}
      >
        <button
          type="button"
          className={`mes-tab__ord ${ativo ? "is-ativo" : ""}`}
          onClick={() => ciclar(col)}
          title={
            ativo === "asc"
              ? "Ordenado do menor para o maior. Clique para inverter."
              : ativo === "desc"
                ? "Ordenado do maior para o menor. Clique para tirar a ordem."
                : "Clique para ordenar"
          }
        >
          {texto}
          <span className="mes-tab__seta" aria-hidden>
            {ativo === "asc" ? (
              <CaretUp size={12} weight="bold" />
            ) : ativo === "desc" ? (
              <CaretDown size={12} weight="bold" />
            ) : (
              <CaretUpDown size={12} />
            )}
          </span>
        </button>
      </th>
    );
  };
  const linha = (i: ItemConsumo, k: number) => {
    const l = i.l;
    const nome = nomeCat(i);
    return (
      <tr
        key={l.id}
        className={marcados.has(l.id) ? "is-marcado" : undefined}
        onMouseDown={(e) => comecarArrasto(e, k, l.id)}
        onMouseEnter={() => arrastarSobre(k)}
        onClick={() => {
          if (arrastou.current) {
            arrastou.current = false;
            return;
          }
          if (selecionando) marcar(l.id);
          else onAbrir(l);
        }}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (selecionando) marcar(l.id);
            else onAbrir(l);
          }
        }}
        aria-label={`${selecionando ? "Selecionar" : "Editar"} ${nome}, ${brl(Math.abs(i.valor))}`}
      >
        {selecionando && (
          <td className="mes-tab__sel" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              className="ano-tab__check"
              checked={marcados.has(l.id)}
              onChange={() => marcar(l.id)}
              aria-label={`Selecionar ${nome}, ${brl(Math.abs(i.valor))}`}
            />
          </td>
        )}
        <td className="mes-tab__d">{comAno ? dataBR(l.data) : dataCurta(l.data)}</td>
        <td className="mes-tab__c">{nomeConta(i) || "—"}</td>
        <td>
          <span className="mes-tag">
            <span className="mes-dot" style={{ background: corLinha(i.categoriaId) }} aria-hidden />
            {nome}
            {l.parcela_total ? (
              <span className="t-caption t-muted">
                {" "}
                {l.parcela_atual}/{l.parcela_total}
              </span>
            ) : null}
          </span>
          <span className="mes-tab__sub t-caption t-muted">{conta(l.account_id)?.nome ?? ""}</span>
        </td>
        <td
          className="mes-tab__v t-money"
          style={i.valor < 0 ? { color: "var(--color-success-fg)" } : undefined}
        >
          {i.valor < 0 ? "+ " : ""}
          {brl(Math.abs(i.valor))}
        </td>
        <td className="mes-tab__s" data-testid="status-linha">
          {l.status === "pendente" ? (
            <span className="mes-status">
              <Badge tone="warning">previsto</Badge>{" "}
              <button
                type="button"
                className="mes-pagar"
                data-testid="pagar-linha"
                disabled={pagando.has(l.id)}
                onClick={(e) => {
                  e.stopPropagation();
                  // A venda abre a parcela: confere valor, dia e forma antes de dar baixa.
                  if (l.origem === "venda") onAbrir(l);
                  else void pagar([l]);
                }}
                aria-label={
                  l.origem === "venda"
                    ? `Receber ${nome}, ${brl(Math.abs(i.valor))}`
                    : `Marcar ${nome}, ${brl(Math.abs(i.valor))} como pago`
                }
              >
                {pagando.has(l.id) ? "…" : l.origem === "venda" ? "Receber" : "Pagar"}
              </button>
            </span>
          ) : (
            <Badge tone="success">pago</Badge>
          )}
        </td>
        <td className="mes-tab__n t-muted" title={l.nota ?? undefined}>
          {l.nota ?? ""}
        </td>
      </tr>
    );
  };
  const filtrado = nFiltros > 0 || sel.size > 0 || situacao !== "todos" || termos.length > 0;
  const somaItens = itens.reduce((a, i) => a + i.valor, 0);
  // com entradas e saídas juntas o total é o RESULTADO (entrada soma, saída tira); os itens guardam o contrário
  const emSaldo = (v: number) => (vista === "todos" ? -v : v);
  const totalPrev = itens.filter((i) => i.l.status === "pendente").reduce((a, i) => a + i.valor, 0);
  const totalPago = somaItens - totalPrev;
  const temMisto =
    itens.some((i) => i.l.status === "pendente") && itens.some((i) => i.l.status !== "pendente");
  const tituloBase =
    vista === "saida"
      ? "Despesas"
      : vista === "entrada"
        ? "Entradas"
        : vista === "transferencia"
          ? "Transferências"
          : "Lançamentos";
  return (
    <Card className="fi-stack" data-testid="tabela-mes">
      <div className="fi-row fi-row--between mes-topo">
        <h2 className="t-h3">
          {sel.size === 0
            ? `${tituloBase} ${periodo}`
            : escolhidas.length === 1
              ? `${tituloBase}: ${escolhidas[0]!.nome}`
              : `${tituloBase}: ${escolhidas.length} categorias`}
        </h2>
        <div className="fi-row" style={{ gap: 4, flex: "none" }}>
          {!buscando && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Buscar"
              data-testid="abrir-busca"
              onClick={() => setBuscando(true)}
            >
              <MagnifyingGlass size={20} aria-hidden />
            </Button>
          )}
          <MenuAcoesMes
            mes={mes}
            selecionando={selecionando}
            onSelecionar={() => {
              setSelecionando((v) => !v);
              setMarcados(new Set());
            }}
          />
        </div>
      </div>
      {buscando && (
        <div className="mes-busca" style={{ width: "100%" }}>
          <MagnifyingGlass size={16} aria-hidden />
          <input
            autoFocus
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setBusca("");
                setBuscando(false);
              }
            }}
            placeholder="Buscar categoria, conta, anotação, valor…"
            aria-label="Buscar nas despesas do mês"
            data-testid="busca-mes"
          />
          <button
            type="button"
            className="mes-busca__x"
            aria-label="Fechar busca"
            onClick={() => {
              setBusca("");
              setBuscando(false);
            }}
          >
            <X size={14} weight="bold" />
          </button>
        </div>
      )}
      <div
        className="mes-filtros"
        role="group"
        aria-label="Filtrar por situação"
        data-testid="filtro-situacao"
      >
        {(
          [
            ["todos", "Todos"],
            ["pendente", "Previstos"],
            ["pago", "Pagos"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            className={`mes-chip ${situacao === k ? "is-ativo" : ""}`}
            aria-pressed={situacao === k}
            data-testid={`situacao-${k}`}
            onClick={() => setSituacao(k)}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          className={`mes-chip mes-chip--icone ${nFiltros ? "is-ativo" : ""}`}
          aria-label={nFiltros ? `Filtrar (${nFiltros} ativos)` : "Filtrar"}
          title="Filtrar"
          data-testid="abrir-filtro"
          onClick={() => setAbrindoFiltro(true)}
        >
          <Funnel size={16} aria-hidden />
          {nFiltros ? <span className="mes-filtros__n">{nFiltros}</span> : null}
        </button>
        {nFiltros > 0 && (
          <button
            type="button"
            className="mes-chip"
            data-testid="limpar-filtros"
            onClick={() => setFiltros(SEM_FILTROS)}
          >
            <X size={14} weight="bold" aria-hidden />
            Limpar filtros
          </button>
        )}
        {sel.size > 0 && (
          <button type="button" className="mes-chip" onClick={() => setSel(new Set())}>
            <X size={14} weight="bold" aria-hidden />
            Limpar categorias{escolhidas.length > 1 ? ` (${escolhidas.length})` : ""}
          </button>
        )}
      </div>
      {selecionando && marcados.size > 0 && (
        <BarraFlutuante
          n={marcados.size}
          nome={{ um: "selecionado", varios: "selecionados", regiao: "Lançamentos selecionados" }}
          botao="Editar"
          alta
          total={<ResumoDaSelecao itens={itens.filter((i) => marcados.has(i.l.id))} />}
          ancora={() => document.querySelector<HTMLElement>('[data-testid="tabela-mes"] thead')}
          onAlterar={() => setEmMassa(itens.filter((i) => marcados.has(i.l.id)).map((i) => i.l))}
          onLimpar={() => setMarcados(new Set())}
        >
          <button
            type="button"
            className="sel-flutua__btn"
            aria-pressed={soMarcados}
            onClick={() => setSoMarcados((v) => !v)}
            data-testid="so-selecionados"
          >
            <span>{soMarcados ? "Ver todos" : "Só estes"}</span>
          </button>
          {itens.some((i) => marcados.has(i.l.id) && i.l.status === "pendente") && (
            <button
              type="button"
              className="sel-flutua__btn"
              onClick={() => void pagar(itens.filter((i) => marcados.has(i.l.id)).map((i) => i.l))}
              data-testid="pagar-selecionados"
            >
              <span>Pagar</span>
            </button>
          )}
        </BarraFlutuante>
      )}
      {termos.length > 0 && (
        <p className="t-body-sm t-muted" data-testid="soma-busca">
          {filtrados.length} {filtrados.length === 1 ? "resultado" : "resultados"} para “
          {busca.trim()}” · soma <b className="t-money">{brl(somaFiltro)}</b>
        </p>
      )}
      {sel.size > 0 && (
        <p className="t-body-sm t-muted" data-testid="soma-filtro">
          {escolhidas.map((c) => c.nome).join(", ")} · {filtrados.length}{" "}
          {filtrados.length === 1 ? "lançamento" : "lançamentos"} · soma{" "}
          <b className="t-money">{brl(somaFiltro)}</b>
        </p>
      )}
      {itens.length === 0 ? (
        <EmptyState icon={<CreditCard size={28} />} title="Nada para mostrar">
          {termos.length
            ? "Nenhum lançamento encontrado para essa busca."
            : `Sem lançamentos ${periodo === "do mês" ? "neste mês" : "no período"} ${sel.size ? "nessas categorias" : ""} ${situacao === "pendente" ? " previstos" : situacao === "pago" ? "pagos" : ""}.`}
        </EmptyState>
      ) : (
        <div className="mes-tab__rolagem">
          <table className="mes-tab mes-tab--lanc">
            <thead>
              <tr>
                {selecionando && (
                  <th className="mes-tab__sel">
                    <input
                      type="checkbox"
                      className="ano-tab__check"
                      checked={itens.length > 0 && itens.every((i) => marcados.has(i.l.id))}
                      onChange={(e) =>
                        setMarcados(
                          e.target.checked ? new Set(itens.map((i) => i.l.id)) : new Set(),
                        )
                      }
                      aria-label="Selecionar todos os lançamentos da tabela"
                    />
                  </th>
                )}
                {cab({ col: "data", texto: "Data" })}
                {cab({ col: "conta", texto: "Conta", classe: "mes-tab__c" })}
                {cab({ col: "categoria", texto: "Categoria" })}
                {cab({ col: "valor", texto: rotuloValor, classe: "mes-tab__v" })}
                {cab({ col: "status", texto: "Status", classe: "mes-tab__s" })}
                {cab({ col: "nota", texto: "Anotação", classe: "mes-tab__n" })}
              </tr>
            </thead>
            <tbody className={selecionando ? "is-selecionando" : undefined}>
              {itens.map((i, k) => linha(i, k))}
            </tbody>
            <tfoot>
              <tr className="mes-total" data-testid="total-filtrado">
                {selecionando && <td className="mes-tab__sel" />}
                <td className="mes-tab__d">
                  <b>Total</b>
                </td>
                <td className="mes-tab__c" data-testid="total-contagem">
                  <b>
                    {itens.length} {itens.length === 1 ? "lançamento" : "lançamentos"}
                  </b>
                </td>
                <td className="t-caption t-muted">
                  {filtrado ? "do filtro" : "da tabela"}
                  {temMisto
                    ? ` · ${brl(emSaldo(totalPago))} pagos ${emSaldo(totalPrev) < 0 ? "−" : "+"} ${brl(Math.abs(totalPrev))} previstos`
                    : ""}
                  <span className="mes-tab__sub">
                    <b>
                      {itens.length} {itens.length === 1 ? "lançamento" : "lançamentos"}
                    </b>
                  </span>
                </td>
                <td className="mes-tab__v t-money">
                  <b data-testid="total-filtrado-valor">{brl(emSaldo(somaItens))}</b>
                </td>
                <td className="mes-tab__s" />
                <td className="mes-tab__n" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <FiltroLancamentos
        aberto={abrindoFiltro}
        onClose={() => setAbrindoFiltro(false)}
        filtros={filtros}
        onAplicar={setFiltros}
        contas={[
          ...new Map(
            base
              .filter((i) => i.l.account_id)
              .map((i) => [
                i.l.account_id as string,
                { id: i.l.account_id as string, nome: conta(i.l.account_id)?.nome ?? "Conta" },
              ]),
          ).values(),
        ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
        grupos={[...new Set(base.map((i) => categoria(i.l.category_id)?.grupo ?? "Sem grupo"))]
          .sort((a, b) => a.localeCompare(b, "pt-BR"))
          .map((g) => ({ id: g, nome: g }))}
        categorias={cats
          .map((c) => ({ id: chave(c.categoriaId), nome: c.nome }))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
      />
      <EditarEmMassa
        itens={emMassa}
        onClose={() => setEmMassa(null)}
        onMudou={() => {
          setMarcados(new Set());
          setSelecionando(false);
          onMudou();
        }}
      />
    </Card>
  );
}

/** O que a barra de seleção mostra: com entradas e saídas juntas, cada soma e o total (entradas − saídas); com um tipo só, a soma. */
function ResumoDaSelecao({ itens }: { itens: ItemConsumo[] }) {
  const ent = itens.filter((i) => i.l.tipo === "entrada" && !i.cartaoId),
    tra = itens.filter((i) => i.l.tipo === "transferencia");
  const sai = itens.filter(
    (i) =>
      (i.l.tipo !== "entrada" && i.l.tipo !== "transferencia") ||
      (i.l.tipo === "entrada" && i.cartaoId),
  );
  const somaEnt = ent.reduce((a, i) => a + Math.abs(i.valor), 0),
    somaSai = sai.reduce((a, i) => a + i.valor, 0),
    somaTra = tra.reduce((a, i) => a + Math.abs(i.valor), 0);
  const tipos = [ent.length, sai.length, tra.length].filter((n) => n > 0).length;
  if (tipos <= 1)
    return (
      <span data-testid="soma-selecionados">
        Soma {brl(ent.length ? somaEnt : sai.length ? somaSai : somaTra)}
      </span>
    );
  const total = somaEnt - somaSai;
  return (
    <span
      className="sel-flutua__duas"
      data-testid="soma-selecionados"
      title={`Entradas ${brl(somaEnt)} · Saídas ${brl(somaSai)}${tra.length ? ` · Transferências ${brl(somaTra)}` : ""} · Total ${brl(total)}`}
    >
      <span>
        {ent.length > 0 && <>Entradas {brl(somaEnt)}</>}
        {ent.length > 0 && sai.length > 0 && " · "}
        {sai.length > 0 && <>Saídas {brl(somaSai)}</>}
        {tra.length > 0 && (
          <>
            {" · "}Transf. {brl(somaTra)}
          </>
        )}
      </span>
      <b>
        Total {total < 0 ? "−" : ""}
        {brl(Math.abs(total))}
      </b>
    </span>
  );
}

/** Menu "⋯" do cartão de lançamentos: lançar saída, lançar entrada e editar vários (a busca fica solta ao lado). */
function MenuAcoesMes({
  mes,
  selecionando,
  onSelecionar,
}: {
  mes: string;
  selecionando: boolean;
  onSelecionar: () => void;
}) {
  const gatilho = useRef<HTMLButtonElement>(null);
  const { ref, aberto, setAberto } = usePopover(gatilho, { largura: 220 });
  return (
    <>
      <button
        ref={gatilho}
        type="button"
        className="fi-btn fi-btn--ghost fi-btn--icon"
        aria-label="Mais ações"
        aria-haspopup="menu"
        aria-expanded={aberto}
        data-testid="menu-acoes-mes"
        onClick={() => setAberto(!aberto)}
      >
        <DotsThreeVertical size={22} weight="bold" aria-hidden />
      </button>
      <div ref={ref} popover="auto" role="menu" className="fi-pop mes-menu">
        <Link
          role="menuitem"
          className="mes-menu__item"
          to={`/financas/lancar?mes=${mes}&tipo=saida`}
          data-testid="lancar-saida-mes"
        >
          <Minus size={18} weight="bold" aria-hidden />
          Lançar saída
        </Link>
        <Link
          role="menuitem"
          className="mes-menu__item"
          to={`/financas/lancar?mes=${mes}&tipo=entrada`}
          data-testid="lancar-entrada-mes"
        >
          <Plus size={18} weight="bold" aria-hidden />
          Lançar entrada
        </Link>
        <button
          type="button"
          role="menuitem"
          className="mes-menu__item"
          aria-pressed={selecionando}
          data-testid="editar-varios-mes"
          onClick={() => {
            onSelecionar();
            setAberto(false);
          }}
        >
          <PencilSimple size={18} aria-hidden />
          {selecionando ? "Sair da seleção" : "Editar vários"}
        </button>
      </div>
    </>
  );
}
