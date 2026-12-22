/**
 * Atributos que todo bloco de primeiro nível carrega (e o item de lista): um ID ESTÁVEL (base do link do bloco, da seleção em lote e do menu),
 * a COR da letra e a COR do fundo do bloco. O id nasce quando o documento muda (nunca ao só abrir: abrir não pode gerar gravação);
 * cópias (Enter que divide, colar, duplicar) ganham id novo, o primeiro bloco fica com o original.
 */
import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/react";
import type { Node as NoPM } from "@tiptap/pm/model";
import { TIPOS_VISUAIS, ehCorDeBloco, hexDaCor } from "@/lib/anotacoes/blocosVisuais";

export const TIPOS_COM_ID = ["paragraph", "heading", "bulletList", "orderedList", "taskList", "listItem", "taskItem", "blockquote", "codeBlock", "details", "table", "horizontalRule", "subpagina", "galeria", "callout", "indice", "colunas", "coluna", "imagem", "arquivo", "cartaoLink", "blocoCrm", ...TIPOS_VISUAIS] as const;
/** Os que podem ter cor (os de lista levam a cor no item, não na lista inteira). */
export const TIPOS_COM_COR = ["paragraph", "heading", "listItem", "taskItem", "blockquote", "codeBlock", "details", "table", "callout"] as const;

export const CORES = ["cinza", "marrom", "laranja", "amarelo", "verde", "azul", "roxo", "rosa", "vermelho"] as const;
export type NomeDaCor = (typeof CORES)[number];
export const NOMES_DAS_CORES: Record<NomeDaCor, string> = { cinza: "Cinza", marrom: "Marrom", laranja: "Laranja", amarelo: "Amarelo", verde: "Verde", azul: "Azul", roxo: "Roxo", rosa: "Rosa", vermelho: "Vermelho" };
export const ehCor = (v: unknown): v is NomeDaCor => typeof v === "string" && (CORES as readonly string[]).includes(v);

export const novoIdDeBloco = (): string => {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "").slice(0, 12);
  return Math.random().toString(36).slice(2, 14).padEnd(12, "0");
};

const ehComId = (no: NoPM) => (TIPOS_COM_ID as readonly string[]).includes(no.type.name);

/** Dá id a quem não tem e troca o id repetido (o segundo em diante). Devolve as trocas, ou nada se está tudo certo. */
export function idsFaltando(doc: NoPM): { pos: number; id: string }[] {
  const vistos = new Set<string>();
  const trocas: { pos: number; id: string }[] = [];
  doc.descendants((no, pos) => {
    if (!ehComId(no)) return no.type.name !== "paragraph" && no.type.name !== "heading" && no.type.name !== "codeBlock";
    const atual = typeof no.attrs.id === "string" ? no.attrs.id : "";
    if (!atual || vistos.has(atual)) trocas.push({ pos, id: novoIdDeBloco() }); else vistos.add(atual);
    return true;
  });
  return trocas;
}

/** Os blocos desenhados por nós (toggle, cartão, callout, código, índice) não levam sozinhos id, cor e nível para o DOM: as decorações levam. */
const COM_DESENHO_PROPRIO = new Set(["details", "subpagina", "galeria", "callout", "codeBlock", "indice"]);
/** Os atributos de DOM que um bloco desenhado por nós deve levar (usados direto nas telas deles). */
export function atributosDeDom(attrs: Record<string, unknown>): Record<string, string> {
  const a: Record<string, string> = {};
  if (typeof attrs.id === "string" && attrs.id) a["data-bid"] = attrs.id;
  if (ehCor(attrs.cor)) a["data-cor"] = attrs.cor;
  if (ehCor(attrs.fundo)) a["data-fundo"] = attrs.fundo;
  if (attrs.nivel) a["data-nivel"] = String(attrs.nivel);
  return a;
}
/** O ícone (emoji) de um tópico: curto e sem aspas nem barra (ele vira texto de CSS). Nulo se não vale. */
export const iconeDeTopico = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" && v.length <= 8 && !/["'\\<>]/.test(v) ? v.trim() : null);
/** O que um tópico (toggle) com ícone e cor de borda leva no DOM: o ícone e a cor viram variáveis de CSS (a seta do toggle é desenhada com elas). */
function estiloDoTopico(attrs: Record<string, unknown>): string {
  const partes: string[] = [];
  const cor = hexDaCor(typeof attrs.borda === "string" ? attrs.borda : null), icone = iconeDeTopico(attrs.icone);
  if (cor) partes.push(`--cor-do-topico:${cor}`);
  if (icone) partes.push(`--topico-icone:${JSON.stringify(icone)}`);
  return partes.join(";");
}
function decoracoesDosNodeViews(doc: NoPM): DecorationSet {
  const ds: Decoration[] = [];
  doc.descendants((no, pos) => {
    if (COM_DESENHO_PROPRIO.has(no.type.name)) {
      const a = atributosDeDom(no.attrs);
      if (no.type.name === "details") { const st = estiloDoTopico(no.attrs); if (st) a.style = st; }
      if (Object.keys(a).length) ds.push(Decoration.node(pos, pos + no.nodeSize, a));
    }
    return no.type.name !== "paragraph" && no.type.name !== "heading" && no.type.name !== "codeBlock";
  });
  return DecorationSet.create(doc, ds);
}

const chaveDosAtributos = new PluginKey<DecorationSet>("atributosDosNodeViews");
const chaveDoDestaque = new PluginKey<string | null>("destaqueDeBloco");

