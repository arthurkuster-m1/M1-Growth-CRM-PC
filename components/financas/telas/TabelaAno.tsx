"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@/components/financas/rota";
import {
  DotsSixVertical,
  DotsThreeVertical,
  CaretDown,
  CaretUp,
  CaretUpDown,
  MagnifyingGlass,
  PencilSimple,
  Tag,
  X,
} from "@/lib/ui/icons";
import {
  Button,
  Field,
  MultiSelect,
  Segmented,
  Sheet,
  Skeleton,
  ValorInput,
  brl,
  useToast,
} from "@/components/financas/kit";
import { OrcEditavel } from "./OrcEditavel";
import { useLargurasDeColunas } from "./larguras";
import {
  ajustarOrcamentoDoMes,
  definirOrcamentoDoAno,
  listarModosOrcamento,
  listarParaHistorico,
  useFinancas,
  type ModoOrcamento,
} from "@/lib/financas/dados";
import {
  agruparDetalhes,
  detalharCategorias,
  type DetalheCategoria,
  type GrupoDetalhe,
} from "@/lib/financas/anual";
import { itensDoHistorico } from "@/lib/financas/historico";
import { mesCurto } from "@/lib/financas/formato";
import { chaveOrc, type OrcamentosPorMes } from "@/lib/financas/orcamentoCategorias";
import {
  achatar,
  chaveCat,
  chaveGrupo,
  diferenca,
  filtrarGrupos,
  ordenar,
  porMesDoGrupo,
  serie,
  seriesPorChave,
  type ColunaTabela,
  type Serie,
  type SentidoOrdem,
} from "@/lib/financas/tabelaAno";
import { corDaCategoria } from "./FormCategoria";
import { rs } from "./comuns";
import { usePopover } from "@/components/financas/kit/popover";

const nomeMes = (ano: number, m: number) =>
  mesCurto(`${ano}-${String(m).padStart(2, "0")}`).slice(0, 3);
const celula = (v: number) => (v === 0 ? <span className="t-muted">—</span> : rs(v));
const TODAS_AS_COLUNAS = ["total", "orcamento", "usado", "livre", "media", "pct", "maior"];
type Ordem = { col: ColunaTabela; dir: SentidoOrdem } | null;

/**
 * Renda por fonte / Gasto por categoria em TABELA (uma linha por categoria): colunas de resumo e, num toggle, os 12 meses; ordenar por coluna,
 * filtrar por grupos, buscar e comparar categorias (inclusive com o ano anterior). Nos gastos, cada categoria tem o ORÇAMENTO: do ano (dividido
 * pelos 12 meses) e, no mês a mês, ajustável mês a mês — sempre por um lápis pequeno, em cinza, embaixo do valor.
 */
