"use client";

/**
 * O BLOCO DE CÓDIGO completo: escolher a linguagem, realce de sintaxe (cada linguagem é baixada só quando aparece uma página que a usa),
 * botão Copiar e opção de quebrar linha. O realce é do editor (decorações): o texto guardado é só o código.
 */
import CodeBlock from "@tiptap/extension-code-block";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as NoPM } from "@tiptap/pm/model";
import type { createLowlight } from "lowlight";
import type { LanguageFn } from "highlight.js";
import { useState } from "react";
import { Select, useToast } from "@/components/anotacoes/ds";
import { atributosDeDom } from "./blocos";

type Carregador = () => Promise<{ default: LanguageFn }>;
export const LINGUAGENS: Record<string, { nome: string; carregar: Carregador }> = {
  javascript: { nome: "JavaScript", carregar: () => import("highlight.js/lib/languages/javascript") },
  typescript: { nome: "TypeScript", carregar: () => import("highlight.js/lib/languages/typescript") },
  python: { nome: "Python", carregar: () => import("highlight.js/lib/languages/python") },
  sql: { nome: "SQL", carregar: () => import("highlight.js/lib/languages/sql") },
  json: { nome: "JSON", carregar: () => import("highlight.js/lib/languages/json") },
  css: { nome: "CSS", carregar: () => import("highlight.js/lib/languages/css") },
  xml: { nome: "HTML / XML", carregar: () => import("highlight.js/lib/languages/xml") },
  bash: { nome: "Shell", carregar: () => import("highlight.js/lib/languages/bash") },
  java: { nome: "Java", carregar: () => import("highlight.js/lib/languages/java") },
  csharp: { nome: "C#", carregar: () => import("highlight.js/lib/languages/csharp") },
  go: { nome: "Go", carregar: () => import("highlight.js/lib/languages/go") },
  php: { nome: "PHP", carregar: () => import("highlight.js/lib/languages/php") },
  yaml: { nome: "YAML", carregar: () => import("highlight.js/lib/languages/yaml") },
  markdown: { nome: "Markdown", carregar: () => import("highlight.js/lib/languages/markdown") },
};
const APELIDOS: Record<string, string> = { js: "javascript", ts: "typescript", py: "python", html: "xml", sh: "bash", shell: "bash", cs: "csharp", yml: "yaml", md: "markdown", jsx: "javascript", tsx: "typescript" };
export const linguagemDe = (nome: unknown): string | null => { const n = String(nome ?? "").toLowerCase(); const c = APELIDOS[n] ?? n; return c in LINGUAGENS ? c : null; };

type Realcador = ReturnType<typeof createLowlight>;
/** O realçador (lowlight + núcleo do highlight.js) só é baixado quando a página tem um bloco de código com linguagem. */
let lowlight: Realcador | null = null;
let baixandoRealcador: Promise<Realcador> | null = null;
const obterRealcador = () => (baixandoRealcador ??= import("lowlight").then((m) => (lowlight = m.createLowlight())));
const pedidas = new Set<string>();
const chave = new PluginKey("realceDeCodigo");

interface Trecho { de: number; ate: number; classe: string }
const cache = new WeakMap<NoPM, Trecho[]>();

/** Percorre a árvore devolvida pelo realce e junta os trechos com classe (posições relativas ao começo do código). */
function trechosDe(codigo: string, lang: string): Trecho[] {
  const saida: Trecho[] = [];
  let at = 0;
  const visita = (nos: unknown[], classes: string[]) => {
    for (const n of nos as { type: string; value?: string; properties?: { className?: string[] }; children?: unknown[] }[]) {
      if (n.type === "text") { const t = n.value ?? ""; if (classes.length && t) saida.push({ de: at, ate: at + t.length, classe: classes.join(" ") }); at += t.length; }
      else if (n.type === "element") visita(n.children ?? [], [...classes, ...(n.properties?.className ?? [])]);
    }
  };
  try { visita(lowlight!.highlight(lang, codigo).children as unknown[], []); } catch { return []; }
  return saida;
}