/** Destaca um bloco por um instante (o link do bloco). É uma decoração do editor: classe posta direto no DOM o editor apagaria. */
export function destacarBloco(editor: Editor, id: string, ms = 2600): boolean {
  let achou = false;
  editor.state.doc.descendants((no) => { if (no.attrs.id === id) achou = true; return !achou; });
  if (!achou) return false;
  editor.view.dispatch(editor.state.tr.setMeta(chaveDoDestaque, id).setMeta("addToHistory", false));
  window.setTimeout(() => { if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(chaveDoDestaque, null).setMeta("addToHistory", false)); }, ms);
  return true;
}

export const KitDeBlocos = Extension.create({
  name: "kitDeBlocos",
  addGlobalAttributes() {
    return [
      {
        types: [...TIPOS_COM_ID],
        attributes: {
          id: { default: null, keepOnSplit: false, parseHTML: (el) => el.getAttribute("data-bid"), renderHTML: (a) => (a.id ? { "data-bid": a.id } : {}) },
        },
      },
      {
        types: ["details"],
        attributes: {
          nivel: { default: null, parseHTML: (el) => { const n = Number(el.getAttribute("data-nivel")); return n >= 1 && n <= 3 ? n : null; }, renderHTML: (a) => (a.nivel ? { "data-nivel": a.nivel } : {}) },
          /** o ícone (emoji) e a cor da borda do tópico (nome da paleta ou hex) */
          icone: { default: null, parseHTML: (el) => iconeDeTopico(el.getAttribute("data-icone")), renderHTML: (a) => (iconeDeTopico(a.icone) ? { "data-icone": iconeDeTopico(a.icone)! } : {}) },
          borda: { default: null, parseHTML: (el) => { const v = el.getAttribute("data-borda"); return ehCorDeBloco(v) ? v : null; }, renderHTML: (a) => (ehCorDeBloco(a.borda) ? { "data-borda": a.borda } : {}) },
        },
      },
      {
        types: [...TIPOS_COM_COR],
        attributes: {
          cor: { default: null, parseHTML: (el) => { const v = el.getAttribute("data-cor"); return ehCor(v) ? v : null; }, renderHTML: (a) => (ehCor(a.cor) ? { "data-cor": a.cor } : {}) },
          fundo: { default: null, parseHTML: (el) => { const v = el.getAttribute("data-fundo"); return ehCor(v) ? v : null; }, renderHTML: (a) => (ehCor(a.fundo) ? { "data-fundo": a.fundo } : {}) },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [new Plugin({
      key: chaveDosAtributos,
      state: {
        init: (_c, { doc }) => decoracoesDosNodeViews(doc),
        apply: (tr, atual, _antes, depois) => (tr.docChanged ? decoracoesDosNodeViews(depois.doc) : atual),
      },
      props: { decorations: (state) => chaveDosAtributos.getState(state) },
    }), new Plugin({
      key: chaveDoDestaque,
      state: { init: (): string | null => null, apply: (tr, atual: string | null) => (tr.getMeta(chaveDoDestaque) !== undefined ? (tr.getMeta(chaveDoDestaque) as string | null) : atual) },
      props: {
        decorations(state) {
          const id = chaveDoDestaque.getState(state);
          if (!id) return null;
          const ds: Decoration[] = [];
          state.doc.descendants((no, pos) => { if (no.attrs.id === id) { ds.push(Decoration.node(pos, pos + no.nodeSize, { class: "an-destaque" })); return false; } return true; });
          return DecorationSet.create(state.doc, ds);
        },
      },
    }), new Plugin({
      // Abrir e fechar um toggle: o Tiptap grava só `{ open }` e APAGA o resto (id, nível do título, cor, fundo), o que mudava o id do tópico a cada clique.
      // Aqui o clique na setinha é tratado antes (captura) e grava o toggle com todos os atributos de antes.
      key: new PluginKey("toggleSemPerderAtributos"),
      view: (view) => {
        const aoClicar = (e: MouseEvent) => {
          if (!view.editable) return;
          const botao = (e.target as HTMLElement | null)?.closest?.("button");
          const dom = botao?.parentElement;
          if (!botao || !dom || dom.getAttribute("data-type") !== "details" || !view.dom.contains(dom)) return;
          let achado: { pos: number; no: NoPM } | null = null;
          view.state.doc.descendants((no, pos) => { if (achado) return false; if (no.type.name === "details" && view.nodeDOM(pos) === dom) { achado = { pos, no }; return false; } return no.type.name !== "paragraph"; });
          if (!achado) return;
          const { pos, no } = achado as { pos: number; no: NoPM };
          e.preventDefault(); e.stopPropagation();
          view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, { ...no.attrs, open: !no.attrs.open }));
          view.focus();
        };
        view.dom.addEventListener("click", aoClicar, true);
        return { destroy: () => view.dom.removeEventListener("click", aoClicar, true) };
      },
    }), new Plugin({
      key: new PluginKey("idsDeBloco"),
      appendTransaction: (transacoes, _antes, depois) => {
        if (!transacoes.some((t) => t.docChanged)) return null;
        const trocas = idsFaltando(depois.doc);
        if (trocas.length === 0) return null;
        const tr = depois.tr;
        for (const { pos, id } of trocas) tr.setNodeMarkup(pos, undefined, { ...depois.doc.nodeAt(pos)!.attrs, id });
        return tr.setMeta("addToHistory", false);
      },
    })];
  },
});
