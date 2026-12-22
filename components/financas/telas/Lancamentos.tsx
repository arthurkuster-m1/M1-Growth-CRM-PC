"use client";

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "@/components/financas/rota";
import { useCelular } from "@/hooks/motor/useCelular";
import {
  Card,
  MultiSelect,
  NavegadorDeAno,
  NavegadorDeMes,
  Input,
  Page,
  Segmented,
  Select,
  Skeleton,
  Stat,
  brl,
} from "@/components/financas/kit";
import { listarParaHistorico, useFinancas, useLista, type Lancamento } from "@/lib/financas/dados";
import { mesAnterior, mesAtual, mesSeguinte, mesValido, nomeDoMes } from "@/lib/financas/formato";
import { itensDoPeriodo } from "@/lib/financas/historico";
import { useDescricao } from "./LancamentoItem";
import { EditarLancamento } from "./EditarLancamento";
import { Tabela, type VistaDaTabela } from "./Mes";
import { SEM_FILTROS, type Filtros } from "./FiltroLancamentos";

const Massa = lazy(() => import("./Massa").then((m) => ({ default: m.Massa })));

/** Lançamentos tem duas vistas na mesma página: a lista (tabela no formato da Visão do mês, por mês, ano ou período) e o lançamento em massa. */
export function Lancamentos() {
  const [params, setParams] = useSearchParams();
  const vista = params.get("vista") === "massa" ? "massa" : "lista";
  const mes = mesValido(params.get("mes")) ? params.get("mes")! : mesAtual();
  const contaDaUrl = params.get("conta") ?? "";
  const irPara = (m: string) =>
    setParams(contaDaUrl ? { mes: m, conta: contaDaUrl } : { mes: m }, { replace: true });
  const periodo = lerPeriodo(params);
  return (
    <Page wide>
      <div className="lanc-topo fi-capa">
        <h1 className="t-display">Lançamentos</h1>
        <div data-testid="seletores-lancamentos">
          <Segmented
            value={vista}
            onChange={(v) => setParams(v === "massa" ? { vista: "massa" } : {}, { replace: true })}
            options={[
              { value: "lista", label: "Lista" },
              { value: "massa", label: "Em massa" },
            ]}
          />
        </div>
        {vista === "lista" && (
          <div className="lanc-topo__lista" data-testid="seletores-lista">
            <SeletorDePeriodo
              periodo={periodo}
              aoMudar={(p) => setParams(paramsDoPeriodo(p, params), { replace: true })}
              mes={mes}
              irPara={irPara}
            />
          </div>
        )}
      </div>
      {vista === "massa" ? (
        <Suspense fallback={<p className="t-body t-muted">Carregando a tabela…</p>}>
          <Massa />
        </Suspense>
      ) : (
        <ListaVista
          periodo={periodo}
          tipoInicial={tipoDaUrl(params.get("tipo"))}
          catInicial={params.get("cat")}
          contaInicial={contaDaUrl}
        />
      )}
    </Page>
  );
}

const tipoDaUrl = (t: string | null): VistaDaTabela =>
  t === "entrada" || t === "saida" || t === "transferencia" ? t : "todos";

/* ───── Período: mês, ano inteiro, últimos 12 meses, últimos 2 anos ou entre dois meses ───── */
type TipoDePeriodo = "mes" | "ano" | "12m" | "2a" | "custom";
type Periodo = { tipo: TipoDePeriodo; ano: number; de: string; ate: string };
const recuar = (m: string, n: number) => {
  let x = m;
  for (let i = 0; i < n; i++) x = mesAnterior(x);
  return x;
};
const TIPOS_DE_PERIODO: TipoDePeriodo[] = ["mes", "ano", "12m", "2a", "custom"];

