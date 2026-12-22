"use client";

/* O motor de anotações do app Família Kuster, no CRM. As diferenças para o de lá: os blocos do CRM
   (`kit/blocoCrm.tsx`), sem o Diagrama nem o que é do Arsenal, e as peças de tela em `ds.tsx`. */
import { EditorContent, Extension, Node, NodeViewWrapper, ReactNodeViewRenderer, ReactRenderer, mergeAttributes, useEditor, useEditorState, type Editor, type NodeViewProps, type Range } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import { Placeholder } from "@tiptap/extensions";
import { Citacao, KitNotion } from "./kit/teclado";
import { KitDeBlocos, atributosDeDom, destacarBloco } from "./kit/blocos";
import { AlcaDoBloco } from "./kit/AlcaDoBloco";
import { KitSelecao } from "./kit/selecao";
import { Lasso } from "./kit/Lasso";
import { CorDoTexto, KitTexto, alternarLink, pintarTrecho } from "./kit/texto";
import { CORES, NOMES_DAS_CORES } from "./kit/blocos";
import { NOME_DO_TIPO, type TipoDeBloco } from "./kit/atalhos";
import { transformarBloco } from "./kit/teclado";
import { Contexto } from "./kit/contexto";
import { CodigoCompleto } from "./kit/codigo";
import { Callout, Indice, Mencao } from "./kit/novos";
import { BlocoCrm, ITENS_DO_CRM, novoBlocoDoCrm } from "./kit/blocoCrm";
import { ITENS_VISUAIS, NosVisuais, novoBlocoVisual } from "./kit/visuais";
import { anotarRecortadas, esquecerRecortada, foiRecortada } from "./kit/recortadas";
import { CartaoDeLink, ColarLinkDeVideo } from "./kit/cartaoDeLink";
import { AcompanharDigitacao } from "./kit/acompanhar";
import { ArquivoDaNota, Imagem, KitMidia, escolherArquivos, inserirArquivos, inserirImagemPorLink, type Avisar } from "./kit/midia";
import { BarraDoTeclado, ehCelular } from "./kit/BarraDoTeclado";
import { Localizar } from "./kit/localizar";
import { PainelLocalizar } from "./kit/PainelLocalizar";
import { KitRecuo } from "./kit/recuo";
import { Colunas, Coluna, colunasVazias, soltarNaLateral } from "./kit/colunas";
import { ArrastoDeBlocos } from "./kit/arrasto";
import { AparenciaDoCard, Galeria } from "./kit/galeria";
import { BotaoDeTexto, DialogoDoBotao, abrirDialogoDoBotao } from "./kit/botao";
import { corDaNota, dataCurta, ehCorDeCard } from "@/lib/anotacoes/cartao";
import { PluginKey } from "@tiptap/pm/state";
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from "@tiptap/suggestion";
import { forwardRef, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { CaretRight, CheckSquare, Cursor, MagnifyingGlass, Code, Columns, CursorClick, FileText, Palette, SquaresFour, Trash, ImageIcon, Info, PencilSimple, Paperclip, ListBullets, ListNumbers, Minus, Quotes, Table, TextAa, TextHOne, TextHThree, TextHTwo } from "@/lib/ui/icons";
import { ColarMarkdown } from "@/components/anotacoes/ColarMarkdown";
import { useToast } from "@/components/anotacoes/ds";
import { dobrar } from "@/lib/anotacoes/busca";
import { ajustarCartoes, cartoesDoDocumento, type Documento } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import type { ResumoDaNota } from "@/lib/anotacoes/paginas";

/* ───── cartão de subpágina ───── */
/** Solto na página é uma linha; dentro de uma galeria (ver `.an-galeria` no CSS) o mesmo cartão aparece como card colorido. */
function CartaoDeSubpagina({ node, editor, getPos }: NodeViewProps) {
  const { paginas, abrir, mudarIcone } = useContext(Contexto);
  const [personalizando, setPersonalizando] = useState(false);
  const pageId = String(node.attrs.pageId ?? "");
  const pagina = paginas.find((p) => p.id === pageId && !p.deleted_at);
  const capa = ehCorDeCard(node.attrs.capa) ? node.attrs.capa : null;
  const [c1, c2] = corDaNota(pageId, capa);
  const nome = pagina ? pagina.title || "Sem título" : "";
  const icone = (tamanho: number) => (pagina?.icon ? <span className="an-icone" style={{ fontSize: tamanho }}>{pagina.icon}</span> : <FileText size={tamanho} className="an-t-mudo" aria-hidden />);
  /** Tirar o card do texto manda a subpágina para a lixeira (dá para restaurar de lá). */
  function tirar() {
    const pos = getPos();
    if (pos === undefined) return;
    editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run();
  }
  /** A cor fica no cartão (dentro do texto da página que tem a galeria). */
  function pintar(nova: string | null) {
    const pos = getPos();
    if (pos === undefined) return;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, capa: nova }));
  }
  return (
    <NodeViewWrapper className="an-subpagina-no" contentEditable={false} {...atributosDeDom(node.attrs)}>
      {pagina && (
        <>
          <button type="button" onClick={() => abrir(pageId)} className="an-subpagina" data-testid="cartao-subpagina">
            {icone(18)}
            <span className="an-nome">{nome}</span>
          </button>
          <div className="an-subpagina-card" data-testid="card-da-galeria">
            <button type="button" className="an-card__abrir" onClick={() => abrir(pageId)} aria-label={`Abrir ${nome}`}>
              <span className="an-card__capa" style={{ background: `linear-gradient(110deg, ${c1}, ${c2})` }}>
                <span className="an-card__marca" aria-hidden>{icone(64)}</span>
              </span>
              <span className="an-card__corpo">
                <span className="an-card__titulo"><span style={{ color: c1 }}>{icone(16)}</span><span className="an-nome">{nome}</span></span>
                <span className="an-t-legenda an-t-mudo">{dataCurta(pagina.updated_at)}</span>
              </span>
            </button>
            <button type="button" className="an-mais an-card__mais an-card__aparencia" aria-label={`Cor e emoji de ${nome}`} title="Cor e emoji do card" onMouseDown={(e) => e.preventDefault()} onClick={() => setPersonalizando(true)} data-testid="card-aparencia"><Palette size={16} aria-hidden /></button>
            <button type="button" className="an-mais an-card__mais an-card__tirar" aria-label={`Mover ${nome} para a lixeira`} title="Mover para a lixeira" onMouseDown={(e) => e.preventDefault()} onClick={tirar}><Trash size={16} aria-hidden /></button>
          </div>
          {personalizando && <AparenciaDoCard aberto aoFechar={() => setPersonalizando(false)} capa={capa} icone={pagina.icon} aoCor={pintar} aoEmoji={mudarIcone ? (icone) => mudarIcone(pageId, icone) : null} />}
        </>
      )}
    </NodeViewWrapper>
  );
}
const Subpagina = Node.create({
  name: "subpagina", group: "block", atom: true, selectable: true, draggable: true,
  addAttributes() {
    return {
      pageId: { default: "", parseHTML: (el) => el.getAttribute("data-page-id") ?? "", renderHTML: (a) => ({ "data-page-id": a.pageId }) },
      /** A cor do card na galeria (nome em CORES_DOS_CARDS); sem ela, a cor é automática. */
      capa: { default: null, parseHTML: (el) => { const v = el.getAttribute("data-capa"); return ehCorDeCard(v) ? v : null; }, renderHTML: (a) => (ehCorDeCard(a.capa) ? { "data-capa": a.capa } : {}) },
    };
  },
  parseHTML() { return [{ tag: "div[data-subpagina]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-subpagina": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(CartaoDeSubpagina); },
});

/* ───── menu "/" ───── */
interface ItemDoMenu { id: string; titulo: string; descricao: string; palavras: string[]; icone: ReactNode; executar: (editor: Editor, range: Range) => void }

const LISTA_VAZIA = "Nada encontrado";
const ListaDoMenu = forwardRef<{ aoTeclar: (p: SuggestionKeyDownProps) => boolean }, SuggestionProps<ItemDoMenu>>(function ListaDoMenu({ items, command }, ref) {
  const [marcado, setMarcado] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => setMarcado(0), [items]);
  useEffect(() => { caixa.current?.querySelector<HTMLElement>(".is-marcado")?.scrollIntoView({ block: "nearest" }); }, [marcado]);
  useImperativeHandle(ref, () => ({
    aoTeclar: ({ event }) => {
      if (items.length === 0) return false;
      if (event.key === "ArrowDown") { setMarcado((m) => (m + 1) % items.length); return true; }
      if (event.key === "ArrowUp") { setMarcado((m) => (m + items.length - 1) % items.length); return true; }
      if (event.key === "Enter" || event.key === "Tab") { command(items[marcado]); return true; }
      return false;
    },
  }), [items, marcado, command]);
  return (
    <div ref={caixa} className="an-menu" role="listbox" aria-label="Blocos" data-testid="menu-de-blocos">
      {items.length === 0 ? <p className="an-menu__vazio">{LISTA_VAZIA}</p> : items.map((item, i) => (
        <button key={item.id} type="button" role="option" aria-selected={i === marcado} className={`an-menu__item${i === marcado ? " is-marcado" : ""}`}
          onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setMarcado(i)} onClick={() => command(item)}>
          <span className="an-menu__icone" aria-hidden>{item.icone}</span>
          <span className="an-menu__texto"><b>{item.titulo}</b><small>{item.descricao}</small></span>
        </button>
      ))}
    </div>
  );
});

