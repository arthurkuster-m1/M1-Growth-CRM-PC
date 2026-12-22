"use client";

import { pedirTexto } from "@/components/anotacoes/ds";
/** Blocos novos: CALLOUT (caixa colorida com ícone), ÍNDICE (lista clicável dos títulos) e MENÇÃO @ de páginas (cartãozinho dentro do texto). */
import { Node, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type NodeViewProps } from "@tiptap/react";
import { FileText } from "@/lib/ui/icons";
import { useContext, useEffect, useState } from "react";
import { Contexto } from "./contexto";
import { atributosDeDom } from "./blocos";

/* ───── callout ───── */
const ICONES = ["💡", "⚠️", "❗", "✅", "📌", "📝", "🔥", "⭐", "❓", "💬", "🎯", "🚀", "💰", "📅", "🔒", "❤️", "🧠", "📚"];

function CalloutView({ node, updateAttributes }: NodeViewProps) {
  const [aberto, setAberto] = useState(false);
  const icone = String(node.attrs.icone ?? "");
  const interna = Boolean(node.attrs.interna);
  return (
    <NodeViewWrapper className={`an-callout${interna ? " is-interna" : ""}`} {...atributosDeDom(node.attrs)}>
      <span className="an-callout__lado" contentEditable={false}>
        <button type="button" className="an-callout__icone" aria-label="Trocar o ícone" aria-expanded={aberto} data-testid="icone-do-callout" onClick={() => setAberto((v) => !v)}>{icone || "＋"}</button>
        {aberto && (
          <div className="an-callout__escolha" role="menu" aria-label="Ícones">
            {ICONES.map((i) => <button key={i} type="button" role="menuitem" onClick={() => { updateAttributes({ icone: i }); setAberto(false); }}>{i}</button>)}
            <button type="button" role="menuitem" className="an-callout__outro" onClick={() => { setAberto(false); void pedirTexto("Escreva um emoji ou letra para o ícone", { titulo: "Ícone" }).then((t) => { const v = t?.trim(); if (v !== undefined) updateAttributes({ icone: v.slice(0, 4) }); }); }}>Outro…</button>
            <button type="button" role="menuitem" className="an-callout__outro" onClick={() => { updateAttributes({ icone: "" }); setAberto(false); }}>Sem ícone</button>
          </div>
        )}
      </span>
      {interna && <span className="an-callout__rotulo" contentEditable={false}>Anotação</span>}
      <NodeViewContent className="an-callout__texto" />
    </NodeViewWrapper>
  );
}

export const Callout = Node.create({
  name: "callout", group: "block", content: "block+", defining: true,
  addAttributes() { return { icone: { default: "💡", parseHTML: (el: HTMLElement) => el.getAttribute("data-icone") ?? "💡", renderHTML: (a: Record<string, unknown>) => ({ "data-icone": String(a.icone ?? "") }) },
      /** Recado da agência numa peça de conteúdo: o servidor tira antes de mostrar ao cliente (`semAnotacoes`). */
      interna: { default: false, parseHTML: (el: HTMLElement) => el.hasAttribute("data-interna"), renderHTML: (a: Record<string, unknown>) => (a.interna ? { "data-interna": "" } : {}) } }; },
  parseHTML() { return [{ tag: "div[data-callout]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-callout": "" }), 0]; },
  addNodeView() { return ReactNodeViewRenderer(CalloutView); },
  addKeyboardShortcuts() {
    return {
      // Enter numa linha vazia no fim do callout sai dele (como na citação)
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || $from.parent.type.name !== "paragraph" || $from.parent.content.size !== 0) return false;
        for (let d = $from.depth - 1; d > 0; d--) {
          if ($from.node(d).type.name !== "callout") continue;
          if ($from.index(d) !== $from.node(d).childCount - 1 || $from.node(d).childCount < 2) return false;
          return editor.commands.lift("callout");
        }
        return false;
      },
    };
  },
});

/* ───── índice ───── */
interface Titulo { nivel: number; texto: string; pos: number }
function titulosDe(doc: import("@tiptap/pm/model").Node): Titulo[] {
  const t: Titulo[] = [];
  doc.descendants((no, pos, pai) => {
    if (no.type.name === "heading") { t.push({ nivel: Number(no.attrs.level) || 1, texto: no.textContent, pos }); return false; }
    if (no.type.name === "detailsSummary" && pai?.attrs.nivel) { t.push({ nivel: Number(pai.attrs.nivel), texto: no.textContent, pos }); return false; }
    return no.type.name !== "paragraph" && no.type.name !== "codeBlock";
  });
  return t;
}

function IndiceView({ editor, node }: NodeViewProps) {
  const [titulos, setTitulos] = useState<Titulo[]>(() => titulosDe(editor.state.doc));
  useEffect(() => {
    let q = 0;
    const atualiza = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => setTitulos(titulosDe(editor.state.doc))); };
    editor.on("update", atualiza);
    return () => { cancelAnimationFrame(q); editor.off("update", atualiza); };
  }, [editor]);
  const menor = Math.min(...titulos.map((t) => t.nivel), 3);
  return (
    <NodeViewWrapper className="an-indice" contentEditable={false} data-testid="indice" {...atributosDeDom(node.attrs)}>
      <p className="an-indice__titulo">Índice</p>
      {titulos.length === 0 ? <p className="an-indice__vazio">Os títulos da página aparecem aqui.</p> : (
        <ul>
          {titulos.map((t, i) => (
            <li key={`${t.pos}-${i}`} style={{ paddingLeft: (t.nivel - menor) * 16 }}>
              <button type="button" onClick={() => { const el = editor.view.nodeDOM(t.pos); if (el instanceof HTMLElement) el.scrollIntoView({ block: "center", behavior: "smooth" }); }}>{t.texto || "Sem título"}</button>
            </li>
          ))}
        </ul>
      )}
    </NodeViewWrapper>
  );
}

export const Indice = Node.create({
  name: "indice", group: "block", atom: true, selectable: true, draggable: true,
  parseHTML() { return [{ tag: "div[data-indice]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-indice": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(IndiceView); },
});

/* ───── menção @ ───── */
function MencaoView({ node }: NodeViewProps) {
  const { paginas, abrir } = useContext(Contexto);
  const id = String(node.attrs.pageId ?? "");
  const pagina = paginas.find((p) => p.id === id && !p.deleted_at);
  return (
    <NodeViewWrapper as="span" className="an-mencao" contentEditable={false} data-testid="mencao">
      {pagina ? (
        <button type="button" className="an-mencao__link" onClick={() => abrir(id)}>
          {pagina.icon ? <span aria-hidden>{pagina.icon}</span> : <FileText size={14} aria-hidden />}
          <span className="an-mencao__nome">{pagina.title || "Sem título"}</span>
        </button>
      ) : <span className="an-mencao__link is-sumida">Página removida</span>}
    </NodeViewWrapper>
  );
}

export const Mencao = Node.create({
  name: "mencao", group: "inline", inline: true, atom: true, selectable: true,
  addAttributes() { return { pageId: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-page-id") ?? "", renderHTML: (a: Record<string, unknown>) => ({ "data-page-id": String(a.pageId ?? "") }) } }; },
  parseHTML() { return [{ tag: "span[data-mencao]" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes(HTMLAttributes, { "data-mencao": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(MencaoView, { as: "span" } as never); },
});