function lerPeriodo(p: URLSearchParams): Periodo {
  const t = p.get("periodo") as TipoDePeriodo | null;
  const tipo = t && TIPOS_DE_PERIODO.includes(t) ? t : "mes";
  const hoje = mesAtual();
  const ano = /^\d{4}$/.test(p.get("ano") ?? "") ? Number(p.get("ano")) : Number(hoje.slice(0, 4));
  if (tipo === "mes") {
    const m = mesValido(p.get("mes")) ? p.get("mes")! : hoje;
    return { tipo, ano, de: m, ate: m };
  }
  if (tipo === "ano") return { tipo, ano, de: `${ano}-01`, ate: `${ano}-12` };
  if (tipo === "12m") return { tipo, ano, de: recuar(hoje, 11), ate: hoje };
  if (tipo === "2a") return { tipo, ano, de: recuar(hoje, 23), ate: hoje };
  if (tipo === "custom") {
    const de = mesValido(p.get("de")) ? p.get("de")! : recuar(hoje, 5),
      ate = mesValido(p.get("ate")) ? p.get("ate")! : hoje;
    return de <= ate ? { tipo, ano, de, ate } : { tipo, ano, de: ate, ate: de };
  }
  return { tipo: "mes", ano, de: hoje, ate: hoje };
}
function paramsDoPeriodo(p: Periodo, atual: URLSearchParams): Record<string, string> {
  const base: Record<string, string> = {};
  const conta = atual.get("conta");
  if (conta) base.conta = conta;
  if (p.tipo === "mes") return { ...base, mes: atual.get("mes") ?? mesAtual() };
  if (p.tipo === "ano") return { ...base, periodo: "ano", ano: String(p.ano) };
  if (p.tipo === "custom") return { ...base, periodo: "custom", de: p.de, ate: p.ate };
  return { ...base, periodo: p.tipo };
}
const NOME_PERIODO: Record<TipoDePeriodo, string> = {
  mes: "Mês",
  ano: "Ano inteiro",
  "12m": "Últimos 12 meses",
  "2a": "Últimos 2 anos",
  custom: "Entre dois meses",
};

function SeletorDePeriodo({
  periodo,
  aoMudar,
  mes,
  irPara,
}: {
  periodo: Periodo;
  aoMudar: (p: Periodo) => void;
  mes: string;
  irPara: (m: string) => void;
}) {
  const celular = useCelular();
  return (
    <div className="lanc-periodo" data-testid="seletor-periodo">
      <div className="lanc-periodo__tipo">
        <Select
          aria-label="Período"
          value={periodo.tipo}
          onChange={(e) =>
            aoMudar({
              ...lerPeriodo(
                new URLSearchParams({
                  periodo: e.target.value,
                  ano: String(periodo.ano),
                  de: periodo.de,
                  ate: periodo.ate,
                }),
              ),
            })
          }
        >
          {TIPOS_DE_PERIODO.map((t) => (
            <option key={t} value={t}>
              {NOME_PERIODO[t]}
            </option>
          ))}
        </Select>
      </div>
      {periodo.tipo === "mes" && (
        <NavegadorDeMes value={mes} onChange={irPara} compacto={celular} />
      )}
      {periodo.tipo === "ano" && (
        <NavegadorDeAno
          value={periodo.ano}
          compacto={celular}
          onChange={(a) => aoMudar({ ...periodo, ano: a, de: `${a}-01`, ate: `${a}-12` })}
        />
      )}
      {periodo.tipo === "custom" && (
        <>
          <NavegadorDeMes
            compacto={celular}
            rotulo="De"
            value={periodo.de}
            onChange={(m) => aoMudar({ ...periodo, de: m, ate: m > periodo.ate ? m : periodo.ate })}
          />
          <NavegadorDeMes
            compacto={celular}
            rotulo="Até"
            value={periodo.ate}
            onChange={(m) => aoMudar({ ...periodo, ate: m, de: m < periodo.de ? m : periodo.de })}
          />
        </>
      )}
    </div>
  );
}

