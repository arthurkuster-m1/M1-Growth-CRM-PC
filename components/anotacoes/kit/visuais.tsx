"use client";

/**
 * Os BLOCOS VISUAIS do editor (fluxo, matriz, pirâmide/funil, números, cartões, links, contas e prompt). Cada um é um nó do editor com um
 * atributo só, `dados` (JSON, limpo por `lib/anotacoes/blocosVisuais`), e uma tela própria com os campos DENTRO do bloco: clica e escreve.
 * Os campos são `textarea` — o editor (ProseMirror) deixa em paz o que acontece dentro deles, então digitar, selecionar e desfazer funcionam como num formulário.
 * O estado do bloco fica também numa cópia local (o que digita aparece na hora) e vai para o editor a cada mudança: guardar, sincronizar e desfazer valem como em qualquer bloco.
 */
import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, useEditorState, type Editor, type NodeViewProps } from "@tiptap/react";
import { ArrowSquareOut, Calculator, Cards, Check, Copy, FlowArrow, Funnel, GridFour, Hash, LinkSimple, Minus, Palette, PencilSimple, Plus, TextAlignCenter, TextAlignLeft, TextAlignRight, TextB, TextItalic, Sparkle, Triangle, X } from "@/lib/ui/icons";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  aplicarEstilo, celulasDaMatriz, colarCelulas, copiarCelulas, dadosIniciais, estiloDeCores, hexDaCor, LIMITES, PALETA, NOME_DO_VISUAL, redimensionarContas, redimensionarMatriz, sanearVisual, TIPOS_VISUAIS, urlSegura,
  type CelulaCopiada, type Cores, type DadosContas, type EstiloDeCelula, type DadosMatriz, type DadosPorTipo, type ItemDeTexto, type ModoDeColar, type TipoVisual,
} from "@/lib/anotacoes/blocosVisuais";
import { calcularPlanilha, ehErro, indiceParaColuna, lerNumero, moverSelecao, MAXIMO_DE_COLUNAS, MAXIMO_DE_LINHAS, TAMANHO_MAXIMO_DA_CELULA, textoDaCelula, type FormatoNumero } from "@/lib/anotacoes/contas";
import { atributosDeDom } from "./blocos";
import { Amostras } from "./Amostras";

/* ───── peças comuns ───── */

/** O bloco e a sua cópia local dos dados: `mudar` recebe uma função que devolve os dados novos, aplica na tela na hora e grava no editor. */
function useDados<T extends TipoVisual>(tipo: T, { node, updateAttributes }: Pick<NodeViewProps, "node" | "updateAttributes">) {
  const externo = useMemo(() => sanearVisual(tipo, node.attrs.dados), [tipo, node.attrs.dados]);
  const [dados, setLocal] = useState<DadosPorTipo[T]>(externo);
  const atual = useRef(dados);
  const ultimo = useRef(JSON.stringify(externo));
  useEffect(() => {
    const s = JSON.stringify(externo);
    if (s === ultimo.current) return;   // é o que acabamos de gravar
    ultimo.current = s; atual.current = externo; setLocal(externo);   // veio de fora (desfazer, outro aparelho)
  }, [externo]);
  const mudar = useCallback((f: (d: DadosPorTipo[T]) => DadosPorTipo[T]) => {
    const novo = sanearVisual(tipo, f(atual.current));
    atual.current = novo; ultimo.current = JSON.stringify(novo);
    setLocal(novo);
    updateAttributes({ dados: novo });
  }, [tipo, updateAttributes]);
  return [dados, mudar] as const;
}

const useEditavel = (editor: Editor) => useEditorState({ editor, selector: ({ editor: ed }) => ed.isEditable });

/** Um campo de texto que cresce com o conteúdo. Fora do modo de edição vira só o texto (e some se estiver vazio). */
function Campo({ valor, aoMudar, placeholder, editavel, multi = false, className = "", rotulo, mono = false, minLinhas = 1, aoTeclar, dados }: {
  valor: string; aoMudar: (v: string) => void; placeholder: string; editavel: boolean; multi?: boolean; className?: string; rotulo?: string; mono?: boolean; minLinhas?: number;
  aoTeclar?: (e: KeyboardEvent<HTMLTextAreaElement>) => void; dados?: Record<string, string | number>;
}) {
  const el = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = el.current;
    if (!t) return;
    t.style.height = "0px";
    t.style.height = `${t.scrollHeight}px`;
  }, [valor, editavel]);
  if (!editavel) return valor.trim() ? <span className={`an-v-texto ${className}${mono ? " is-mono" : ""}`}>{valor}</span> : null;
  return (
    <textarea ref={el} rows={minLinhas} className={`an-v-campo ${className}${mono ? " is-mono" : ""}`} value={valor} placeholder={placeholder} aria-label={rotulo ?? placeholder} spellCheck
      onChange={(e) => aoMudar(multi ? e.target.value : e.target.value.replace(/\n/g, " "))}
      onKeyDown={(e) => { if (!multi && e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } aoTeclar?.(e); }}
      {...Object.fromEntries(Object.entries(dados ?? {}).map(([k, v]) => [`data-${k}`, v]))} />
  );
}

function Botao({ children, aoClicar, rotulo, perigo = false, desligado = false, ativo }: { children: ReactNode; aoClicar: () => void; rotulo: string; perigo?: boolean; desligado?: boolean; ativo?: boolean }) {
  return <button type="button" className={`an-v-botao${perigo ? " is-perigo" : ""}${ativo ? " is-ativo" : ""}`} aria-label={rotulo} aria-pressed={ativo} title={rotulo} disabled={desligado} onMouseDown={(e) => e.preventDefault()} onClick={aoClicar}>{children}</button>;
}

/** O "×" que tira um item (só aparece ao passar o mouse, em quem edita). */
const Tirar = ({ aoClicar, rotulo, desligado }: { aoClicar: () => void; rotulo: string; desligado?: boolean }) => (
  <button type="button" className="an-v-tirar" aria-label={rotulo} title={rotulo} disabled={desligado} onMouseDown={(e) => e.preventDefault()} onClick={aoClicar}><X size={12} weight="bold" aria-hidden /></button>
);

const Barra = ({ children }: { children: ReactNode }) => <div className="an-v-barra" contentEditable={false}>{children}</div>;

/**
 * O LÁPIS do bloco (canto superior direito): liga e desliga a barra de ferramentas (+ Linha, + Coluna, + Etapa…). Fechado, o bloco fica limpo — só o conteúdo.
 * Em todos os blocos com barra: Contas (o lápis fica `dentro` da tabela), Matriz, Fluxo, Pirâmide/funil, Números, Cartões e Links (ficam numa faixa acima do bloco,
 * longe dos botões de cor e "×" de cada item).
 */