export function TabelaAno({
  titulo,
  tipo,
  ano,
  grupos: listaBruta,
  totalGeral,
  corDe,
  vazio,
  esporadicas,
  orc,
  recarregarOrc,
}: {
  esporadicas: Set<string>;
  titulo: string;
  tipo: "entrada" | "saida";
  ano: number;
  grupos: GrupoDetalhe[];
  totalGeral: number;
  corDe: (id: string | null) => string;
  vazio: string;
  /** orçamento por categoria, mês a mês (só nos gastos) */ orc?: OrcamentosPorMes;
  recarregarOrc?: () => void;
}) {
  const { contas, categorias, categoriasDoAno, grupos } = useFinancas();
  const [filtroGrupos, setFiltroGrupos] = useState<string[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [busca, setBusca] = useState("");
  const [mesAMes, setMesAMes] = useState(false);
  const [orcMes, setOrcMes] = useState(false);
  const [modos, setModos] = useState<Record<string, ModoOrcamento>>({});
  const [versaoModos, setVersaoModos] = useState(0);
  useEffect(() => {
    if (tipo !== "saida") return;
    let vivo = true;
    listarModosOrcamento(ano).then(
      (m) => vivo && setModos(m),
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [tipo, ano, versaoModos, orc]);
  const [ficha, setFicha] = useState<{ id: string; nome: string } | null>(null);
  const [ordem, setOrdem] = useState<Ordem>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [comAnterior, setComAnterior] = useState(false);
  const [soSel, setSoSel] = useState(false); // "Filtrar selecionados": a tabela mostra só as marcadas
  const [anterior, setAnterior] = useState<{ ano: number; series: Map<string, number[]> } | null>(
    null,
  );
  const [erro, setErro] = useState<string | null>(null);
  const toast = useToast();
  const comOrc = tipo === "saida" && orc !== undefined;
  // quais colunas aparecem (e se o orçamento aparece sob os valores): lembrado neste aparelho
  const CHAVE_COLUNAS = `colunas-ano-v2-${tipo}`;
  const [cols, setCols] = useState<Set<string>>(() => {
    try {
      const g = JSON.parse(localStorage.getItem(CHAVE_COLUNAS) ?? "null") as unknown;
      return new Set(
        Array.isArray(g) ? g.filter((x): x is string => typeof x === "string") : TODAS_AS_COLUNAS,
      );
    } catch {
      return new Set(TODAS_AS_COLUNAS);
    }
  });
  const [painelColunas, setPainelColunas] = useState(false);
  const alternarColuna = (c: string) =>
    setCols((a) => {
      const n = new Set(a);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      try {
        localStorage.setItem(CHAVE_COLUNAS, JSON.stringify([...n]));
      } catch {
        /* sem armazenamento */
      }
      return n;
    });
  const mostra = (c: string) => cols.has(c);
  const verOrcMes = comOrc && orcMes;

  const mesesDoAno = useMemo(
    () => Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`),
    [ano],
  );
  // larguras das colunas: arraste a borda do título (lembrado neste aparelho)
  const padroes = useMemo(
    () => ({
      nome: 210,
      total: 150,
      orcamento: 150,
      usado: 110,
      livre: 130,
      media: 120,
      pct: 90,
      maior: 160,
      ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`m${i + 1}`, 112])),
      ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`o${i + 1}`, 112])),
    }),
    [],
  );
  const { larguras, arrastar, restaurar } = useLargurasDeColunas(`ano-${tipo}`, padroes);
  const alca = (id: string, texto: string) => (
    <span
      key={`alca-${id}`}
      className="col-alca"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Largura de ${texto}: arraste`}
      title="Arraste para mudar a largura"
      onPointerDown={arrastar(id)}
      onClick={(e) => e.stopPropagation()}
      data-testid={`alca-${id}`}
    />
  );
  const orcDoMes = (id: string | null, i: number) =>
    id && orc ? (orc[chaveOrc(id, mesesDoAno[i]!)] ?? 0) : 0;
  const orcDoAno = (id: string | null) => mesesDoAno.reduce((s, _m, i) => s + orcDoMes(id, i), 0);
  // o orçamento novo alimenta a ordenação por "Orçamento" e "% usado"
  const lista = useMemo(
    () =>
      comOrc
        ? listaBruta.map((g) => {
            const cats = g.categorias.map((d) => {
              const o = orcDoAno(d.id);
              return { ...d, orcamentoAno: o, usado: o > 0 ? d.total / o : null };
            });
            const o = cats.reduce((s, d) => s + d.orcamentoAno, 0);
            return { ...g, categorias: cats, orcamentoAno: o, usado: o > 0 ? g.total / o : null };
          })
        : listaBruta,
    [listaBruta, comOrc, orc, mesesDoAno],
  ); // eslint-disable-line react-hooks/exhaustive-deps

  async function gravar(fn: () => Promise<void>) {
    try {
      await fn();
      recarregarOrc?.();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  const todasSeries = useMemo(() => seriesPorChave(lista), [lista]);
  const nomeDe = (k: string) => {
    if (k.startsWith("grp:")) {
      const g = lista.find((x) => chaveGrupo(x.grupoId) === k);
      return `Grupo ${g?.nome ?? ""}`.trim();
    }
    return (
      lista.flatMap((g) => g.categorias).find((c) => chaveCat(c.id) === k)?.nome ?? "Categoria"
    );
  };
  const selecionadas = sel.filter((k) => todasSeries.has(k));
  const chaveSel = selecionadas.join("|");
  const temSel = selecionadas.length > 0;
  const navegar = useNavigate();
  /** Abre Lançamentos no ano inteiro, já com estas categorias filtradas (um grupo marcado vale por todas as categorias dele). */
  const verLancamentos = (chaves: string[]) => {
    const ids = new Set<string>();
    for (const k of chaves) {
      const cats = k.startsWith("grp:")
        ? lista.filter((g) => chaveGrupo(g.grupoId) === k).flatMap((g) => g.categorias)
        : lista.flatMap((g) => g.categorias).filter((c) => chaveCat(c.id) === k);
      for (const c of cats) ids.add(c.id ?? "_sem");
    }
    const q = new URLSearchParams({
      periodo: "ano",
      ano: String(ano),
      tipo: tipo === "entrada" ? "entrada" : "saida",
    });
    if (ids.size) q.set("cat", [...ids].join(","));
    navegar(`/financas/lancamentos?${q}`);
  };
  /** Marcar categorias não muda nenhuma linha: todas continuam com os valores. Só em "Somar selecionados" o TOTAL (rodapé) passa a ser o das marcadas. */
  const listaVis = lista;
  const listaTotal = useMemo(() => {
    if (!temSel || !soSel) return lista;
    const marcadas = new Set(selecionadas);
    return lista.flatMap((g) => {
      const cats = g.categorias.flatMap((c) =>
        marcadas.has(chaveCat(c.id))
          ? [c]
          : [
              {
                ...c,
                total: 0,
                previsto: 0,
                media: 0,
                maiorMes: null,
                porMes: Array(12).fill(0) as number[],
                usado: null,
              },
            ],
      );
      if (cats.length === 0) return [];
      const marc = cats.filter((c) => marcadas.has(chaveCat(c.id)));
      const orcamentoAno = marc.reduce((a, c) => a + c.orcamentoAno, 0),
        total = marc.reduce((a, c) => a + c.total, 0);
      return [
        {
          ...g,
          categorias: cats,
          total,
          previsto: marc.reduce((a, c) => a + (c.previsto ?? 0), 0),
          media: marc.reduce((a, c) => a + c.media, 0),
          orcamentoAno,
          usado: orcamentoAno > 0 ? total / orcamentoAno : null,
        },
      ];
    });
  }, [lista, temSel, chaveSel, soSel]); // eslint-disable-line react-hooks/exhaustive-deps
  const rotuloOrc = "Orçamento";
  const chave = (g: GrupoDetalhe) => g.grupoId ?? "sem";
  const termo = busca.trim();
  const filtradosPorGrupo = useMemo(
    () =>
      filtroGrupos.length ? listaVis.filter((g) => filtroGrupos.includes(chave(g))) : listaVis,
    [listaVis, filtroGrupos],
  );
  const filtrados = useMemo(
    () => filtrarGrupos(filtradosPorGrupo, termo),
    [filtradosPorGrupo, termo],
  );
  const paraTotal = useMemo(
    () =>
      filtroGrupos.length ? listaTotal.filter((g) => filtroGrupos.includes(chave(g))) : listaTotal,
    [listaTotal, filtroGrupos],
  );
  const meses = Array.from({ length: 12 }, (_, i) => i + 1);

  useEffect(() => setAnterior(null), [ano]);
  useEffect(() => {
    if (!comAnterior || (anterior && anterior.ano === ano - 1)) return;
    let vivo = true;
    setErro(null);
    const cats = categoriasDoAno(ano - 1);
    listarParaHistorico(`${ano - 1}-01`, `${ano}-01`).then(
      (l) => {
        if (!vivo) return;
        const itens = itensDoHistorico({
          contas,
          categorias: cats,
          lancamentos: l,
          de: `${ano - 1}-01`,
          ate: `${ano}-01`,
        });
        const det = detalharCategorias(itens, cats, 12).filter(
          (d) => d.tipo === tipo && (d.ativa || d.total !== 0),
        );
        setAnterior({
          ano: ano - 1,
          series: seriesPorChave(
            agruparDetalhes(
              det,
              grupos.filter((g) => !g.sistema),
              12,
            ),
          ),
        });
      },
      (e: Error) => vivo && setErro(e.message),
    );
    return () => {
      vivo = false;
    };
  }, [comAnterior, anterior, ano, contas, categoriasDoAno, grupos, tipo]);

  const ciclar = (col: ColunaTabela) =>
    setOrdem((o) =>
      !o || o.col !== col
        ? { col, dir: col === "nome" ? "asc" : "desc" }
        : o.dir === (col === "nome" ? "asc" : "desc")
          ? { col, dir: col === "nome" ? "desc" : "asc" }
          : null,
    );
  const cab = (col: ColunaTabela, texto: string, num?: boolean) => {
    const ativo = ordem?.col === col ? ordem.dir : null;
    return (
      <th
        key={col}
        className={num ? "mes-tab__v" : undefined}
        aria-sort={ativo === "asc" ? "ascending" : ativo === "desc" ? "descending" : "none"}
      >
        <button
          type="button"
          className={`mes-tab__ord ${ativo ? "is-ativo" : ""}`}
          onClick={() => ciclar(col)}
          title="Clique para ordenar; de novo para inverter; mais uma vez para voltar à ordem do app"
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
        {alca(col, texto)}
      </th>
    );
  };

  // "Orçamento do ano": dois jeitos de ordenar — pelo VALOR do orçamento ou pelo % já CONSUMIDO dele (quem estourou mais primeiro)
  const cabOrcamento = () => {
    const a = ordem?.col === "orcamento" ? ordem.dir : null,
      u = ordem?.col === "uso" ? ordem.dir : null;
    const seta = (d: SentidoOrdem | null) => (
      <span className="mes-tab__seta" aria-hidden>
        {d === "asc" ? (
          <CaretUp size={12} weight="bold" />
        ) : d === "desc" ? (
          <CaretDown size={12} weight="bold" />
        ) : (
          <CaretUpDown size={12} />
        )}
      </span>
    );
    return (
      <th
        key="orcamento"
        className="mes-tab__v"
        aria-sort={(a ?? u) === "asc" ? "ascending" : (a ?? u) === "desc" ? "descending" : "none"}
      >
        <span className="ano-tab__duplo">
          <button
            type="button"
            className={`mes-tab__ord ${a ? "is-ativo" : ""}`}
            onClick={() => ciclar("orcamento")}
            title="Ordenar pelo valor do orçamento"
          >
            {rotuloOrc}
            {seta(a)}
          </button>
          <button
            type="button"
            className={`mes-tab__ord ano-tab__uso ${u ? "is-ativo" : ""}`}
            onClick={() => ciclar("uso")}
            title="Ordenar pelo % já consumido do orçamento (quem estourou mais primeiro)"
            data-testid={`ordenar-uso-${tipo}`}
          >
            % usado{seta(u)}
          </button>
        </span>
        {alca("orcamento", "Orçamento")}
      </th>
    );
  };

  const alternarSel = (k: string) =>
    setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  type Dado = {
    total: number;
    previsto?: number;
    media: number;
    maiorMes: { mes: number; valor: number } | null;
    porMes: number[];
    orcamentoAno: number;
  };
  const linhaCat = (d: DetalheCategoria & { grupoNome?: string }) => {
    const ck = chaveCat(d.id);
    const orcReal = d.orcamentoAno,
      orcAno = orcReal,
      sobra = orcAno - d.total;
    const dado: Dado = d;
    return (
      <tr
        key={d.id ?? `sem-${d.nome}`}
        className={`ano-tab__cat ${sel.includes(ck) ? "is-sel" : ""}`}
        data-testid={`ano-cat-${d.nome}`}
        title="Dois cliques para ver os lançamentos"
        onDoubleClick={(e) => {
          if (!(e.target as Element).closest("input, button, a")) verLancamentos([ck]);
        }}
      >
        <td className="ano-tab__nome">
          <div className="ano-tab__celula">
            <input
              type="checkbox"
              className="ano-tab__check"
              checked={sel.includes(ck)}
              onChange={() => alternarSel(ck)}
              aria-label={`Selecionar ${d.nome} para comparar`}
            />
            <Tag
              size={14}
              weight="fill"
              style={{ color: d.id ? corDe(d.id) : corDaCategoria(d.cor), flex: "none" }}
              aria-hidden
            />
            <span className="ano-tab__txt">
              <b>{d.nome}</b>
              {(d.grupoNome || (d.id && esporadicas.has(d.id))) && (
                <span className="t-caption t-muted">
                  {[d.grupoNome, d.id && esporadicas.has(d.id) ? "esporádica" : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </span>
          </div>
        </td>
        {mostra("total") && <td className="mes-tab__v t-money">{rs(dado.total)}</td>}
        {comOrc && mostra("orcamento") && (
          <td className="mes-tab__v t-money" data-testid={`orc-ano-${d.nome}`}>
            {d.id ? (
              <button
                type="button"
                className="orc-edit"
                onClick={() => setFicha({ id: d.id!, nome: d.nome })}
                aria-label={`Orçamento de ${d.nome} em ${ano}: ${orcReal > 0 ? brl(orcReal) : "sem orçamento"} (editar)`}
                title={orcReal > 0 ? "Mudar o orçamento" : "Criar orçamento"}
                data-testid={`orc-ficha-${d.nome}`}
              >
                <span>{orcReal > 0 ? rs(orcReal) : "—"}</span>
                <PencilSimple size={10} aria-hidden />
              </button>
            ) : (
              <span className="t-muted">—</span>
            )}
          </td>
        )}
        {comOrc && mostra("usado") && (
          <td className="mes-tab__v">
            {orcAno > 0 ? (
              `${Math.round((d.total / orcAno) * 100)}%`
            ) : (
              <span className="t-muted">—</span>
            )}
          </td>
        )}
        {comOrc && mostra("livre") && (
          <td className={`mes-tab__v t-money ${sobra < 0 ? "is-passou" : ""}`}>
            {orcAno > 0 ? (
              sobra < 0 ? (
                <>passou {rs(-sobra)}</>
              ) : (
                rs(sobra)
              )
            ) : (
              <span className="t-muted">—</span>
            )}
          </td>
        )}
        {mostra("media") && <td className="mes-tab__v t-money">{rs(dado.media)}</td>}
        {mostra("pct") && (
          <td className="mes-tab__v">
            {totalGeral > 0 ? `${Math.round((d.total / totalGeral) * 100)}%` : "—"}
          </td>
        )}
        {mostra("maior") && (
          <td className="mes-tab__v">
            {dado.maiorMes ? (
              <>
                {nomeMes(ano, dado.maiorMes.mes)} · {rs(dado.maiorMes.valor)}
              </>
            ) : (
              "—"
            )}
          </td>
        )}
        {meses.map((m, i) => (
          <Fragment key={m}>
            {mesAMes && (
              <td className="mes-tab__v t-money ano-tab__mes">{celula(dado.porMes[i]!)}</td>
            )}
            {verOrcMes && (
              <td
                className="mes-tab__v t-money ano-tab__mes"
                data-testid={`orc-mes-${d.nome}-${m}`}
              >
                {d.id ? (
                  <OrcEditavel
                    valor={orcDoMes(d.id, i)}
                    prefixo=""
                    rotulo={`Orçamento de ${d.nome} em ${nomeMes(ano, m)}`}
                    aoSalvar={(c) =>
                      void gravar(() =>
                        ajustarOrcamentoDoMes(d.id!, `${ano}-${String(i + 1).padStart(2, "0")}`, c),
                      )
                    }
                  />
                ) : (
                  <span className="t-muted">—</span>
                )}
              </td>
            )}
          </Fragment>
        ))}
      </tr>
    );
  };

  const colunasVisiveis = [
    "nome",
    ...[
      "total",
      ...(comOrc ? ["orcamento", "usado", "livre"] : []),
      "media",
      "pct",
      "maior",
    ].filter(mostra),
    ...meses.flatMap((m) => [...(mesAMes ? [`m${m}`] : []), ...(verOrcMes ? [`o${m}`] : [])]),
  ];
  const planas = (() => {
    const a = achatar(filtrados);
    return ordem ? ordenar(a, ordem.col, ordem.dir) : a;
  })();
  const totalFiltrado =
    filtroGrupos.length || (temSel && soSel)
      ? paraTotal.reduce((a, g) => a + g.total, 0)
      : totalGeral;
  const opcoesGrupos = listaBruta.map((g) => ({ value: chave(g), label: g.nome }));

  /* ── comparação ── */
  const atuais: Serie[] = selecionadas.map((k) => serie(k, nomeDe(k), todasSeries.get(k)!));
  type Bloco = { linhas: Serie[]; dif?: { de: Serie; para: Serie }; soma?: Serie };
  const somaDe = (ls: Serie[]) =>
    serie(
      "soma",
      "Soma",
      Array.from({ length: 12 }, (_, i) => ls.reduce((a, l) => a + (l.porMes[i] ?? 0), 0)),
    );
  const blocos: Bloco[] =
    comAnterior && anterior
      ? atuais.map((s) => {
          const p = serie(
            `${s.chave}@ant`,
            `${s.rotulo} · ${ano - 1}`,
            anterior.series.get(s.chave) ?? Array(12).fill(0),
          );
          const c = { ...s, rotulo: `${s.rotulo} · ${ano}` };
          return { linhas: [p, c], dif: { de: p, para: c } };
        })
      : atuais.length >= 2
        ? [
            {
              linhas: atuais,
              dif: atuais.length === 2 ? { de: atuais[0]!, para: atuais[1]! } : undefined,
              soma: somaDe(atuais),
            },
          ]
        : [{ linhas: atuais }];
  const corDif = (v: number) =>
    v === 0
      ? undefined
      : {
          color:
            v > 0 === (tipo === "entrada") ? "var(--color-success-fg)" : "var(--color-error-fg)",
        };
  const sinal = (v: number) => (v > 0 ? "+ " : v < 0 ? "− " : "");

  return (
    <section className="fi-card fi-stack" aria-label={titulo} data-testid={`detalhe-${tipo}`}>
      <div className="fi-row fi-row--between ano-tab__topo">
        <h2 className="t-h3">{titulo}</h2>
        <span className="t-body-sm t-muted ano-resumo" data-testid={`resumo-${tipo}`}>
          {tipo === "entrada" ? "Ganhamos" : "Gastamos"} no ano:{" "}
          <b className="t-money">{brl(totalGeral)}</b>
        </span>
        <MenuOpcoesTabela
          tipo={tipo}
          mesAMes={mesAMes}
          onMesAMes={() => setMesAMes((v) => !v)}
          orcMes={comOrc ? orcMes : undefined}
          onOrcMes={() => setOrcMes((v) => !v)}
          colunas={painelColunas}
          onColunas={() => setPainelColunas((v) => !v)}
          onRestaurar={restaurar}
          buscando={buscando || !!busca}
          onBuscar={() => {
            setBuscando((v) => !v);
            if (buscando) setBusca("");
          }}
        />
      </div>
      {listaBruta.length === 0 ? (
        <p className="t-body t-muted">{vazio}</p>
      ) : (
        <>
          <div className="fi-row ano-tab__barra">
            <MultiSelect
              aria-label={`Filtrar ${titulo} por grupos`}
              values={filtroGrupos}
              onChange={setFiltroGrupos}
              todas="Todos os grupos"
              grupos={[{ label: "Grupos", opcoes: opcoesGrupos }]}
            />
          </div>
          {(buscando || busca) && (
            <div className="mes-busca" style={{ width: "100%" }}>
              <MagnifyingGlass size={16} aria-hidden />
              <input
                autoFocus
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar categoria…"
                aria-label={`Buscar em ${titulo}`}
                data-testid={`busca-${tipo}`}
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

          {painelColunas && (
            <div
              className="dia-filtro-linha"
              role="group"
              aria-label="Colunas que aparecem"
              data-testid={`painel-colunas-${tipo}`}
            >
              {(
                [
                  ["total", "Total do ano"],
                  ...(comOrc
                    ? [
                        ["orcamento", "Orçamento"],
                        ["usado", "% usado"],
                        ["livre", "Livre"],
                      ]
                    : []),
                  ["media", "Média/mês"],
                  ["pct", "% do total"],
                  ["maior", "Maior mês"],
                ] as [string, string][]
              ).map(([id, nome]) => (
                <button
                  key={id}
                  type="button"
                  className="mes-chip"
                  aria-pressed={mostra(id)}
                  onClick={() => alternarColuna(id)}
                  data-testid={`coluna-${id}`}
                >
                  {nome}
                </button>
              ))}
            </div>
          )}

          {filtrados.length === 0 ? (
            <p className="t-body t-muted">Nada encontrado{termo ? ` para “${termo}”` : ""}.</p>
          ) : (
            <div className="ano-tab__envoltorio">
              {temSel && (
                <BarraSelecao testid={`barra-selecao-${tipo}`}>
                  <b className="t-body-sm">
                    {selecionadas.length}{" "}
                    {selecionadas.length === 1 ? "selecionada" : "selecionadas"}
                  </b>
                  <label className="ano-comp__ant">
                    <input
                      type="checkbox"
                      checked={comAnterior}
                      onChange={(e) => setComAnterior(e.target.checked)}
                      data-testid={`comparar-anterior-${tipo}`}
                    />{" "}
                    Comparar com {ano - 1}
                  </label>
                  <button
                    type="button"
                    className="mes-chip"
                    onClick={() => verLancamentos(selecionadas)}
                    data-testid={`ver-lancamentos-${tipo}`}
                  >
                    Ver lançamentos
                  </button>
                  <button
                    type="button"
                    className="mes-chip"
                    aria-pressed={soSel}
                    onClick={() => setSoSel((v) => !v)}
                    data-testid={`so-selecionados-${tipo}`}
                  >
                    Somar selecionados
                  </button>
                  <button
                    type="button"
                    className="mes-chip"
                    onClick={() => {
                      setSel([]);
                      setSoSel(false);
                      setComAnterior(false);
                    }}
                    data-testid={`limpar-selecao-${tipo}`}
                  >
                    <X size={14} weight="bold" aria-hidden />
                    Limpar seleção
                  </button>
                </BarraSelecao>
              )}
              <div
                className={`mes-tab__rolagem ano-tab__rolagem ${mesAMes || verOrcMes ? "" : "ano-tab__rolagem--pagina"}`}
              >
                <table
                  className="mes-tab mes-tab--compacta ano-tab ano-tab--fixa"
                  style={{ width: colunasVisiveis.reduce((a, c) => a + larguras[c]!, 0) }}
                  data-testid={`tabela-${tipo}`}
                >
                  <colgroup>
                    {colunasVisiveis.map((c) => (
                      <col key={c} style={{ width: larguras[c] }} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      {cab("nome", "Categoria")}
                      {mostra("total") && cab("total", "Total do ano", true)}
                      {comOrc && mostra("orcamento") && cab("orcamento", "Orçamento", true)}
                      {comOrc && mostra("usado") && cab("uso", "% usado", true)}
                      {comOrc && mostra("livre") && (
                        <th key="livre" className="mes-tab__v">
                          Livre{alca("livre", "Livre")}
                        </th>
                      )}
                      {mostra("media") && cab("media", "Média/mês", true)}
                      {mostra("pct") && cab("pct", "% do total", true)}
                      {mostra("maior") && cab("maior", "Maior mês", true)}
                      {meses.map((m) => (
                        <Fragment key={m}>
                          {mesAMes && (
                            <th className="mes-tab__v ano-tab__mes">
                              {nomeMes(ano, m)}
                              {alca(`m${m}`, nomeMes(ano, m))}
                            </th>
                          )}
                          {verOrcMes && (
                            <th className="mes-tab__v ano-tab__mes">
                              {mesAMes ? `Orç. ${nomeMes(ano, m)}` : nomeMes(ano, m)}
                              {alca(`o${m}`, `Orçamento de ${nomeMes(ano, m)}`)}
                            </th>
                          )}
                        </Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>{planas.map((d) => linhaCat(d))}</tbody>
                  {!termo && (
                    <tfoot>
                      <tr>
                        <th>Total</th>
                        {mostra("total") && (
                          <th className="mes-tab__v t-money">{rs(totalFiltrado)}</th>
                        )}
                        {comOrc && mostra("orcamento") && (
                          <th className="mes-tab__v t-money">
                            {rs(paraTotal.reduce((a, g) => a + g.orcamentoAno, 0))}
                          </th>
                        )}
                        {comOrc && mostra("usado") && (
                          <th className="mes-tab__v">
                            {(() => {
                              const o = paraTotal.reduce((a, g) => a + g.orcamentoAno, 0);
                              return o > 0 ? `${Math.round((totalFiltrado / o) * 100)}%` : "—";
                            })()}
                          </th>
                        )}
                        {comOrc && mostra("livre") && (
                          <th className="mes-tab__v t-money">
                            {(() => {
                              const o = paraTotal.reduce((a, g) => a + g.orcamentoAno, 0);
                              return o > 0 ? (
                                o - totalFiltrado < 0 ? (
                                  <>passou {rs(totalFiltrado - o)}</>
                                ) : (
                                  rs(o - totalFiltrado)
                                )
                              ) : (
                                "—"
                              );
                            })()}
                          </th>
                        )}
                        {mostra("media") && (
                          <th className="mes-tab__v t-money">
                            {rs(paraTotal.reduce((a, g) => a + g.media, 0))}
                          </th>
                        )}
                        {mostra("pct") && (
                          <th className="mes-tab__v">
                            {totalGeral > 0
                              ? `${Math.round((totalFiltrado / totalGeral) * 100)}%`
                              : "—"}
                          </th>
                        )}
                        {mostra("maior") && <th />}
                        {meses.map((m) => (
                          <Fragment key={m}>
                            {mesAMes && (
                              <th className="mes-tab__v t-money ano-tab__mes">
                                {rs(paraTotal.reduce((a, g) => a + porMesDoGrupo(g)[m - 1]!, 0))}
                              </th>
                            )}
                            {verOrcMes && (
                              <th className="mes-tab__v t-money ano-tab__mes">
                                {rs(
                                  paraTotal.reduce(
                                    (a, g) =>
                                      a +
                                      g.categorias.reduce((x, c) => x + orcDoMes(c.id, m - 1), 0),
                                    0,
                                  ),
                                )}
                              </th>
                            )}
                          </Fragment>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
          {(selecionadas.length >= 2 || (temSel && comAnterior)) && (
            <div className="ano-comp" data-testid={`comparar-${tipo}`}>
              <div className="fi-row fi-row--between fi-row--wrap">
                <h3 className="t-h3">Comparar ({selecionadas.length})</h3>
              </div>
              {erro && (
                <p className="fi-error-text" role="alert">
                  {erro}
                </p>
              )}
              {comAnterior && !anterior && !erro ? (
                <Skeleton h={90} />
              ) : (
                <>
                  <div className="mes-tab__rolagem">
                    <table
                      className="mes-tab mes-tab--compacta ano-tab ano-tab--comp"
                      style={{ minWidth: 0 }}
                    >
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th className="mes-tab__v">Total</th>
                          <th className="mes-tab__v">Média/mês</th>
                          {meses.map((m) => (
                            <th key={m} className="mes-tab__v">
                              {nomeMes(ano, m)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      {blocos.map((b, i) => (
                        <tbody key={i}>
                          {b.linhas.map((s) => (
                            <tr key={s.chave}>
                              <td className="ano-tab__nome">
                                <b>{s.rotulo}</b>
                              </td>
                              <td className="mes-tab__v t-money">{brl(s.total)}</td>
                              <td className="mes-tab__v t-money">
                                {brl(Math.round(s.total / 12))}
                              </td>
                              {s.porMes.map((v, k) => (
                                <td key={k} className="mes-tab__v t-money">
                                  {celula(v)}
                                </td>
                              ))}
                            </tr>
                          ))}
                          {b.dif &&
                            (() => {
                              const d = diferenca(b.dif.de, b.dif.para);
                              return (
                                <tr className="ano-tab__dif" data-testid={`dif-${tipo}`}>
                                  <td className="ano-tab__nome">
                                    <b>Diferença</b>{" "}
                                    <span className="t-caption t-muted">
                                      {d.pct === null
                                        ? ""
                                        : `${sinal(d.pct)}${Math.abs(d.pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                                    </span>
                                  </td>
                                  <td className="mes-tab__v t-money" style={corDif(d.total)}>
                                    {sinal(d.total)}
                                    {brl(Math.abs(d.total))}
                                  </td>
                                  <td className="mes-tab__v t-money" style={corDif(d.total)}>
                                    {sinal(d.total)}
                                    {brl(Math.abs(Math.round(d.total / 12)))}
                                  </td>
                                  {d.porMes.map((v, k) => (
                                    <td key={k} className="mes-tab__v t-money" style={corDif(v)}>
                                      {v === 0 ? (
                                        <span className="t-muted">—</span>
                                      ) : (
                                        `${sinal(v)}${brl(Math.abs(v))}`
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })()}
                          {b.soma && (
                            <tr className="ano-tab__dif ano-tab__soma" data-testid={`soma-${tipo}`}>
                              <td className="ano-tab__nome">
                                <b>Soma</b>{" "}
                                <span className="t-caption t-muted">{b.linhas.length} itens</span>
                              </td>
                              <td className="mes-tab__v t-money">{brl(b.soma.total)}</td>
                              <td className="mes-tab__v t-money">
                                {brl(Math.round(b.soma.total / 12))}
                              </td>
                              {b.soma.porMes.map((v, k) => (
                                <td key={k} className="mes-tab__v t-money">
                                  {celula(v)}
                                </td>
                              ))}
                            </tr>
                          )}
                        </tbody>
                      ))}
                    </table>
                  </div>
                  {blocos.some((b) => b.dif) && (
                    <ul className="t-body-sm" data-testid={`frases-${tipo}`}>
                      {blocos
                        .filter((b) => b.dif)
                        .map((b, i) => {
                          const d = diferenca(b.dif!.de, b.dif!.para);
                          if (d.total === 0)
                            return (
                              <li key={i}>
                                {b.dif!.para.rotulo} e {b.dif!.de.rotulo} têm o mesmo total.
                              </li>
                            );
                          return (
                            <li key={i}>
                              <b>{b.dif!.para.rotulo}</b> {tipo === "entrada" ? "rendeu" : "custou"}{" "}
                              {brl(Math.abs(d.total))} {d.total > 0 ? "a mais" : "a menos"} que{" "}
                              <b>{b.dif!.de.rotulo}</b>
                              {d.pct !== null
                                ? ` (${Math.abs(d.pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)`
                                : ""}
                              .
                            </li>
                          );
                        })}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}

          <p className="t-caption t-muted">
            Marque as caixas para comparar categorias
            {mesAMes || verOrcMes ? "; arraste a tabela para o lado para ver todos os meses" : ""}.
          </p>
        </>
      )}
      {ficha && (
        <FichaOrcamento
          ano={ano}
          alvo={ficha}
          orc={orc ?? {}}
          modoAtual={modos[ficha.id]}
          onClose={() => setFicha(null)}
          onSalvo={(m) => {
            setFicha(null);
            setVersaoModos((v) => v + 1);
            recarregarOrc?.();
            toast(m);
          }}
        />
      )}
    </section>
  );
}

/** Barra flutuante da seleção: nasce sobre a linha dos títulos (sem empurrar a tabela) e pode ser arrastada pela alça para qualquer lugar da tela. */
function BarraSelecao({ testid, children }: { testid: string; children: ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  function arrastar(e: React.PointerEvent) {
    e.preventDefault();
    const r = ref.current!.getBoundingClientRect();
    const dx = e.clientX - r.left,
      dy = e.clientY - r.top,
      w = r.width,
      h = r.height;
    setPos({ x: r.left, y: r.top });
    const mover = (ev: PointerEvent) =>
      setPos({
        x: Math.min(
          Math.max(0, ev.clientX - dx),
          window.innerWidth - Math.min(w, window.innerWidth),
        ),
        y: Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - h),
      });
    const soltar = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
  }
  const barra = (
    <div
      ref={ref}
      className={pos ? "ano-sel ano-sel--solta" : "ano-sel"}
      style={pos ? { left: pos.x, top: pos.y } : undefined}
      role="toolbar"
      aria-label="Seleção"
      data-testid={testid}
    >
      <span
        className="ano-sel__alca"
        onPointerDown={arrastar}
        role="img"
        aria-label="Arraste para mover"
        title="Arraste para mover"
      >
        <DotsSixVertical size={20} weight="bold" aria-hidden />
      </span>
      {children}
    </div>
  );
  // solta: vai para o <body> (a página tem animação com transform, que prenderia o "fixo")
  return pos ? createPortal(barra, document.body) : barra;
}

function FichaOrcamento({
  ano,
  alvo,
  orc,
  modoAtual,
  onClose,
  onSalvo,
}: {
  ano: number;
  alvo: { id: string; nome: string };
  orc: OrcamentosPorMes;
  modoAtual?: ModoOrcamento;
  onClose: () => void;
  onSalvo: (msg: string) => void;
}) {
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const doMes = meses.map((m) => orc[chaveOrc(alvo.id, m)] ?? 0);
  const soma = doMes.reduce((a, v) => a + v, 0);
  const igual = soma > 0 && doMes.every((v) => v === doMes[0]);
  const [tipo, setTipo] = useState<"mensal" | "anual">(
    modoAtual?.modo ?? (soma > 0 && !igual ? "anual" : "mensal"),
  );
  const [valor, setValor] = useState(soma === 0 ? 0 : igual ? doMes[0]! : soma);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function salvar(cents: number) {
    setOcupado(true);
    setErro(null);
    try {
      await definirOrcamentoDoAno(alvo.id, ano, tipo, cents);
      onSalvo(
        cents > 0
          ? `Orçamento ${tipo} de ${alvo.nome} salvo`
          : `Orçamento de ${alvo.nome} removido`,
      );
    } catch (e) {
      setErro((e as Error).message);
      setOcupado(false);
    }
  }
  return (
    <Sheet open onClose={onClose} title={`Orçamento · ${alvo.nome}`}>
      <div className="fi-stack" data-testid="ficha-orcamento">
        <Segmented
          block
          value={tipo}
          onChange={setTipo}
          options={[
            { value: "mensal", label: "Mensal" },
            { value: "anual", label: `Anual ${ano}` },
          ]}
        />
        <Field label={tipo === "mensal" ? "Orçamento por mês" : "Orçamento do ano"}>
          <ValorInput value={valor} onChange={setValor} data-testid="ficha-orcamento-valor" />
        </Field>
        <p className="t-caption t-muted">
          {tipo === "mensal"
            ? `Vale ${valor > 0 ? brl(valor) : "o valor"} em cada mês de ${ano}${valor > 0 ? ` (${brl(valor * 12)} no ano)` : ""}.`
            : `Dividido igualmente pelos 12 meses${valor > 0 ? ` (cerca de ${brl(Math.round(valor / 12))} por mês)` : ""}.`}{" "}
          {tipo === "anual"
            ? " Se você ajustar um mês, o que sobrar do total é dividido entre os outros meses."
            : " Se você ajustar um mês, só ele muda (o total do ano acompanha)."}
        </p>
        {erro && (
          <p className="fi-error-text" role="alert">
            {erro}
          </p>
        )}
        <Button
          disabled={ocupado || valor <= 0}
          onClick={() => void salvar(valor)}
          data-testid="ficha-orcamento-salvar"
        >
          Salvar orçamento
        </Button>
        {soma > 0 && (
          <Button variant="ghost" disabled={ocupado} onClick={() => void salvar(0)}>
            Remover orçamento
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function MenuOpcoesTabela({
  tipo,
  mesAMes,
  onMesAMes,
  orcMes,
  onOrcMes,
  colunas,
  onColunas,
  onRestaurar,
  buscando,
  onBuscar,
}: {
  tipo: string;
  mesAMes: boolean;
  onMesAMes: () => void;
  orcMes?: boolean;
  onOrcMes: () => void;
  colunas: boolean;
  onColunas: () => void;
  onRestaurar: () => void;
  buscando: boolean;
  onBuscar: () => void;
}) {
  const gatilho = useRef<HTMLButtonElement>(null);
  const { ref, aberto, setAberto } = usePopover(gatilho, { largura: 230 });
  const item = (rotulo: string, ativo: boolean | undefined, fn: () => void, id: string) => (
    <button
      type="button"
      role="menuitem"
      className="mes-menu__item"
      aria-pressed={ativo}
      data-testid={id}
      onClick={() => {
        fn();
        setAberto(false);
      }}
    >
      {rotulo}
      {ativo ? (
        <span className="mes-menu__ok" aria-hidden>
          ✓
        </span>
      ) : null}
    </button>
  );
  return (
    <>
      <button
        ref={gatilho}
        type="button"
        className="fi-btn fi-btn--ghost fi-btn--icon"
        aria-label="Opções da tabela"
        aria-haspopup="menu"
        aria-expanded={aberto}
        data-testid={`menu-opcoes-${tipo}`}
        onClick={() => setAberto(!aberto)}
      >
        <DotsThreeVertical size={22} weight="bold" aria-hidden />
      </button>
      <div ref={ref} popover="auto" role="menu" className="fi-pop mes-menu">
        {item("Buscar", buscando, onBuscar, `buscar-${tipo}`)}
        {item("Mês a mês", mesAMes, onMesAMes, `mes-a-mes-${tipo}`)}
        {orcMes !== undefined &&
          item("Orçamento mês a mês", orcMes, onOrcMes, `orc-mes-a-mes-${tipo}`)}
        {item("Colunas", colunas, onColunas, `colunas-${tipo}`)}
        {item("Larguras padrão", undefined, onRestaurar, `larguras-padrao-${tipo}`)}
      </div>
    </>
  );
}