/** Os cartões de resumo, os filtros e a tabela (a mesma das "Despesas do mês") com todos os lançamentos do período. */
function ListaVista({
  periodo,
  tipoInicial,
  catInicial,
  contaInicial,
}: {
  periodo: Periodo;
  tipoInicial: VistaDaTabela;
  catInicial: string | null;
  contaInicial: string;
}) {
  const { contas, categorias } = useFinancas();
  const descrever = useDescricao();
  const deMes = periodo.de,
    ateMes = mesSeguinte(periodo.ate);
  const { carregando, erro, itens, recarregar } = useLista(
    () => listarParaHistorico(deMes, ateMes),
    [deMes, ateMes],
  );
  const [tipo, setTipo] = useState<VistaDaTabela>(tipoInicial);
  const [contaId, setContaId] = useState(contaInicial);
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState<Set<string>>(
    () => new Set(catInicial ? catInicial.split(",") : []),
  );
  const [situacao, setSituacao] = useState<"todos" | "pendente" | "pago">("todos");
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS);
  const [editando, setEditando] = useState<Lancamento | null>(null);
  useEffect(() => {
    setSel(new Set(catInicial ? catInicial.split(",") : []));
    setTipo(tipoInicial);
  }, [catInicial, tipoInicial]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return itens.filter(
      (l) =>
        (!contaId || l.account_id === contaId || l.account_destino_id === contaId) &&
        (sel.size === 0 || sel.has(l.category_id ?? "_sem")) &&
        (!q || `${descrever(l).titulo} ${l.nota ?? ""}`.toLowerCase().includes(q)),
    );
  }, [itens, contaId, sel, busca, descrever]);
  const r = useMemo(
    () => itensDoPeriodo({ contas, categorias, lancamentos: filtrados, de: deMes, ate: ateMes }),
    [contas, categorias, filtrados, deMes, ateMes],
  );
  const soma = (xs: { l: Lancamento; valor: number }[], pago: boolean) =>
    xs.filter((i) => (i.l.status === "pago") === pago).reduce((a, i) => a + i.valor, 0);
  const ent = { pago: soma(r.itensEntrada, true), prev: soma(r.itensEntrada, false) },
    sai = { pago: soma(r.itensSaida, true), prev: soma(r.itensSaida, false) };
  const transf = {
    pago: soma(r.itensTransferencia ?? [], true),
    prev: soma(r.itensTransferencia ?? [], false),
  };
  const rotulo =
    periodo.tipo === "mes"
      ? "do mês"
      : periodo.tipo === "ano"
        ? `de ${periodo.ano}`
        : periodo.tipo === "12m"
          ? "dos últimos 12 meses"
          : periodo.tipo === "2a"
            ? "dos últimos 2 anos"
            : `de ${nomeDoMes(periodo.de)} a ${nomeDoMes(periodo.ate)}`;
  const catsAtivas = categorias.filter((c) => c.ativa);

  return (
    <>
      <div className="fi-grid fi-grid--4">
        <Card>
          <Stat label="Entradas">
            <span
              className="t-money t-h2 t-money--fit"
              style={{ color: "var(--color-success-fg)" }}
            >
              {brl(ent.pago)}
            </span>
            {ent.prev > 0 && <span className="t-caption t-muted">+ {brl(ent.prev)} previstos</span>}
          </Stat>
        </Card>
        <Card>
          <Stat label="Saídas">
            <span className="t-money t-h2 t-money--fit">{brl(sai.pago)}</span>
            {sai.prev > 0 && <span className="t-caption t-muted">+ {brl(sai.prev)} previstos</span>}
          </Stat>
        </Card>
        <Card>
          <Stat label="Transferências">
            <span className="t-money t-h2 t-money--fit">{brl(transf.pago)}</span>
            <span className="t-caption t-muted">não contam como entrada nem saída</span>
          </Stat>
        </Card>
        <Card>
          <Stat label="Resultado (pago)">
            <span className="t-money t-h2 t-money--fit">{brl(ent.pago - sai.pago)}</span>
          </Stat>
        </Card>
      </div>

      <Card className="fi-stack">
        <Segmented
          block
          value={tipo}
          onChange={setTipo}
          options={[
            { value: "todos", label: "Todos" },
            { value: "entrada", label: "Entradas" },
            { value: "saida", label: "Saídas" },
            { value: "transferencia", label: "Transf." },
          ]}
        />
        <div className="fi-filtros">
          <Input
            type="search"
            placeholder="Buscar categoria ou anotação"
            aria-label="Buscar"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <Select aria-label="Conta" value={contaId} onChange={(e) => setContaId(e.target.value)}>
            <option value="">Todas as contas</option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Select>
          <MultiSelect
            caixas
            aria-label="Categorias"
            values={[...sel]}
            onChange={(v) => setSel(new Set(v))}
            todas="Todas as categorias"
            grupos={[
              {
                label: "Saídas",
                opcoes: [
                  ...catsAtivas
                    .filter((c) => c.tipo === "saida")
                    .map((c) => ({ value: c.id, label: c.nome })),
                  { value: "_sem", label: "Sem categoria" },
                ],
              },
              {
                label: "Entradas",
                opcoes: catsAtivas
                  .filter((c) => c.tipo === "entrada")
                  .map((c) => ({ value: c.id, label: c.nome })),
              },
            ]}
          />
        </div>
      </Card>

      {erro && (
        <p className="fi-error-text" role="alert">
          Erro ao carregar: {erro}
        </p>
      )}
      {carregando ? (
        <Card className="fi-stack">
          <Skeleton h={20} w="50%" />
          <Skeleton h={48} />
          <Skeleton h={48} />
          <Skeleton h={48} />
        </Card>
      ) : (
        <Tabela
          mes={deMes}
          periodo={rotulo}
          comAno={periodo.tipo !== "mes"}
          r={r}
          vista={tipo}
          sel={sel}
          setSel={setSel}
          situacao={situacao}
          setSituacao={setSituacao}
          filtros={filtros}
          setFiltros={setFiltros}
          onAbrir={setEditando}
          onMudou={recarregar}
        />
      )}

      <EditarLancamento l={editando} onClose={() => setEditando(null)} onMudou={recarregar} />
    </>
  );
}