function Lapis({ aberto, aoAlternar, abrir, fechar, dentro = false }: { aberto: boolean; aoAlternar: () => void; abrir: string; fechar: string; dentro?: boolean }) {
  const rotulo = aberto ? fechar : abrir;
  return (
    <button type="button" className={`an-v-lapis${dentro ? " is-dentro" : ""}${aberto ? " is-aberto" : ""}`} aria-label={rotulo} title={rotulo} aria-pressed={aberto} data-testid="bloco-lapis"
      onMouseDown={(e) => e.preventDefault()} onClick={aoAlternar}>
      <PencilSimple size={15} weight={aberto ? "fill" : "regular"} aria-hidden />
    </button>
  );
}

/** Se a barra do bloco está aberta (o lápis) e como alternar. Cada bloco começa fechado. */
function usePainel() {
  const [aberto, setAberto] = useState(false);
  return [aberto, useCallback(() => setAberto((v) => !v), [])] as const;
}

/**
 * O botão da paleta de um item (fica no canto, ao passar o mouse) e a janelinha com as cores: preenchimento e borda (`semBorda` esconde a borda onde ela não existe).
 * `aplicar` são atalhos que repetem as cores escolhidas em outros itens ("a todos", "à linha"…). A janelinha vai para o <body>: um item recortado (seta do fluxo,
 * faixa da pirâmide) não a cortaria.
 */
function SeletorDeCor({ cor, borda, aoMudar, aplicar = [], semBorda = false, solto = false, rotulo = "Cores deste item", classe = "" }: {
  cor?: string; borda?: string; aoMudar: (c: Cores) => void; aplicar?: { rotulo: string; fn: (c: Cores) => void }[]; semBorda?: boolean; solto?: boolean; rotulo?: string; classe?: string;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const janela = useRef<HTMLDivElement>(null);
  const aberto = pos !== null;
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { const t = e.target as unknown as globalThis.Node; if (!janela.current?.contains(t) && !botao.current?.contains(t)) setPos(null); };
    const tecla = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setPos(null); } };
    const rolou = (e: Event) => { if (!janela.current?.contains(e.target as unknown as globalThis.Node)) setPos(null); };
    document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", tecla, true); window.addEventListener("scroll", rolou, true);
    return () => { document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); window.removeEventListener("scroll", rolou, true); };
  }, [aberto]);
  useLayoutEffect(() => {   // encaixa a janelinha na tela (embaixo do botão; em cima se não couber)
    if (!pos || !janela.current || !botao.current) return;
    const r = botao.current.getBoundingClientRect(), j = janela.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left, window.innerWidth - j.width - 8));
    const y = r.bottom + 6 + j.height > window.innerHeight - 8 && r.top - j.height - 6 > 8 ? r.top - j.height - 6 : r.bottom + 6;
    if (Math.abs(x - pos.x) > 1 || Math.abs(y - pos.y) > 1) setPos({ x, y });
  }, [pos]);
  const colorido = !!(cor || borda);
  return (
    <>
      <button ref={botao} type="button" className={`an-v-cor${solto ? " is-solto" : ""}${colorido ? " is-colorido" : ""}${aberto ? " is-aberto" : ""} ${classe}`} aria-label={rotulo} title={rotulo} aria-expanded={aberto} data-testid="botao-cores"
        onMouseDown={(e) => e.preventDefault()} onClick={() => { const r = botao.current!.getBoundingClientRect(); setPos(aberto ? null : { x: r.left, y: r.bottom + 6 }); }}>
        <Palette size={solto ? 14 : 12} weight="bold" aria-hidden />{solto && <span>Cores</span>}
      </button>
      {pos && createPortal(
        <div ref={janela} className="an-cor-janela" style={{ left: pos.x, top: pos.y }} role="dialog" aria-label={rotulo} data-testid="janela-de-cores" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest("input")) e.preventDefault(); }}>
          <p className="an-cor-titulo">Preenchimento</p>
          <Amostras valor={cor} rotulo="Cor de preenchimento" aoEscolher={(v) => aoMudar({ cor: v, borda })} />
          {!semBorda && <><p className="an-cor-titulo">Borda</p><Amostras valor={borda} rotulo="Cor da borda" aoEscolher={(v) => aoMudar({ cor, borda: v })} /></>}
          {aplicar.length > 0 && <div className="an-cor-aplicar">{aplicar.map((a) => <button key={a.rotulo} type="button" className="an-v-botao" onClick={() => a.fn({ cor, borda })}>{a.rotulo}</button>)}</div>}
        </div>, document.body)}
    </>
  );
}

/** `comLapis`: abre a faixa acima do bloco onde fica o lápis (só para quem edita). */
function Casca({ tipo, node, children, classe = "", estilo, comLapis = false }: { tipo: TipoVisual; node: NodeViewProps["node"]; children: ReactNode; classe?: string; estilo?: CSSProperties; comLapis?: boolean }) {
  return <NodeViewWrapper style={estilo} className={`an-v an-v--${tipo}${comLapis ? " an-v--com-lapis" : ""}${classe ? ` ${classe}` : ""}`} contentEditable={false} data-testid={`bloco-${tipo}`} aria-label={NOME_DO_VISUAL[tipo]} {...atributosDeDom(node.attrs)}>{children}</NodeViewWrapper>;
}

const numero2 = (i: number) => String(i + 1).padStart(2, "0");
/** Quem só lê não vê item em branco. */
const preenchido = (i: ItemDeTexto) => i.titulo.trim() !== "" || i.texto.trim() !== "";