function decoracoes(doc: NoPM): DecorationSet {
  const ds: Decoration[] = [];
  doc.descendants((no, pos) => {
    if (no.type.name !== "codeBlock") return no.type.name !== "paragraph" && no.type.name !== "heading";
    const lang = linguagemDe(no.attrs.language);
    if (!lang || !lowlight?.registered(lang)) return false;
    let t = cache.get(no);
    if (!t) { t = trechosDe(no.textContent, lang); cache.set(no, t); }
    for (const x of t) ds.push(Decoration.inline(pos + 1 + x.de, pos + 1 + x.ate, { class: x.classe }));
    return false;
  });
  return DecorationSet.create(doc, ds);
}

const realce = new Plugin<DecorationSet>({
  key: chave,
  state: {
    init: (_c, { doc }) => decoracoes(doc),
    apply: (tr, atual, _antes, depois) => (tr.docChanged || tr.getMeta(chave) ? decoracoes(depois.doc) : atual),
  },
  props: { decorations: (state) => chave.getState(state) },
  view: (view) => {
    const baixar = () => {
      view.state.doc.descendants((no) => {
        if (no.type.name !== "codeBlock") return no.type.name !== "paragraph" && no.type.name !== "heading";
        const lang = linguagemDe(no.attrs.language);
        if (!lang || lowlight?.registered(lang) || pedidas.has(lang)) return false;
        pedidas.add(lang);
        void Promise.all([obterRealcador(), LINGUAGENS[lang]!.carregar()]).then(([realcador, m]) => { realcador.register(lang, m.default); if (view.dom.isConnected) view.dispatch(view.state.tr.setMeta(chave, true)); }).catch(() => pedidas.delete(lang));
        return false;
      });
    };
    baixar();
    return { update: baixar };
  },
});

function BlocoDeCodigo({ node, updateAttributes }: NodeViewProps) {
  const toast = useToast();
  const [copiado, setCopiado] = useState(false);
  const lang = linguagemDe(node.attrs.language) ?? "";
  const quebra = node.attrs.quebra === true;
  async function copiar() {
    try { await navigator.clipboard.writeText(node.textContent); setCopiado(true); window.setTimeout(() => setCopiado(false), 1600); } catch { toast("Não consegui copiar o código."); }
  }
  return (
    <NodeViewWrapper className="an-codigo" {...atributosDeDom(node.attrs)}>
      <div className="an-codigo__topo" contentEditable={false}>
        <Select className="an-codigo__lingua" aria-label="Linguagem do código" placeholder="Texto simples" value={lang} onChange={(e) => updateAttributes({ language: e.target.value || null })}>
          <option value="">Texto simples</option>
          {Object.entries(LINGUAGENS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        </Select>
        <span className="an-codigo__acoes">
          <button type="button" className={quebra ? "is-ativo" : ""} aria-pressed={quebra} onClick={() => updateAttributes({ quebra: !quebra })}>Quebrar linha</button>
          <button type="button" onClick={() => void copiar()} data-testid="copiar-codigo">{copiado ? "Copiado" : "Copiar"}</button>
        </span>
      </div>
      <pre className={quebra ? "is-quebra" : ""}><NodeViewContent as={"code" as "div"} /></pre>
    </NodeViewWrapper>
  );
}

export const CodigoCompleto = CodeBlock.extend({
  addAttributes() {
    return { ...this.parent?.(), quebra: { default: false, parseHTML: (el: HTMLElement) => el.getAttribute("data-quebra") === "true", renderHTML: (a: Record<string, unknown>) => (a.quebra ? { "data-quebra": "true" } : {}) } };
  },
  addNodeView() { return ReactNodeViewRenderer(BlocoDeCodigo); },
  addProseMirrorPlugins() { return [...(this.parent?.() ?? []), realce]; },
});