export function abrirMenu() {
  let componente: ReactRenderer<{ aoTeclar: (p: SuggestionKeyDownProps) => boolean }, SuggestionProps<ItemDoMenu>> | null = null;
  const posicionar = (props: SuggestionProps<ItemDoMenu>) => {
    const el = componente?.element as HTMLElement | undefined;
    const r = props.clientRect?.();
    if (!el || !r) return;
    const altura = el.offsetHeight, largura = el.offsetWidth || 300;
    el.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - largura - 8))}px`;
    const embaixo = r.bottom + 6;
    el.style.top = `${embaixo + altura > window.innerHeight - 8 && r.top - altura - 6 > 8 ? r.top - altura - 6 : embaixo}px`;
  };
  return {
    onStart: (props: SuggestionProps<ItemDoMenu>) => {
      componente = new ReactRenderer(ListaDoMenu, { props, editor: props.editor });
      const el = componente.element as HTMLElement;
      el.className = "an-menu-flutuante";
      document.body.appendChild(el);
      requestAnimationFrame(() => posicionar(props));
    },
    onUpdate: (props: SuggestionProps<ItemDoMenu>) => { componente?.updateProps(props); requestAnimationFrame(() => posicionar(props)); },
    onKeyDown: (props: SuggestionKeyDownProps) => {
      if (props.event.key === "Escape") { componente?.element.remove(); return true; }
      return componente?.ref?.aoTeclar(props) ?? false;
    },
    onExit: () => { componente?.element.remove(); componente?.destroy(); componente = null; },
  };
}

const ComandoBarra = Extension.create<{ itens: () => ItemDoMenu[] }>({
  name: "comandoBarra",
  addOptions() { return { itens: () => [] }; },
  addProseMirrorPlugins() {
    return [Suggestion<ItemDoMenu>({
      editor: this.editor, char: "/", allowSpaces: false,
      items: ({ query }) => {
        const q = dobrar(query.trim());
        const achados = this.options.itens().filter((i) => !q || [i.titulo, ...i.palavras].some((t) => dobrar(t).includes(q)));
        // quem tem o nome começando pelo que foi digitado vem primeiro (“/números” acha Números antes de Lista numerada); o resto mantém a ordem
        const rank = (i: ItemDoMenu) => (!q ? 0 : dobrar(i.titulo).startsWith(q) ? 0 : 1);
        return achados.map((i, k) => ({ i, k })).sort((a, b) => rank(a.i) - rank(b.i) || a.k - b.k).map((x) => x.i);
      },
      command: ({ editor, range, props }) => props.executar(editor, range),
      render: abrirMenu,
    })];
  },
});

const ComandoArroba = Extension.create<{ paginas: () => readonly ResumoDaNota[]; atual: () => string; ativo: () => boolean }>({
  name: "comandoArroba",
  addOptions() { return { paginas: () => [], atual: () => "", ativo: () => false }; },
  addProseMirrorPlugins() {
    return [Suggestion<ItemDoMenu>({
      editor: this.editor, char: "@", allowSpaces: false, pluginKey: new PluginKey("sugestaoArroba"),
      items: ({ query }) => {
        if (!this.options.ativo()) return [];
        const q = dobrar(query.trim());
        return this.options.paginas().filter((p) => !p.deleted_at && p.id !== this.options.atual() && (!q || dobrar(p.title || "Sem título").includes(q))).slice(0, 8)
          .map((p): ItemDoMenu => ({
            id: p.id, titulo: p.title || "Sem título", descricao: "Mencionar esta página", palavras: [],
            icone: p.icon ? <span>{p.icon}</span> : <FileText size={18} />,
            executar: (e, r) => { e.chain().focus().deleteRange(r).insertContent([{ type: "mencao", attrs: { pageId: p.id } }, { type: "text", text: " " }]).run(); },
          }));
      },
      command: ({ editor, range, props }) => props.executar(editor, range),
      render: abrirMenu,
    })];
  },
});

const apagar = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);
export function itensDoMenu(criarSubpagina: (() => Promise<string | null>) | null, avisar: Avisar, comAnotacao = false): ItemDoMenu[] {
  const icone = (n: ReactNode) => n;
  const itens: ItemDoMenu[] = [
    { id: "texto", titulo: "Texto", descricao: "Um parágrafo comum.", palavras: ["paragrafo", "texto", "normal", "text", "p"], icone: icone(<TextAa size={18} />), executar: (e, r) => apagar(e, r).setParagraph().run() },
    { id: "h1", titulo: "Título 1", descricao: "Título grande.", palavras: ["titulo", "h1", "heading", "heading1", "grande", "title"], icone: icone(<TextHOne size={18} />), executar: (e, r) => apagar(e, r).setHeading({ level: 1 }).run() },
    { id: "h2", titulo: "Título 2", descricao: "Título médio.", palavras: ["titulo", "h2", "heading", "heading2", "medio"], icone: icone(<TextHTwo size={18} />), executar: (e, r) => apagar(e, r).setHeading({ level: 2 }).run() },
    { id: "h3", titulo: "Título 3", descricao: "Título pequeno.", palavras: ["titulo", "h3", "heading", "heading3", "pequeno"], icone: icone(<TextHThree size={18} />), executar: (e, r) => apagar(e, r).setHeading({ level: 3 }).run() },
    { id: "tarefas", titulo: "Lista de tarefas", descricao: "Itens com caixinha para marcar.", palavras: ["checkbox", "tarefa", "todo", "check", "lista", "caixinha"], icone: icone(<CheckSquare size={18} />), executar: (e, r) => apagar(e, r).toggleTaskList().run() },
    { id: "marcadores", titulo: "Lista com marcadores", descricao: "Uma lista simples com bolinhas.", palavras: ["lista", "bullet", "bullets", "marcadores", "bolinhas", "ul", "list"], icone: icone(<ListBullets size={18} />), executar: (e, r) => apagar(e, r).toggleBulletList().run() },
    { id: "numerada", titulo: "Lista numerada", descricao: "Uma lista com 1, 2, 3…", palavras: ["lista", "numerada", "numbered", "numeros", "ordenada", "ol"], icone: icone(<ListNumbers size={18} />), executar: (e, r) => apagar(e, r).toggleOrderedList().run() },
    { id: "toggle", titulo: "Toggle", descricao: "Um título que mostra e esconde o que está dentro.", palavras: ["toggle", "recolher", "expandir", "sanfona", "esconder"], icone: icone(<CaretRight size={18} />), executar: (e, r) => apagar(e, r).setDetails().updateAttributes("details", { open: true }).run() },
    { id: "tabela", titulo: "Tabela", descricao: "Linhas e colunas (3 × 3 para começar).", palavras: ["tabela", "table", "grade", "colunas", "linhas"], icone: icone(<Table size={18} />), executar: (e, r) => apagar(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { id: "citacao", titulo: "Citação", descricao: "Um trecho em destaque.", palavras: ["citacao", "quote", "blockquote", "destaque"], icone: icone(<Quotes size={18} />), executar: (e, r) => apagar(e, r).toggleBlockquote().run() },
    { id: "codigo", titulo: "Código", descricao: "Texto em fonte de código.", palavras: ["codigo", "code", "programacao", "codeblock"], icone: icone(<Code size={18} />), executar: (e, r) => apagar(e, r).toggleCodeBlock().run() },
    { id: "callout", titulo: "Callout", descricao: "Uma caixa colorida com ícone para dar destaque.", palavras: ["callout", "aviso", "destaque", "caixa", "nota", "dica"], icone: icone(<Info size={18} />), executar: (e, r) => apagar(e, r).insertContent({ type: "callout", content: [{ type: "paragraph" }] }).run() },
    ...[1, 2, 3].map((n): ItemDoMenu => ({ id: `toggle-h${n}`, titulo: `H${n} Toggle (título ${n} que recolhe)`, descricao: `Um título ${n === 1 ? "grande" : n === 2 ? "médio" : "pequeno"} que mostra e esconde o que está dentro.`, palavras: ["toggle", "titulo", `h${n}`, `h${n} toggle`, `toggle h${n}`, "heading", "recolher", `toggleh${n}`, `titulo ${n} com toggle`, "sanfona"], icone: icone(n === 1 ? <TextHOne size={18} /> : n === 2 ? <TextHTwo size={18} /> : <TextHThree size={18} />), executar: (e, r) => apagar(e, r).setDetails().updateAttributes("details", { open: true, nivel: n }).run() })),
    ...[2, 3, 4, 5].map((n): ItemDoMenu => ({ id: `colunas-${n}`, titulo: `${n} colunas`, descricao: "Blocos lado a lado (empilham no celular).", palavras: ["colunas", "coluna", "columns", `${n}colunas`, `${n} colunas`, "lado a lado"], icone: icone(<Columns size={18} />), executar: (e, r) => apagar(e, r).insertContent(colunasVazias(n)).run() })),
    { id: "imagem", titulo: "Imagem", descricao: "Enviar uma foto (também dá para colar com Ctrl+V ou arrastar).", palavras: ["imagem", "foto", "image", "picture", "upload", "figura"], icone: icone(<ImageIcon size={18} />), executar: (e, r) => { apagar(e, r).run(); escolherArquivos("image/*", (arqs) => { void inserirArquivos(e, arqs, avisar); }); } },
    { id: "imagem-link", titulo: "Imagem por link", descricao: "Mostrar uma imagem a partir de um endereço da internet.", palavras: ["imagem", "link", "url", "foto", "endereco"], icone: icone(<ImageIcon size={18} />), executar: (e, r) => { apagar(e, r).run(); inserirImagemPorLink(e, avisar); } },
    { id: "arquivo", titulo: "Arquivo", descricao: "Anexar um documento (PDF, planilha, zip…).", palavras: ["arquivo", "anexo", "file", "pdf", "documento", "upload"], icone: icone(<Paperclip size={18} />), executar: (e, r) => { apagar(e, r).run(); escolherArquivos("", (arqs) => { void inserirArquivos(e, arqs, avisar); }); } },
    ...ITENS_VISUAIS.map((v): ItemDoMenu => ({ id: v.id, titulo: v.titulo, descricao: v.descricao, palavras: v.palavras, icone: icone(v.icone), executar: (e, r) => apagar(e, r).insertContent(novoBlocoVisual(v.id)).run() })),
    ...ITENS_DO_CRM.map((v): ItemDoMenu => ({ id: v.id, titulo: v.titulo, descricao: v.descricao, palavras: v.palavras, icone: icone(v.icone), executar: (e, r) => apagar(e, r).insertContent(novoBlocoDoCrm(v.id)).run() })),
    { id: "indice", titulo: "Índice", descricao: "A lista clicável dos títulos da página.", palavras: ["indice", "sumario", "toc", "contents", "table of contents"], icone: icone(<ListNumbers size={18} />), executar: (e, r) => apagar(e, r).insertContent({ type: "indice" }).run() },
    { id: "botao", titulo: "Botão", descricao: "Um botãozinho colorido na linha, que leva a um link.", palavras: ["botao", "button", "link", "cta", "atalho"], icone: icone(<CursorClick size={18} />), executar: (e, r) => { apagar(e, r).run(); abrirDialogoDoBotao(e); } },
    { id: "divisor", titulo: "Divisor", descricao: "Uma linha para separar partes.", palavras: ["divisor", "linha", "separador", "hr", "divider", "line"], icone: icone(<Minus size={18} />), executar: (e, r) => apagar(e, r).setHorizontalRule().run() },
  ];
  if (comAnotacao) {
    itens.unshift({
      id: "anotacao", titulo: "Anotação", descricao: "Um recado de produção: não faz parte do texto e o cliente não vê.", palavras: ["anotacao", "nota", "recado", "interno", "producao", "cena", "observacao"], icone: icone(<PencilSimple size={18} />),
      executar: (e, r) => apagar(e, r).insertContent({ type: "callout", attrs: { icone: "📝", interna: true }, content: [{ type: "paragraph" }] }).run(),
    });
  }
  if (criarSubpagina) {
    itens.push({
      id: "subpagina", titulo: "Subpágina", descricao: "Uma página dentro desta, como um cartão.", palavras: ["subpagina", "pagina", "page", "nova"], icone: icone(<FileText size={18} />),
      executar: (e, r) => {
        e.chain().focus().deleteRange(r).run();
        void criarSubpagina().then((id) => { if (id) e.chain().focus().insertContent({ type: "subpagina", attrs: { pageId: id } }).run(); });
      },
    }, {
      id: "galeria", titulo: "Galeria", descricao: "Várias subpáginas como cards, em colunas (uma embaixo da outra no celular). Começa com uma página.", palavras: ["galeria", "gallery", "cards", "cartoes", "subpaginas", "paginas", "grade"], icone: icone(<SquaresFour size={18} />),
      // Nasce com uma subpágina (uma página filha de verdade); as outras vêm pelo "+ Nova página" do bloco.
      executar: (e, r) => {
        e.chain().focus().deleteRange(r).run();
        void criarSubpagina().then((id) => { if (id) e.chain().focus().insertContent({ type: "galeria", content: [{ type: "subpagina", attrs: { pageId: id } }] }).run(); });
      },
    });
  }
  return itens;
}

/* ───── barras ───── */
const Botao = ({ ativo, rotulo, aoClicar, children }: { ativo?: boolean; rotulo: string; aoClicar: () => void; children: ReactNode }) => (
  <button type="button" className={`an-barra__botao${ativo ? " is-ativo" : ""}`} aria-pressed={ativo} aria-label={rotulo} title={rotulo} onMouseDown={(e) => e.preventDefault()} onClick={aoClicar}>{children}</button>
);

const TIPOS_DA_BARRA: TipoDeBloco[] = ["texto", "h1", "h2", "h3", "tarefas", "marcadores", "numerada", "toggle", "toggle-h1", "toggle-h2", "toggle-h3", "codigo"];

function BarraDeTexto({ editor, criarSubpagina }: { editor: Editor; criarSubpagina: () => Promise<string | null> }) {
  const e = useEditorState({ editor, selector: ({ editor: ed }) => ({ b: ed.isActive("bold"), i: ed.isActive("italic"), u: ed.isActive("underline"), s: ed.isActive("strike"), c: ed.isActive("code"), l: ed.isActive("link"), bt: ed.isActive("botao"), cor: (ed.getAttributes("corDoTexto").cor as string | null) ?? null }) });
  const [painel, setPainel] = useState<null | "tipo" | "cor">(null);
  const alternar = (p: "tipo" | "cor") => setPainel((atual) => (atual === p ? null : p));
  return (
    <div className="an-barra-caixa">
      <div className="an-barra" role="toolbar" aria-label="Formatar texto">
        <button type="button" className="an-barra__botao an-barra__botao--texto" aria-expanded={painel === "tipo"} aria-label="Transformar em" onMouseDown={(ev) => ev.preventDefault()} onClick={() => alternar("tipo")}>Transformar em ▾</button>
        <Botao ativo={e.b} rotulo="Negrito (Ctrl+B)" aoClicar={() => editor.chain().focus().toggleBold().run()}><b>N</b></Botao>
        <Botao ativo={e.i} rotulo="Itálico (Ctrl+I)" aoClicar={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Botao>
        <Botao ativo={e.u} rotulo="Sublinhado (Ctrl+U)" aoClicar={() => editor.chain().focus().toggleUnderline().run()}><u>S</u></Botao>
        <Botao ativo={e.s} rotulo="Tachado (Ctrl+Shift+S)" aoClicar={() => editor.chain().focus().toggleStrike().run()}><s>T</s></Botao>
        <Botao ativo={e.c} rotulo="Código (Ctrl+E)" aoClicar={() => editor.chain().focus().toggleCode().run()}><Code size={14} aria-hidden /></Botao>
        <Botao ativo={e.l} rotulo={e.l ? "Tirar o link (Ctrl+K)" : "Link (Ctrl+K)"} aoClicar={() => alternarLink(editor)}>🔗</Botao>
        <Botao ativo={e.bt} rotulo={e.bt ? "Editar o botão" : "Transformar em botão com link"} aoClicar={() => abrirDialogoDoBotao(editor)}><CursorClick size={15} aria-hidden /></Botao>
        <Botao ativo={painel === "cor" || !!e.cor} rotulo="Cor da letra e do fundo" aoClicar={() => alternar("cor")}><span data-cor={e.cor ?? undefined} style={{ fontWeight: 700 }}>A</span></Botao>
      </div>
      {painel === "tipo" && (
        <div className="an-menu an-menu--bloco an-barra__painel" role="menu" aria-label="Transformar em" data-testid="painel-transformar">
          {TIPOS_DA_BARRA.map((t) => <button key={t} type="button" role="menuitem" className="an-menu__item an-menu__item--linha" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { transformarBloco(editor, t, criarSubpagina); setPainel(null); }}><span className="an-menu__texto"><b>{NOME_DO_TIPO[t]}</b></span></button>)}
        </div>
      )}
      {painel === "cor" && (
        <div className="an-menu an-menu--bloco an-barra__painel an-cores" data-testid="painel-cor">
          <p className="an-menu__titulo">Cor da letra</p>
          <div className="an-cores__grade">
            <button type="button" className="an-cor an-cor--padrao" aria-label="Sem cor" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { pintarTrecho(editor, { cor: null }); setPainel(null); }}>A</button>
            {CORES.map((c) => <button key={c} type="button" className="an-cor" data-cor={c} aria-label={`Letra ${NOMES_DAS_CORES[c]}`} onMouseDown={(ev) => ev.preventDefault()} onClick={() => { pintarTrecho(editor, { cor: c }); setPainel(null); }}>A</button>)}
          </div>
          <p className="an-menu__titulo">Cor do fundo</p>
          <div className="an-cores__grade">
            <button type="button" className="an-cor an-cor--padrao" aria-label="Sem fundo" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { pintarTrecho(editor, { fundo: null }); setPainel(null); }} />
            {CORES.map((c) => <button key={c} type="button" className="an-cor an-cor--fundo" data-fundo={c} aria-label={`Fundo ${NOMES_DAS_CORES[c]}`} onMouseDown={(ev) => ev.preventDefault()} onClick={() => { pintarTrecho(editor, { fundo: c }); setPainel(null); }} />)}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Com o cursor numa tabela aparece o LÁPIS no canto superior direito dela (acima, como nos blocos visuais); ele liga e desliga a barra
 * (+ Linha, + Coluna, − Linha, − Coluna, Apagar tabela). Fechada, a tabela fica só com o conteúdo. Ao sair da tabela a barra fecha.
 */
function BarraDaTabela({ editor, papel }: { editor: Editor; papel: RefObject<HTMLDivElement | null> }) {
  const [aberta, setAberta] = useState(false);
  const [largura, setLargura] = useState(0);   // muda ao redimensionar a janela: refaz a posição
  useEffect(() => { const f = () => setLargura(window.innerWidth); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const lugar = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      if (!ed.isActive("table")) return null;
      const { $from } = ed.state.selection;
      for (let d = $from.depth; d > 0; d--) {
        if ($from.node(d).type.name !== "table") continue;
        const tabela = ed.view.nodeDOM($from.before(d)) as HTMLElement | null;
        const caixa = papel.current?.getBoundingClientRect();
        if (!tabela || !caixa) return null;
        const r = (tabela.closest(".tableWrapper") ?? tabela).getBoundingClientRect();
        return { top: Math.round(r.top - caixa.top), right: Math.round(caixa.right - r.right), largura };
      }
      return null;
    },
  });
  useEffect(() => { if (!lugar) setAberta(false); }, [lugar]);
  if (!lugar) return null;
  const f = () => editor.chain().focus();
  const rotulo = aberta ? "Fechar a edição da tabela" : "Editar a tabela (linhas e colunas)";
  return (
    <>
      <button type="button" className={`an-v-lapis an-tabela-lapis${aberta ? " is-aberto" : ""}`} style={{ top: lugar.top - 30, right: lugar.right, bottom: "auto", opacity: 1 }} aria-label={rotulo} title={rotulo} aria-pressed={aberta} data-testid="tabela-lapis"
        onMouseDown={(e) => e.preventDefault()} onClick={() => setAberta((v) => !v)}><PencilSimple size={15} weight={aberta ? "fill" : "regular"} aria-hidden /></button>
      {aberta && (
        <div className="an-barra an-barra--tabela" role="toolbar" aria-label="Tabela" data-testid="barra-da-tabela">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => f().addRowAfter().run()}>+ Linha</button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => f().addColumnAfter().run()}>+ Coluna</button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => f().deleteRow().run()}>− Linha</button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => f().deleteColumn().run()}>− Coluna</button>
          <button type="button" className="an-perigo" onMouseDown={(e) => e.preventDefault()} onClick={() => f().deleteTable().run()}>Apagar tabela</button>
        </div>
      )}
    </>
  );
}

/* ───── o editor ───── */
export interface FerramentasDoEditor { selecionando: boolean; localizando: boolean; alternarSelecao: () => void; alternarLocalizar: () => void }
export interface PropsDoEditorDeNotas {
  /** O conteúdo salvo. Lido UMA vez, ao abrir (use `key={id}` para trocar de página). */
  inicial: Documento;
  editavel: boolean;
  paginas: readonly ResumoDaNota[];
  /** O id da página aberta: as subpáginas dela são as filhas na árvore. */
  paginaId: string;
  aoMudar: (documento: Documento) => void;
  aoAbrir: (id: string) => void;
  /** Cria uma subpágina nesta página e devolve o id (ou nulo se falhou). */
  aoCriarSubpagina: () => Promise<string | null>;
  /** Muda o ícone (emoji) de uma subpágina: o card da galeria escolhe o emoji por aqui. */
  aoMudarIcone?: (id: string, icone: string | null) => void;
  /** O cartão foi tirado do texto: a subpágina vai para a lixeira. */
  aoRemoverSubpagina: (id: string) => void;
  /** O cartão tirado voltou ao texto (Ctrl+Z): a subpágina sai da lixeira. */
  aoRestaurarSubpagina?: (id: string) => void;
  /** Um cartão de subpágina que NÃO era filha desta página entrou no texto (colado depois de recortar em outra página): a subpágina passa a ser filha desta. */
  aoAdotarSubpagina?: (id: string) => void;
  /** A ordem dos cartões mudou: a barra lateral segue a mesma ordem. */
  aoReordenarSubpaginas: (ids: string[]) => void;
  /** Dentro da Início (janela pequena): sem a folga grande no fim da página. */
  compacto?: boolean;
  /** Entrega a quem está fora do editor uma função que leva o cursor para o começo da primeira linha (o Enter no título usa). */
  aoPronto?: (focarNoComeco: () => void) => void;
  /** Se vier, os ícones de selecionar e localizar não aparecem no canto do texto: quem chamou os põe num menu e usa estas funções. Recebe de novo a cada mudança de estado. */
  aoFerramentas?: (f: FerramentasDoEditor) => void;
  /** O texto não é uma página de Anotações (ex.: a peça de conteúdo, o compromisso): sem subpáginas nem menções; o resto é o mesmo. */
  semPaginas?: boolean;
  /** Mostra no menu "/" o bloco Anotação (o recado interno das peças de conteúdo). */
  comAnotacao?: boolean;
  /** As rotas de envio e leitura dos arquivos; sem isto, as das Anotações. */
  lugar?: LugarDosArquivos;
  /** Entrega a quem está fora do editor um jeito de pôr conteúdo no texto (importar, inserir um gancho). Ctrl+Z desfaz. */
  aoControle?: (c: ControleDoEditor) => void;
}
export interface ControleDoEditor { inserir: (nos: Documento, onde: "inicio" | "fim" | "tudo") => void }

/**
 * O EDITOR DE ANOTAÇÕES (Tiptap), no estilo Notion: a página é um papel em branco — clique e escreva; "/" abre o menu de blocos
 * (texto, títulos, tarefas, listas, toggle, tabela, citação, código, divisor e subpágina); a alça à esquerda arrasta os blocos;
 * selecionar um trecho mostra a barra de formatação. As SUBPÁGINAS são cartões dentro do texto, na ordem que você arrastar.
 * O documento é o `content` do Tiptap, guardado como veio (`lib/anotacoes/documento.ts`).
 */
export default function EditorDeNotas({ inicial, editavel, paginas, paginaId, aoMudar, aoAbrir, aoCriarSubpagina, aoMudarIcone, aoRemoverSubpagina, aoRestaurarSubpagina, aoAdotarSubpagina, aoReordenarSubpaginas, compacto, aoPronto, aoFerramentas, semPaginas, comAnotacao, lugar, aoControle }: PropsDoEditorDeNotas) {
  // As filhas vivas desta página, na ordem da árvore: o documento é ajustado a elas ao abrir (só nas suas; a página do outro só se lê).
  const conteudo = useMemo(() => {
    if (!editavel) return inicial;
    const filhas = paginas.filter((p) => p.parent_id === paginaId && !p.deleted_at).sort((a, b) => a.position - b.position).map((p) => p.id);
    return ajustarCartoes(inicial, filhas);
    // Só ao abrir: depois, quem manda no documento é quem está digitando.
   
  }, []);

  const [cartoesIniciais] = useState(() => cartoesDoDocumento(conteudo));
  const anteriores = useRef<string[]>(cartoesIniciais);
  const ordemAplicada = useRef<string>(JSON.stringify(cartoesIniciais));
  const [ilegivel, setIlegivel] = useState(false);
  /** Cartões tirados do texto nesta sessão → já apareceu na lixeira? (se a página sair de lá pelo "Desfazer" do aviso, o cartão volta ao texto) */
  const tiradas = useRef(new Map<string, boolean>());

  // Os callbacks mudam a cada render; o editor é criado uma vez e lê sempre a versão mais nova.
  const toast = useToast();
  const [localizando, setLocalizando] = useState(false);
  const [selecionando, setSelecionando] = useState(false);   // modo selecionar blocos (o botão do cursor)
  useEffect(() => { aoFerramentas?.({ selecionando, localizando, alternarSelecao: () => setSelecionando((v) => !v), alternarLocalizar: () => setLocalizando((v) => !v) }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [selecionando, localizando, !!aoFerramentas]);
  const cantos = !aoFerramentas;   // sem menu próprio, os ícones ficam no canto do texto
  const abrirLocalizar = useRef(() => setLocalizando(true));
  const ao = useRef({ avisar: (m: string) => toast(m), paginas, paginaId, aoMudar, aoRemoverSubpagina, aoRestaurarSubpagina, aoAdotarSubpagina, aoReordenarSubpaginas, aoCriarSubpagina, editavel });
  ao.current = { avisar: (m: string) => toast(m), paginas, paginaId, aoMudar, aoRemoverSubpagina, aoRestaurarSubpagina, aoAdotarSubpagina, aoReordenarSubpaginas, aoCriarSubpagina, editavel };

  const extensoes = useMemo(() => [
    StarterKit.configure({ blockquote: false, codeBlock: false, dropcursor: { color: "var(--color-accent)", width: 3, class: "an-guia" }, heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" } } }),
    TaskList, TaskItem.configure({ nested: true, a11y: { checkboxLabel: (no) => `Tarefa: ${no.textContent || "vazia"}` } }),
    TableKit.configure({ table: { resizable: false } }),
    Details.configure({ persist: true }), DetailsSummary, DetailsContent,
    Placeholder.configure({ includeChildren: true, placeholder: ({ node }) => (node.type.name === "heading" ? "Título" : node.type.name === "detailsSummary" ? "Toggle" : "Digite “/” para ver os blocos…") }),
    Subpagina, Galeria, Citacao, CodigoCompleto, Callout, Indice, Mencao, Colunas, Coluna, ArrastoDeBlocos.configure({ lateral: (ed, o, alvo, lado) => soltarNaLateral(ed, o.de, alvo, lado), lateralPara: (o) => o.nos.childCount === 1 }), Imagem, ArquivoDaNota, CartaoDeLink, ColarLinkDeVideo, AcompanharDigitacao, ...NosVisuais, BlocoCrm, ColarMarkdown, KitMidia.configure({ avisar: (m: string) => ao.current.avisar(m), ...(lugar ? { lugar } : {}) }), KitDeBlocos, CorDoTexto, BotaoDeTexto, KitTexto,
    KitSelecao.configure({ criarSubpagina: () => ao.current.aoCriarSubpagina() }),
    KitNotion.configure({ criarSubpagina: () => ao.current.aoCriarSubpagina() }),
    KitRecuo,
    Localizar.configure({ aoAbrir: () => abrirLocalizar.current() }),
    ComandoArroba.configure({ paginas: () => ao.current.paginas, atual: () => ao.current.paginaId, ativo: () => ao.current.editavel && !semPaginas }),
    ComandoBarra.configure({ itens: () => (ao.current.editavel ? itensDoMenu(semPaginas ? null : () => ao.current.aoCriarSubpagina(), (m) => ao.current.avisar(m), comAnotacao) : []) }),
  ], []);

  const editor = useEditor({
    immediatelyRender: true, // o editor só existe no navegador (EditorDeNotasCarregavel, ssr: false)
    extensions: extensoes,
    // Sempre termina numa linha de texto vazia (depois de cartão, tabela ou código ainda dá para clicar e escrever).
    content: { type: "doc", content: conteudo[conteudo.length - 1]?.type === "paragraph" ? conteudo : [...conteudo, { type: "paragraph" }] },
    editable: editavel,
    enableContentCheck: true,
    onContentError: ({ editor: ed }) => { ed.setEditable(false); setIlegivel(true); }, // formato que o editor não entende: só se lê, nada é gravado por cima
    editorProps: {
      // Ctrl+X em cartões de subpágina: guarda quais foram, para não irem para a lixeira
      handleDOMEvents: { cut: (view) => { anotarRecortadas(view.state.selection.content().content); return false; } },
      attributes: { class: "an-editor", "aria-label": "Texto da página", spellcheck: "true" },
      // Link: em página só de leitura (ou com Ctrl/⌘ apertado) um clique abre; editando, o clique só põe o cursor.
      handleClick: (_view, _pos, evento) => {
        const link = (evento.target as HTMLElement).closest("a");
        if (link?.getAttribute("href") && (!ao.current.editavel || evento.metaKey || evento.ctrlKey)) { window.open(link.getAttribute("href")!, "_blank", "noopener,noreferrer"); return true; }
        return false;
      },
    },
    onUpdate: ({ editor: ed, transaction }) => {
      if (!transaction.docChanged || !ao.current.editavel) return;   // abrir a página (ou ligar/desligar a edição) não é mudança: não grava
      const documento = (ed.getJSON().content ?? []) as Documento;
      ao.current.aoMudar(documento);
      const atuais = cartoesDoDocumento(documento);
      // Cartão que sumiu do texto = subpágina para a lixeira (arrastar só muda de lugar, não some).
      // (um cartão recortado com Ctrl+X não vai para a lixeira: espera ser colado em outra página, que passa a ser a mãe dele)
      for (const id of anteriores.current) if (!atuais.includes(id) && !foiRecortada(id)) { tiradas.current.set(id, false); ao.current.aoRemoverSubpagina(id); }
      for (const id of atuais) {
        if (anteriores.current.includes(id)) continue;
        if (tiradas.current.delete(id)) { ao.current.aoRestaurarSubpagina?.(id); continue; }   // Ctrl+Z trouxe o cartão de volta
        const p = ao.current.paginas.find((x) => x.id === id && !x.deleted_at);
        if (p && p.parent_id !== ao.current.paginaId && id !== ao.current.paginaId) { esquecerRecortada(id); ao.current.aoAdotarSubpagina?.(id); }
      }
      anteriores.current = atuais;
      const ordem = JSON.stringify(atuais);
      if (ordem !== ordemAplicada.current) { ordemAplicada.current = ordem; ao.current.aoReordenarSubpaginas(atuais); }
    },
  }, []);

  useEffect(() => { editor.setEditable(editavel && !ilegivel); }, [editor, editavel, ilegivel]);
  useEffect(() => {
    aoControle?.({
      inserir: (nos, onde) => {
        if (editor.isDestroyed || !editor.isEditable || nos.length === 0) return;
        const { doc } = editor.state;
        // as linhas vazias do fim ficam depois do que entra, e não no meio; a que vem logo após um destaque é onde se escreve, e fica com ele
        let fim = doc.content.size;
        for (let i = doc.childCount - 1; i >= 0 && doc.child(i).type.name === "paragraph" && doc.child(i).content.size === 0 && !(i > 0 && doc.child(i - 1).type.name === "callout"); i--) fim -= doc.child(i).nodeSize;
        editor.commands.insertContentAt(onde === "inicio" ? 0 : onde === "fim" ? fim : { from: 0, to: doc.content.size }, nos);
      },
    });
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [editor]);
  useEffect(() => {
    aoPronto?.(() => {
      // A página começa por um cartão ou bloco: abre uma linha antes dele (senão o que se digita entraria NO LUGAR dele).
      if (!editor.state.doc.firstChild?.isTextblock) editor.commands.insertContentAt(0, { type: "paragraph" });
      editor.commands.focus("start");
      editor.view.focus();   // na hora: a primeira letra digitada depois do Enter não se perde
    });
   
  }, [editor]);

  useEffect(() => {
    for (const [id, naLixeira] of [...tiradas.current]) {
      const p = paginas.find((x) => x.id === id);
      if (!p) continue;
      if (p.deleted_at) { tiradas.current.set(id, true); continue; }
      if (!naLixeira || p.parent_id !== paginaId || editor.isDestroyed) continue;
      tiradas.current.delete(id);
      editor.commands.insertContentAt(editor.state.doc.content.size, [{ type: "subpagina", attrs: { pageId: id } }, { type: "paragraph" }]);
    }
  }, [paginas, paginaId, editor]);

  const papel = useRef<HTMLDivElement | null>(null);

  // Link do bloco (?b=id): ao abrir, rola até o bloco e o destaca por um instante.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("b");
    if (!id) return;
    const t = window.setTimeout(() => {
      if (!destacarBloco(editor, id)) return;
      const el = Array.from(editor.view.dom.querySelectorAll<HTMLElement>("[data-bid]")).find((e) => e.getAttribute("data-bid") === id);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [editor]);

  // Clicar no "papel" abaixo do último bloco coloca o cursor no fim da página.
  function clicouNoPapel(e: MouseEvent<HTMLDivElement>) {
    if (!editavel || ilegivel || e.target !== e.currentTarget) return;
    editor.chain().focus("end").run();
  }

  return (
    <Contexto.Provider value={{ paginas, abrir: aoAbrir, paginaId, criarSubpagina: aoCriarSubpagina, mudarIcone: editavel ? aoMudarIcone : undefined }}>
      {ilegivel && <p className="an-erro-texto" role="alert">Esta página está num formato que o editor não entende. Ela não foi alterada.</p>}
      <div ref={papel} className={`an-papel${compacto ? " is-compacto" : ""}${selecionando ? " is-selecionando" : ""}${cantos ? "" : " is-sem-cantos"}`} onClick={clicouNoPapel} data-testid="editor-de-notas">
        {cantos && editavel && !ilegivel && <button type="button" className="an-localizar-abrir an-selecionar-abrir" onClick={(e) => { e.stopPropagation(); setSelecionando((v) => !v); }} aria-pressed={selecionando} aria-label="Selecionar blocos" title="Selecionar blocos: arraste ou toque nos blocos" data-testid="abrir-selecionar"><Cursor size={16} aria-hidden /></button>}
        {cantos && <button type="button" className="an-localizar-abrir" onClick={(e) => { e.stopPropagation(); setLocalizando((v) => !v); }} aria-pressed={localizando} aria-label="Localizar e substituir" title="Localizar e substituir (Ctrl+F)" data-testid="abrir-localizar"><MagnifyingGlass size={16} aria-hidden /></button>}
        {localizando && <PainelLocalizar editor={editor} editavel={editavel && !ilegivel} aoFechar={() => { setLocalizando(false); if (editavel) editor.commands.focus(); }} />}
        {editavel && !ilegivel && <BarraDaTabela editor={editor} papel={papel} />}
        {editavel && !ilegivel && <DialogoDoBotao editor={editor} />}
        {editavel && !ilegivel && ehCelular() && <BarraDoTeclado editor={editor} criarSubpagina={() => ao.current.aoCriarSubpagina()} />}
        {editavel && !ilegivel && <Lasso editor={editor} papel={papel} modo={selecionando} />}
        {editavel && !ilegivel && <AlcaDoBloco editor={editor} papel={papel} paginaId={semPaginas ? "" : paginaId} criarSubpagina={semPaginas ? null : () => ao.current.aoCriarSubpagina()} />}
        {editavel && !ilegivel && (
          <BubbleMenu editor={editor} shouldShow={({ editor: ed, from, to }) => ed.isEditable && from !== to && !("node" in ed.state.selection) && !ed.isActive("codeBlock") && !ed.state.selection.empty && ed.isFocused}>
              <BarraDeTexto editor={editor} criarSubpagina={() => ao.current.aoCriarSubpagina()} />
          </BubbleMenu>
        )}
        {!editavel && conteudo.length === 0 && <p className="an-t-corpo an-t-mudo">Esta página está em branco.</p>}
        <EditorContent editor={editor} />
      </div>
    </Contexto.Provider>
  );
}