/* ───── fluxo ───── */
function FluxoView(props: NodeViewProps) {
  const [d, mudar] = useDados("fluxo", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const itens = d.itens.map((item, idx) => ({ item, idx })).filter(({ item }) => editavel || preenchido(item));
  const edita = (idx: number, campo: keyof ItemDeTexto, v: string) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, [campo]: v } : i)) }));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodos = (c: Cores) => mudar((x) => ({ itens: x.itens.map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  return (
    <Casca tipo="fluxo" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar o fluxo (etapas)" fechar="Fechar a edição do fluxo" />}
      {itens.length === 0 ? <p className="an-v-vazio">Fluxo vazio.{editavel && " Use o lápis, no canto, para acrescentar etapas."}</p> : (
        <ol className="an-fluxo">
          {itens.map(({ item, idx }, i) => (
            <li key={idx} className={`an-fluxo__etapa${i === 0 ? " is-primeira" : ""}`} style={estiloDeCores(item, true)}>
              <span className="an-fluxo__numero">{numero2(i)}</span>
              <Campo valor={item.titulo} aoMudar={(v) => edita(idx, "titulo", v)} placeholder="Etapa" editavel={editavel} className="an-fluxo__titulo" />
              <Campo valor={item.texto} aoMudar={(v) => edita(idx, "texto", v)} placeholder="Detalhe" editavel={editavel} className="an-fluxo__texto" />
              {editavel && <SeletorDeCor cor={item.cor} aoMudar={(c) => pintar(idx, c)} semBorda classe="is-fluxo" rotulo={`Cor da etapa ${i + 1}`} aplicar={[{ rotulo: "Aplicar a todas as etapas", fn: pintarTodos }]} />}
              {editavel && <Tirar rotulo={`Tirar a etapa ${i + 1}`} aoClicar={() => mudar((x) => ({ itens: x.itens.filter((_, k) => k !== idx) }))} />}
            </li>
          ))}
        </ol>
      )}
      {editavel && painel && <Barra><Botao rotulo="Acrescentar uma etapa" desligado={d.itens.length >= LIMITES.fluxo} aoClicar={() => mudar((x) => ({ itens: [...x.itens, { titulo: "", texto: "" }] }))}><Plus size={14} aria-hidden /> Etapa</Botao></Barra>}
    </Casca>
  );
}

/* ───── pirâmide / funil ───── */
/** A faixa `i` de `n`: largura (em %) do topo e da base, para a pirâmide (estreita em cima) ou o funil (larga em cima). */
export function faixaDaPiramide(i: number, n: number, piramide: boolean): { topo: number; base: number } {
  const a = (i / n) * 100, b = ((i + 1) / n) * 100;
  return piramide ? { topo: a, base: b } : { topo: 100 - a, base: 100 - b };
}
const poligono = (topo: number, base: number, recuo = 0) => {
  const esq = (l: number) => Math.min(50 - l / 2 + recuo, 50), dir = (l: number) => Math.max(50 + l / 2 - recuo, 50);
  return `polygon(${esq(topo)}% 0, ${dir(topo)}% 0, ${dir(base)}% 100%, ${esq(base)}% 100%)`;
};

function PiramideView(props: NodeViewProps) {
  const [d, mudar] = useDados("piramide", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const itens = d.itens.map((item, idx) => ({ item, idx })).filter(({ item }) => editavel || preenchido(item));
  const n = itens.length;
  const piramide = d.forma === "piramide";
  const edita = (idx: number, campo: keyof ItemDeTexto, v: string) => mudar((x) => ({ ...x, itens: x.itens.map((i, k) => (k === idx ? { ...i, [campo]: v } : i)) }));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ ...x, itens: x.itens.map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodos = (c: Cores) => mudar((x) => ({ ...x, itens: x.itens.map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  return (
    <Casca tipo="piramide" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar a pirâmide ou o funil (forma e níveis)" fechar="Fechar a edição da pirâmide ou do funil" />}
      {n === 0 ? <p className="an-v-vazio">Sem níveis.{editavel && " Use o lápis, no canto, para acrescentar níveis."}</p> : (
        <ol className="an-piramide">
          {itens.map(({ item, idx }, i) => {
            const { topo, base } = faixaDaPiramide(i, n, piramide);
            const forca = n === 1 ? 100 : 100 - (i / (n - 1)) * 72;   // o mais importante (topo da pirâmide, boca do funil) é o mais cheio
            return (
              <li key={idx} className="an-piramide__nivel">
                <div className="an-piramide__faixa">
                  <span aria-hidden className="an-piramide__contorno" style={{ clipPath: poligono(topo, base), ...(hexDaCor(item.borda) ? { background: hexDaCor(item.borda)! } : {}) }} />
                  <span className={`an-piramide__miolo${forca < 55 || item.cor ? " is-claro" : ""}`} style={{ clipPath: poligono(topo, base, 1.2), background: item.cor ? estiloDeCores(item, true).background : `color-mix(in srgb, var(--color-accent) ${forca}%, var(--color-surface))` }}>{numero2(i)}</span>
                </div>
                <div className="an-piramide__texto">
                  <Campo valor={item.titulo} aoMudar={(v) => edita(idx, "titulo", v)} placeholder="Nível" editavel={editavel} className="an-piramide__titulo" />
                  <Campo valor={item.texto} aoMudar={(v) => edita(idx, "texto", v)} placeholder="Descrição" editavel={editavel} multi className="an-piramide__detalhe" />
                  {editavel && <SeletorDeCor cor={item.cor} borda={item.borda} aoMudar={(c) => pintar(idx, c)} rotulo={`Cores do nível ${i + 1}`} aplicar={[{ rotulo: "Aplicar a todos os níveis", fn: pintarTodos }]} />}
                  {editavel && <Tirar rotulo={`Tirar o nível ${i + 1}`} aoClicar={() => mudar((x) => ({ ...x, itens: x.itens.filter((_, k) => k !== idx) }))} />}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {editavel && painel && (
        <Barra>
          <Botao rotulo={piramide ? "Virar funil" : "Virar pirâmide"} aoClicar={() => mudar((x) => ({ ...x, forma: x.forma === "funil" ? "piramide" : "funil" }))}>{piramide ? <><Triangle size={14} aria-hidden /> Pirâmide</> : <><Funnel size={14} aria-hidden /> Funil</>}</Botao>
          <Botao rotulo="Acrescentar um nível" desligado={d.itens.length >= LIMITES.piramide} aoClicar={() => mudar((x) => ({ ...x, itens: [...x.itens, { titulo: "", texto: "" }] }))}><Plus size={14} aria-hidden /> Nível</Botao>
        </Barra>
      )}
    </Casca>
  );
}

/* ───── matriz ───── */
const LETRAS_SWOT = ["S", "W", "O", "T"];
const TONS_SWOT = ["sucesso", "atencao", "info", "erro"];

function MatrizView(props: NodeViewProps) {
  const [d, mudar] = useDados("matriz", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const colorida = d.estilo === "swot" && d.linhas === 2 && d.colunas === 2;   // as cores de SWOT só valem para a 2x2 clássica
  const edita = (idx: number, campo: keyof ItemDeTexto, v: string) => mudar((x) => ({ ...x, celulas: celulasDaMatriz(x.linhas, x.colunas, x.celulas).map((c, k) => (k === idx ? { ...c, [campo]: v } : c)) }));
  const tamanho = (l: number, c: number) => mudar((x: DadosMatriz) => redimensionarMatriz(x, l, c));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ ...x, celulas: celulasDaMatriz(x.linhas, x.colunas, x.celulas).map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodas = (c: Cores) => mudar((x) => ({ ...x, celulas: celulasDaMatriz(x.linhas, x.colunas, x.celulas).map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  return (
    <Casca tipo="matriz" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar a matriz (linhas, colunas e cores)" fechar="Fechar a edição da matriz" />}
      <div className="an-matriz" style={{ gridTemplateColumns: `repeat(${d.colunas}, minmax(0, 1fr))` }} data-matriz-linhas={d.linhas} data-matriz-colunas={d.colunas}>
        {d.celulas.map((c, i) => (
          <section key={i} className={`an-matriz__celula${colorida ? ` is-${TONS_SWOT[i]}` : ""}`} style={estiloDeCores(c)}>
            {editavel && <SeletorDeCor cor={c.cor} borda={c.borda} aoMudar={(x) => pintar(i, x)} rotulo={`Cores do bloco ${i + 1} da matriz`} aplicar={[{ rotulo: "Aplicar a todos os blocos", fn: pintarTodas }]} />}
            <header className="an-matriz__cabeca">
              {colorida && <span aria-hidden className="an-matriz__letra">{LETRAS_SWOT[i]}</span>}
              <Campo valor={c.titulo} aoMudar={(v) => edita(i, "titulo", v)} placeholder="Título" editavel={editavel} className="an-matriz__titulo" />
            </header>
            <Campo valor={c.texto} aoMudar={(v) => edita(i, "texto", v)} placeholder="Escreva aqui" editavel={editavel} multi className="an-matriz__texto" />
          </section>
        ))}
      </div>
      {editavel && painel && (
        <Barra>
          <Botao rotulo="Acrescentar uma linha à matriz" desligado={d.linhas >= LIMITES.matrizLados} aoClicar={() => tamanho(d.linhas + 1, d.colunas)}><Plus size={14} aria-hidden /> Linha</Botao>
          <Botao rotulo="Acrescentar uma coluna à matriz" desligado={d.colunas >= LIMITES.matrizLados} aoClicar={() => tamanho(d.linhas, d.colunas + 1)}><Plus size={14} aria-hidden /> Coluna</Botao>
          <Botao rotulo="Tirar a última linha" desligado={d.linhas <= 1} aoClicar={() => tamanho(d.linhas - 1, d.colunas)}><Minus size={14} aria-hidden /> Linha</Botao>
          <Botao rotulo="Tirar a última coluna" desligado={d.colunas <= 1} aoClicar={() => tamanho(d.linhas, d.colunas - 1)}><Minus size={14} aria-hidden /> Coluna</Botao>
          <Botao rotulo={d.estilo === "swot" ? "Usar cores neutras" : "Usar as cores de SWOT (só na 2x2)"} aoClicar={() => mudar((x) => ({ ...x, estilo: x.estilo === "swot" ? "neutro" : "swot" }))}>{d.estilo === "swot" ? "Cores: SWOT" : "Cores: neutra"}</Botao>
          <span className="an-v-tamanho" aria-live="polite">{d.linhas} × {d.colunas}</span>
        </Barra>
      )}
    </Casca>
  );
}

/* ───── números ───── */
function NumerosView(props: NodeViewProps) {
  const [d, mudar] = useDados("numeros", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const itens = d.itens.map((item, idx) => ({ item, idx })).filter(({ item }) => editavel || item.valor.trim() !== "" || item.rotulo.trim() !== "");
  const edita = (idx: number, campo: "valor" | "rotulo" | "detalhe", v: string) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, [campo]: v } : i)) }));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodos = (c: Cores) => mudar((x) => ({ itens: x.itens.map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  return (
    <Casca tipo="numeros" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar os números" fechar="Fechar a edição dos números" />}
      {itens.length === 0 ? <p className="an-v-vazio">Sem números.{editavel && " Use o lápis, no canto, para acrescentar."}</p> : (
        <div className="an-numeros">
          {itens.map(({ item, idx }) => (
            <div key={idx} className="an-numeros__item" style={estiloDeCores(item)}>
              <Campo valor={item.valor} aoMudar={(v) => edita(idx, "valor", v)} placeholder="Número" editavel={editavel} className="an-numeros__valor" />
              <Campo valor={item.rotulo} aoMudar={(v) => edita(idx, "rotulo", v)} placeholder="O que é" editavel={editavel} className="an-numeros__rotulo" />
              <Campo valor={item.detalhe} aoMudar={(v) => edita(idx, "detalhe", v)} placeholder="Detalhe" editavel={editavel} className="an-numeros__detalhe" />
              {editavel && <SeletorDeCor cor={item.cor} borda={item.borda} aoMudar={(c) => pintar(idx, c)} rotulo="Cores deste número" aplicar={[{ rotulo: "Aplicar a todos os números", fn: pintarTodos }]} />}
              {editavel && <Tirar rotulo="Tirar este número" aoClicar={() => mudar((x) => ({ itens: x.itens.filter((_, k) => k !== idx) }))} />}
            </div>
          ))}
        </div>
      )}
      {editavel && painel && <Barra><Botao rotulo="Acrescentar um número" desligado={d.itens.length >= LIMITES.numeros} aoClicar={() => mudar((x) => ({ itens: [...x.itens, { valor: "", rotulo: "", detalhe: "" }] }))}><Plus size={14} aria-hidden /> Número</Botao></Barra>}
    </Casca>
  );
}

/* ───── cartões ───── */
function CartoesView(props: NodeViewProps) {
  const [d, mudar] = useDados("cartoes", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const itens = d.itens.map((item, idx) => ({ item, idx })).filter(({ item }) => editavel || preenchido(item));
  const edita = (idx: number, campo: keyof ItemDeTexto, v: string) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, [campo]: v } : i)) }));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodos = (c: Cores) => mudar((x) => ({ itens: x.itens.map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  return (
    <Casca tipo="cartoes" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar os cartões" fechar="Fechar a edição dos cartões" />}
      {itens.length === 0 ? <p className="an-v-vazio">Sem cartões.{editavel && " Use o lápis, no canto, para acrescentar."}</p> : (
        <div className="an-cartoes">
          {itens.map(({ item, idx }) => (
            <div key={idx} className="an-cartoes__item" style={estiloDeCores(item)}>
              <Campo valor={item.titulo} aoMudar={(v) => edita(idx, "titulo", v)} placeholder="Título do cartão" editavel={editavel} className="an-cartoes__titulo" />
              <Campo valor={item.texto} aoMudar={(v) => edita(idx, "texto", v)} placeholder="Texto do cartão" editavel={editavel} multi className="an-cartoes__texto" />
              {editavel && <SeletorDeCor cor={item.cor} borda={item.borda} aoMudar={(c) => pintar(idx, c)} rotulo="Cores deste cartão" aplicar={[{ rotulo: "Aplicar a todos os cartões", fn: pintarTodos }]} />}
              {editavel && <Tirar rotulo="Tirar este cartão" aoClicar={() => mudar((x) => ({ itens: x.itens.filter((_, k) => k !== idx) }))} />}
            </div>
          ))}
        </div>
      )}
      {editavel && painel && <Barra><Botao rotulo="Acrescentar um cartão" desligado={d.itens.length >= LIMITES.cartoes} aoClicar={() => mudar((x) => ({ itens: [...x.itens, { titulo: "", texto: "" }] }))}><Plus size={14} aria-hidden /> Cartão</Botao></Barra>}
    </Casca>
  );
}

/* ───── links ───── */
function LinksView(props: NodeViewProps) {
  const [d, mudar] = useDados("links", props);
  const editavel = useEditavel(props.editor);
  const [painel, alternarPainel] = usePainel();
  const edita = (idx: number, campo: "rotulo" | "url", v: string) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, [campo]: v } : i)) }));
  const pintar = (idx: number, c: Cores) => mudar((x) => ({ itens: x.itens.map((i, k) => (k === idx ? { ...i, cor: c.cor, borda: c.borda } : i)) }));
  const pintarTodos = (c: Cores) => mudar((x) => ({ itens: x.itens.map((i) => ({ ...i, cor: c.cor, borda: c.borda })) }));
  const abrir = (url: string) => { const u = urlSegura(url); if (u) window.open(u, "_blank", "noopener,noreferrer"); };
  const lidos = d.itens.filter((i) => urlSegura(i.url));
  return (
    <Casca tipo="links" node={props.node} comLapis={editavel}>
      {editavel && <Lapis aberto={painel} aoAlternar={alternarPainel} abrir="Editar os links" fechar="Fechar a edição dos links" />}
      {editavel ? (
        <ul className="an-links is-edicao">
          {d.itens.map((item, idx) => (
            <li key={idx} className="an-links__linha" style={estiloDeCores(item)}>
              <LinkSimple size={16} aria-hidden className="an-links__icone" />
              <Campo valor={item.rotulo} aoMudar={(v) => edita(idx, "rotulo", v)} placeholder="Nome do link" editavel className="an-links__rotulo" />
              <Campo valor={item.url} aoMudar={(v) => edita(idx, "url", v)} placeholder="https://…" editavel className="an-links__url" rotulo="Endereço do link" />
              <Botao rotulo="Abrir o link" desligado={!urlSegura(item.url)} aoClicar={() => abrir(item.url)}><ArrowSquareOut size={14} aria-hidden /></Botao>
              <SeletorDeCor cor={item.cor} borda={item.borda} aoMudar={(c) => pintar(idx, c)} rotulo="Cores deste link" aplicar={[{ rotulo: "Aplicar a todos os links", fn: pintarTodos }]} />
              <Tirar rotulo="Tirar este link" aoClicar={() => mudar((x) => ({ itens: x.itens.filter((_, k) => k !== idx) }))} />
            </li>
          ))}
        </ul>
      ) : lidos.length === 0 ? <p className="an-v-vazio">Sem links.</p> : (
        <ul className="an-links">
          {lidos.map((item, idx) => (
            <li key={idx}><a className="an-links__chip" style={estiloDeCores(item)} href={urlSegura(item.url) ?? undefined} target="_blank" rel="noopener noreferrer"><span>{item.rotulo.trim() || item.url}</span><ArrowSquareOut size={14} aria-hidden /></a></li>
          ))}
        </ul>
      )}
      {editavel && d.itens.length === 0 && !painel && <p className="an-v-vazio">Sem links. Use o lápis, no canto, para acrescentar.</p>}
      {editavel && painel && <Barra><Botao rotulo="Acrescentar um link" desligado={d.itens.length >= LIMITES.links} aoClicar={() => mudar((x) => ({ itens: [...x.itens, { rotulo: "", url: "" }] }))}><Plus size={14} aria-hidden /> Link</Botao></Barra>}
    </Casca>
  );
}

/* ───── contas (tabela com fórmulas) ───── */
const TINTAS_DAS_CONTAS = ["vermelho", "laranja", "verde", "azul", "roxo", "cinza"] as const;
const FORMATOS_NA_BARRA: [FormatoNumero, string, string][] = [["reais", "R$", "Reais (R$)"], ["percentual", "%", "Percentual (%)"], ["numero", "0,00", "Número com 2 casas"], ["inteiro", "0", "Número inteiro"]];
const ALINHAMENTOS_NA_BARRA = [["e", "Alinhar à esquerda", TextAlignLeft], ["c", "Centralizar", TextAlignCenter], ["d", "Alinhar à direita", TextAlignRight]] as const;
const ALINHAMENTO_CSS = { e: "left", c: "center", d: "right" } as const;

/** A última seleção copiada do bloco Contas (texto, cor de fundo e estilo de cada célula): o Ctrl+V dentro do bloco cola tudo igual. */
let areaDeContas: { texto: string; grade: CelulaCopiada[][] } | null = null;

function ContasView(props: NodeViewProps) {
  const [d, mudar] = useDados("contas", props);
  const editavel = useEditavel(props.editor);
  const [ancora, setAncora] = useState<[number, number]>([0, 0]);   // a célula ativa (a que recebe o teclado)
  const [ponta, setPonta] = useState<[number, number]>([0, 0]);     // o outro canto da seleção (igual à âncora quando é uma célula só)
  const [editando, setEditando] = useState(false);                  // Enter / duplo clique / digitar: mostra a fórmula e o cursor de texto
  const [comFoco, setComFoco] = useState(false);
  const [painel, setPainel] = useState(false);                       // o lápis: abre a barra de formatação e de linhas/colunas
  const raiz = useRef<HTMLDivElement>(null);
  const modoDeColar = useRef<ModoDeColar>("tudo");   // Ctrl+V cola tudo; Ctrl+Shift+V só o texto (a tecla é lida no keydown, o paste não diz)
  const jaEraAtiva = useRef(false);
  const toque = useMemo(() => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches, []);   // no dedo, tocar já é editar
  const resultados = useMemo(() => calcularPlanilha(d.celulas), [d.celulas]);
  const modoEdicao = editando || toque;
  const [al, ac] = [Math.min(ancora[0], d.linhas - 1), Math.min(ancora[1], d.colunas - 1)];
  const faixa = { l1: Math.min(al, ponta[0], d.linhas - 1), l2: Math.min(Math.max(al, ponta[0]), d.linhas - 1), c1: Math.min(ac, ponta[1], d.colunas - 1), c2: Math.min(Math.max(ac, ponta[1]), d.colunas - 1) };
  const noFaixa = (l: number, c: number) => l >= faixa.l1 && l <= faixa.l2 && c >= faixa.c1 && c <= faixa.c2;
  const varias = faixa.l1 !== faixa.l2 || faixa.c1 !== faixa.c2;
  const estiloDe = (l: number, c: number): EstiloDeCelula => d.estilos?.[l]?.[c] ?? {};
  const doAtivo = estiloDe(al, ac);
  const escrever = (l: number, c: number, v: string) => mudar((x: DadosContas) => ({ ...x, celulas: x.celulas.map((linha, i) => (i === l ? linha.map((cel, j) => (j === c ? v.slice(0, TAMANHO_MAXIMO_DA_CELULA) : cel)) : linha)) }));
  const tamanho = (l: number, c: number) => mudar((x) => redimensionarContas(x, l, c));
  const ir = (l: number, c: number) => raiz.current?.querySelector<HTMLTextAreaElement>(`textarea[data-l="${l}"][data-c="${c}"]`)?.focus();
  const irPara = (alvo: [number, number]) => { setEditando(false); setAncora(alvo); setPonta(alvo); ir(alvo[0], alvo[1]); };
  /** Pinta as células em que `vale(linha, coluna)`; cor vazia tira a cor. */
  const pintar = (vale: (l: number, c: number) => boolean, cor: string | undefined) => mudar((x: DadosContas) => ({ ...x, cores: x.celulas.map((linha, l) => linha.map((_, c) => (vale(l, c) ? cor ?? "" : x.cores?.[l]?.[c] ?? ""))) }));
  const estilar = (fn: (e: EstiloDeCelula) => EstiloDeCelula) => mudar((x: DadosContas) => aplicarEstilo(x, noFaixa, fn));
  /** Liga uma marca (negrito, itálico, formato…) em toda a seleção; se todas já a têm, desliga. */
  const alternar = <K extends keyof EstiloDeCelula>(chave: K, valor: NonNullable<EstiloDeCelula[K]>) => {
    let todas = true;
    for (let l = faixa.l1; l <= faixa.l2; l++) for (let c = faixa.c1; c <= faixa.c2; c++) if (estiloDe(l, c)[chave] !== valor) todas = false;
    estilar((e) => { const { [chave]: _tirada, ...resto } = e; return todas ? resto : { ...resto, [chave]: valor }; });
  };
  const limparFaixa = () => mudar((x: DadosContas) => ({ ...x, celulas: x.celulas.map((linha, l) => linha.map((cel, c) => (noFaixa(l, c) ? "" : cel))) }));
  const corDoAtivo = d.cores?.[al]?.[ac] || undefined;

  /** Colar vários valores (do Excel ou do Google Planilhas: colunas separadas por tab, linhas por quebra) preenche a partir da célula. Um valor só: vai para a célula ativa. */
  function colar(e: ClipboardEvent<HTMLTextAreaElement>, l: number, c: number) {
    const t = e.clipboardData.getData("text/plain");
    const modo = modoDeColar.current; modoDeColar.current = "tudo";
    const copiada = !modoEdicao && areaDeContas && areaDeContas.texto === t.replace(/\r/g, "").replace(/\n$/, "") ? areaDeContas.grade : null;
    if (copiada) { e.preventDefault(); colarCopiadas(copiada, modo); return; }   // copiado daqui mesmo: vai com a cor e o estilo de cada célula
    if (!/[\t\n]/.test(t.replace(/\r?\n$/, ""))) { if (!modoEdicao) { e.preventDefault(); escrever(l, c, t.replace(/\s*\n\s*/g, " ")); } return; }   // um valor só: o colar normal (ou a troca da célula)
    e.preventDefault();
    const bloco = t.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((linha) => linha.split("\t"));
    mudar((x) => {
      const maisLinhas = Math.min(MAXIMO_DE_LINHAS, Math.max(x.linhas, l + bloco.length));
      const maisColunas = Math.min(MAXIMO_DE_COLUNAS, Math.max(x.colunas, c + Math.max(...bloco.map((b) => b.length))));
      const base = redimensionarContas(x, maisLinhas, maisColunas);
      return { ...base, celulas: base.celulas.map((linha, i) => linha.map((cel, j) => (bloco[i - l]?.[j - c] !== undefined && i >= l && j >= c ? bloco[i - l]![j - c]! : cel))) };
    });
  }
  /** Cola células copiadas aqui: no canto da seleção (uma célula só preenche a seleção toda). */
  function colarCopiadas(grade: CelulaCopiada[][], modo: ModoDeColar) {
    mudar((x) => colarCelulas(x, grade, faixa.l1, faixa.c1, modo, faixa));
    setPonta([Math.min(d.linhas - 1, faixa.l1 + Math.max(grade.length, faixa.l2 - faixa.l1 + 1) - 1), Math.min(d.colunas - 1, faixa.c1 + Math.max(grade[0]?.length ?? 1, faixa.c2 - faixa.c1 + 1) - 1)]);
  }
  /** Copiar e recortar a seleção (fora da edição): vai como texto com tab entre as colunas, que o Excel entende. */
  function copiar(e: ClipboardEvent<HTMLTextAreaElement>, recortar: boolean) {
    if (modoEdicao) return;
    e.preventDefault();
    const texto = d.celulas.slice(faixa.l1, faixa.l2 + 1).map((linha) => linha.slice(faixa.c1, faixa.c2 + 1).join("\t")).join("\n");
    e.clipboardData.setData("text/plain", texto);
    areaDeContas = { texto, grade: copiarCelulas(d, faixa) };   // guarda também a cor e o estilo, para colar igual (Ctrl+V), só o texto (Ctrl+Shift+V) ou só a formatação (Ctrl+Alt+V)
    if (recortar) limparFaixa();
  }

  function teclar(e: KeyboardEvent<HTMLTextAreaElement>, l: number, c: number) {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (e.nativeEvent.isComposing) return;
    if (mod && !e.altKey && e.code === "KeyZ") {   // Ctrl+Z desfaz e Ctrl+Shift+Z refaz no histórico do editor (o da caixa de texto não conhece as cores, os estilos nem o colar)
      e.preventDefault(); e.stopPropagation();
      if (e.shiftKey) props.editor.commands.redo(); else props.editor.commands.undo();
      return;
    }
    if (mod && !e.altKey && !e.shiftKey && e.code === "KeyY") { e.preventDefault(); e.stopPropagation(); props.editor.commands.redo(); return; }
    if (modoEdicao) {
      if (k === "Enter" && !e.shiftKey) { e.preventDefault(); irPara(moverSelecao(l, c, "ArrowDown", d.linhas, d.colunas)); }
      else if (k === "Escape") { e.preventDefault(); setEditando(false); }
      else if (k === "Tab") { e.preventDefault(); irPara(moverSelecao(l, c, e.shiftKey ? "ArrowLeft" : "ArrowRight", d.linhas, d.colunas)); }
      else if (k === "ArrowUp" || k === "ArrowDown") { e.preventDefault(); irPara(moverSelecao(l, c, k, d.linhas, d.colunas)); }
      return;
    }
    if (k.startsWith("Arrow")) { e.preventDefault(); if (e.shiftKey) setPonta(moverSelecao(ponta[0], ponta[1], k, d.linhas, d.colunas)); else irPara(moverSelecao(l, c, k, d.linhas, d.colunas)); }
    else if (k === "Enter" || k === "F2") { e.preventDefault(); setEditando(true); }
    else if (k === "Tab") { const alvo = moverSelecao(l, c, e.shiftKey ? "ArrowLeft" : "ArrowRight", d.linhas, d.colunas); if (alvo[0] !== l || alvo[1] !== c) { e.preventDefault(); irPara(alvo); } }
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); limparFaixa(); }
    else if (k === "Escape") e.currentTarget.blur();
    else if (mod && e.code === "KeyV") {
      if (e.altKey) { e.preventDefault(); if (areaDeContas) colarCopiadas(areaDeContas.grade, "formato"); }   // Ctrl+Alt+V: só a formatação
      else modoDeColar.current = e.shiftKey ? "texto" : "tudo";   // Ctrl+Shift+V: só o texto
    }
    else if (mod && k.toLowerCase() === "b") { e.preventDefault(); alternar("n", true); }
    else if (mod && k.toLowerCase() === "i") { e.preventDefault(); alternar("i", true); }
    else if (mod && k.toLowerCase() === "a") { e.preventDefault(); setAncora([0, 0]); setPonta([d.linhas - 1, d.colunas - 1]); }
    else if (!mod && !e.altKey && k.length === 1) { e.preventDefault(); escrever(l, c, k); setEditando(true); }   // digitar numa célula escolhida troca o conteúdo, como no Excel
  }

  // Ao entrar na edição, o cursor vai para o fim do texto.
  useEffect(() => {
    if (!editando) return;
    const t = raiz.current?.querySelector<HTMLTextAreaElement>(`textarea[data-l="${al}"][data-c="${ac}"]`);
    if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  }, [editando, al, ac]);

  return (
    <Casca tipo="contas" node={props.node}>
      <div className="an-contas__caixa">
      {editavel && <Lapis dentro aberto={painel} aoAlternar={() => setPainel((v) => !v)} abrir="Editar a tabela (formatação, linhas e colunas)" fechar="Fechar a edição da tabela" />}
      <div ref={raiz} className="an-contas__rolagem">
        <table className={`an-contas${modoEdicao ? " is-editando" : ""}`} style={{ minWidth: d.colunas * 108 }}>
          <tbody>
            {d.celulas.map((linha, l) => (
              <tr key={l}>
                {linha.map((cru, c) => {
                  const r = resultados[l]![c]!;
                  const ativa = l === al && c === ac;
                  const emEdicao = ativa && modoEdicao;
                  const formula = cru.trim().startsWith("=");
                  const est = estiloDe(l, c);
                  const numerico = !emEdicao && "n" in r && !r.vazio && (formula || lerNumero(cru) !== null);
                  const erro = ehErro(r) && formula && !emEdicao;
                  const mostrado = emEdicao ? cru : textoDaCelula(cru, r, est.f);
                  const estiloTexto: CSSProperties = { ...(est.n ? { fontWeight: 700 } : {}), ...(est.i ? { fontStyle: "italic" } : {}), ...(!erro && hexDaCor(est.t) ? { color: hexDaCor(est.t)! } : {}), ...(est.a ? { textAlign: ALINHAMENTO_CSS[est.a] } : {}) };
                  const nome = `${indiceParaColuna(c)}${l + 1}`;
                  return (
                    <td key={c} className={`${erro ? "is-erro" : ""}${formula && !emEdicao && !d.cores?.[l]?.[c] ? " is-formula" : ""}${comFoco && varias && noFaixa(l, c) ? " is-sel" : ""}${ativa ? " is-ativa" : ""}`}
                      style={d.cores?.[l]?.[c] ? estiloDeCores({ cor: d.cores[l][c] }) : undefined}
                      onMouseEnter={(e) => { if (e.buttons === 1 && !modoEdicao && comFoco) setPonta([l, c]); }}>
                      <span className="an-contas__nome" aria-hidden>{nome}</span>
                      {editavel ? (
                        <textarea rows={1} className={`an-contas__celula${numerico ? " is-numero" : ""}`} data-l={l} data-c={c} spellCheck={false} aria-label={`Célula ${nome}`}
                          readOnly={!emEdicao} tabIndex={ativa ? 0 : -1} style={estiloTexto}
                          value={mostrado} title={formula && !emEdicao ? cru : undefined}
                          onFocus={() => { setComFoco(true); if (!ativa) { setAncora([l, c]); setPonta([l, c]); setEditando(false); } }}
                          onBlur={(e) => { if (!raiz.current?.contains(e.relatedTarget as unknown as globalThis.Node | null)) { setComFoco(false); setEditando(false); } }}
                          onMouseDown={(e) => { if (emEdicao) return; if (e.shiftKey) { e.preventDefault(); setPonta([l, c]); return; } jaEraAtiva.current = ativa && comFoco; }}
                          onClick={() => { if (jaEraAtiva.current && !editando) setEditando(true); jaEraAtiva.current = false; }}
                          onDoubleClick={() => setEditando(true)}
                          onChange={(e) => escrever(l, c, e.target.value.replace(/\n/g, " "))} onKeyDown={(e) => teclar(e, l, c)}
                          onPaste={(e) => colar(e, l, c)} onCopy={(e) => copiar(e, false)} onCut={(e) => copiar(e, true)} />
                      ) : <span className={`an-contas__celula${numerico ? " is-numero" : ""}`} style={estiloTexto}>{mostrado}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      {editavel && painel && (
        <>
          <Barra>
            <Botao rotulo="Acrescentar uma linha" desligado={d.linhas >= MAXIMO_DE_LINHAS} aoClicar={() => tamanho(d.linhas + 1, d.colunas)}><Plus size={14} aria-hidden /> Linha</Botao>
            <Botao rotulo="Acrescentar uma coluna" desligado={d.colunas >= MAXIMO_DE_COLUNAS} aoClicar={() => tamanho(d.linhas, d.colunas + 1)}><Plus size={14} aria-hidden /> Coluna</Botao>
            <Botao rotulo="Tirar a última linha" desligado={d.linhas <= 1} aoClicar={() => tamanho(d.linhas - 1, d.colunas)}><Minus size={14} aria-hidden /> Linha</Botao>
            <Botao rotulo="Tirar a última coluna" desligado={d.colunas <= 1} aoClicar={() => tamanho(d.linhas, d.colunas - 1)}><Minus size={14} aria-hidden /> Coluna</Botao>
          </Barra>
          <Barra>
            <Botao rotulo="Negrito (Ctrl+B)" ativo={!!doAtivo.n} aoClicar={() => alternar("n", true)}><TextB size={14} weight="bold" aria-hidden /></Botao>
            <Botao rotulo="Itálico (Ctrl+I)" ativo={!!doAtivo.i} aoClicar={() => alternar("i", true)}><TextItalic size={14} aria-hidden /></Botao>
            {ALINHAMENTOS_NA_BARRA.map(([v, rotulo, Icone]) => <Botao key={v} rotulo={rotulo} ativo={doAtivo.a === v} aoClicar={() => alternar("a", v)}><Icone size={14} aria-hidden /></Botao>)}
            {FORMATOS_NA_BARRA.map(([v, texto, rotulo]) => <Botao key={v} rotulo={rotulo} ativo={doAtivo.f === v} aoClicar={() => alternar("f", v)}>{texto}</Botao>)}
            <span className="an-contas__tintas" role="group" aria-label="Cor do texto">
              <button type="button" className={`an-contas__tinta is-padrao${!doAtivo.t ? " is-ativa" : ""}`} aria-label="Cor do texto padrão" title="Cor do texto padrão" onMouseDown={(e) => e.preventDefault()} onClick={() => estilar(({ t: _t, ...e }) => e)} />
              {TINTAS_DAS_CONTAS.map((t) => <button key={t} type="button" className={`an-contas__tinta${doAtivo.t === t ? " is-ativa" : ""}`} style={{ background: hexDaCor(t) ?? undefined }} aria-label={`Texto ${t}`} title={`Texto ${t}`} onMouseDown={(e) => e.preventDefault()} onClick={() => estilar((e) => ({ ...e, t }))} />)}
            </span>
            <SeletorDeCor solto semBorda cor={corDoAtivo} rotulo={`Cor de fundo da célula ${indiceParaColuna(ac)}${al + 1}`} aoMudar={(c) => pintar(noFaixa, c.cor)}
              aplicar={[{ rotulo: `Aplicar à linha ${al + 1}`, fn: (c) => pintar((l) => l === al, c.cor) }, { rotulo: `Aplicar à coluna ${indiceParaColuna(ac)}`, fn: (c) => pintar((_, k) => k === ac, c.cor) }, { rotulo: "Aplicar à tabela toda", fn: (c) => pintar(() => true, c.cor) }]} />
          </Barra>
        </>
      )}
    </Casca>
  );
}

/* ───── prompt ───── */
function PromptView(props: NodeViewProps) {
  const [d, mudar] = useDados("prompt", props);
  const editavel = useEditavel(props.editor);
  const [copiado, setCopiado] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!copiado) return; const t = window.setTimeout(() => setCopiado(false), 2500); return () => window.clearTimeout(t); }, [copiado]);
  async function copiar() {
    try { await navigator.clipboard.writeText(d.texto); }
    catch { area.current?.select(); document.execCommand("copy"); }
    setCopiado(true);
  }
  return (
    <Casca tipo="prompt" node={props.node} estilo={estiloDeCores(d)}>
      <div className="an-prompt__topo">
        <Campo valor={d.titulo} aoMudar={(v) => mudar((x) => ({ ...x, titulo: v }))} placeholder="Nome do prompt" editavel={editavel} className="an-prompt__titulo" />
        {editavel && <SeletorDeCor solto cor={d.cor} borda={d.borda} aoMudar={(c) => mudar((x) => ({ ...x, cor: c.cor, borda: c.borda }))} rotulo="Cores do prompt" />}
        <button type="button" className="an-v-botao an-prompt__copiar" onMouseDown={(e) => e.preventDefault()} onClick={() => void copiar()} disabled={d.texto === ""} data-testid="prompt-copiar">
          {copiado ? <><Check size={14} aria-hidden /> Copiado ✓</> : <><Copy size={14} aria-hidden /> Copiar prompt</>}
        </button>
      </div>
      {(editavel || d.quando.trim() !== "") && (
        <p className="an-prompt__quando"><b>Quando usar:</b>{" "}<Campo valor={d.quando} aoMudar={(v) => mudar((x) => ({ ...x, quando: v }))} placeholder="Para que serve e em que situação usar" editavel={editavel} className="an-prompt__quando-texto" /></p>
      )}
      {editavel
        ? <textarea ref={area} className="an-prompt__texto" rows={6} value={d.texto} spellCheck={false} placeholder="Escreva ou cole o prompt aqui" aria-label="Texto do prompt" onChange={(e) => mudar((x) => ({ ...x, texto: e.target.value }))} data-testid="prompt-texto" />
        : <pre className="an-prompt__texto is-leitura">{d.texto || "Prompt vazio."}</pre>}
      {editavel && <p className="an-v-dica" contentEditable={false}>{d.texto.length.toLocaleString("pt-BR")} caracteres</p>}
    </Casca>
  );
}

/* ───── os nós e o menu "/" ───── */
const VISTAS: Record<TipoVisual, (p: NodeViewProps) => ReactNode> = { fluxo: FluxoView, matriz: MatrizView, piramide: PiramideView, numeros: NumerosView, cartoes: CartoesView, links: LinksView, contas: ContasView, prompt: PromptView };

function criarNo(tipo: TipoVisual) {
  return Node.create({
    name: tipo, group: "block", atom: true, selectable: true, draggable: true,
    addAttributes() {
      return {
        dados: {
          default: null,
          parseHTML: (el: HTMLElement) => { try { return JSON.parse(el.getAttribute("data-dados") ?? "null"); } catch { return null; } },
          renderHTML: (a: Record<string, unknown>) => (a.dados ? { "data-dados": JSON.stringify(a.dados) } : {}),
        },
      };
    },
    parseHTML() { return [{ tag: `div[data-visual="${tipo}"]` }]; },
    renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-visual": tipo })]; },
    addNodeView() { return ReactNodeViewRenderer(VISTAS[tipo] as never); },
  });
}
/** Os oito nós, prontos para a lista de extensões do editor. */
export const NosVisuais = TIPOS_VISUAIS.map(criarNo);

/** As entradas do menu "/" (e do menu dos blocos): uma por bloco, com o que ele tem a dizer e as palavras que o encontram. */
export const ITENS_VISUAIS: { id: TipoVisual; titulo: string; descricao: string; palavras: string[]; icone: ReactNode }[] = [
  { id: "fluxo", titulo: "Fluxo (passo a passo)", descricao: "Etapas em sequência, ligadas por setas.", palavras: ["fluxo", "passo", "passo a passo", "processo", "etapas", "sequencia", "flow", "steps"], icone: <FlowArrow size={18} /> },
  { id: "matriz", titulo: "Matriz 2x2", descricao: "Quatro quadrantes (SWOT, prioridades…); dá para aumentar linhas e colunas.", palavras: ["matriz", "2x2", "swot", "quadrantes", "grade", "matrix", "eisenhower", "fofa"], icone: <GridFour size={18} /> },
  { id: "piramide", titulo: "Pirâmide ou funil", descricao: "Níveis empilhados, do topo à base (ou do funil à ponta).", palavras: ["piramide", "funil", "niveis", "pyramid", "funnel", "camadas"], icone: <Triangle size={18} /> },
  { id: "numeros", titulo: "Números", descricao: "Números grandes em destaque, cada um com legenda.", palavras: ["numeros", "metricas", "kpi", "indicadores", "estatisticas", "valores", "numbers", "metrics"], icone: <Hash size={18} /> },
  { id: "cartoes", titulo: "Cartões", descricao: "Caixas lado a lado, cada uma com título e texto.", palavras: ["cartoes", "cards", "caixas", "blocos", "cartao"], icone: <Cards size={18} /> },
  { id: "links", titulo: "Links", descricao: "Uma lista de links com nome, para abrir com um clique.", palavras: ["links", "link", "atalhos", "enderecos", "urls", "sites", "favoritos"], icone: <LinkSimple size={18} /> },
  { id: "contas", titulo: "Contas", descricao: "Tabela estilo Excel com fórmulas: soma, subtração, multiplicação, divisão…", palavras: ["contas", "calculo", "calculadora", "planilha", "excel", "formula", "soma", "tabela", "sheet", "spreadsheet", "matematica"], icone: <Calculator size={18} /> },
  { id: "prompt", titulo: "Prompt", descricao: "Um texto pronto para copiar e colar numa I.A., com nome e quando usar.", palavras: ["prompt", "ia", "gpt", "claude", "gemini", "instrucao", "comando", "copiar"], icone: <Sparkle size={18} /> },
];

/** O conteúdo que o menu insere. */
export const novoBlocoVisual = (tipo: TipoVisual) => ({ type: tipo, attrs: { dados: dadosIniciais(tipo) } });
