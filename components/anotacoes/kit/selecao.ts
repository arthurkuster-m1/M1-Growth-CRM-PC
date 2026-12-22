/**
 * SELEÇÃO DE VÁRIOS BLOCOS (como no Notion): Esc seleciona o bloco inteiro onde está o cursor; Shift+↑/↓ estende; o retângulo (lasso) seleciona
 * os blocos que ele toca. Com blocos selecionados: Delete apaga, Tab/Shift+Tab recuam listas, Ctrl/⌘+Shift+0–8 transformam todos, Ctrl+/ abre o
 * menu em lote, copiar/recortar levam todos, colar entra logo depois, e arrastar a alça de um deles leva o grupo.
 * A seleção é do editor (um plugin com decorações): nunca mexe no DOM à mão, então o editor não a apaga.
 */
import { Extension } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { duplicarBloco } from "./operacoes";
import { TIPO_DO_NUMERO } from "./atalhos";
import { duplicarFaixa, excluirFaixa, limitesDaFaixa, recipienteDe, recuarFaixa, transformarFaixa, type Limites } from "./lote";
import type { ResolvedPos } from "@tiptap/pm/model";

/** Blocos irmãos selecionados: do índice `a` ao `h`, na página (`pai` ausente ou 0) ou dentro de um toggle (`pai` = onde começa o conteúdo dele). */
export interface Faixa { a: number; h: number; pai?: number }
export const chaveDaSelecao = new PluginKey<Faixa | null>("selecaoDeBlocos");

export const faixaDe = (state: EditorState): Faixa | null => chaveDaSelecao.getState(state) ?? null;
export const limitesDe = (state: EditorState): Limites | null => { const f = faixaDe(state); return f ? limitesDaFaixa(state.doc, f.a, f.h, f.pai ?? 0) : null; };

/**
 * O bloco "selecionável" onde está uma posição: o filho direto da página ou do CONTEÚDO de um toggle mais fundo que a contém (o toggle em si não conta:
 * quem está dentro dele seleciona o bloco de dentro). Em cima do título de um toggle, o bloco é o próprio toggle.
 */
export function blocoDaPosicao($pos: ResolvedPos): { pai: number; i: number } | null {
  for (let d = $pos.depth; d >= 1; d--) if ($pos.node(d).type.name === "detailsContent") return { pai: $pos.start(d), i: $pos.index(d) };
  return $pos.depth >= 1 ? { pai: 0, i: $pos.index(0) } : null;
}

export function definirFaixa(editor: Editor, f: Faixa | null) {
  if (!f && !faixaDe(editor.state)) return;
  editor.view.dispatch(editor.state.tr.setMeta(chaveDaSelecao, f).setMeta("addToHistory", false));
}

const digito = (e: KeyboardEvent): string | null => { const m = /^Digit(\d)$/.exec(e.code); return m ? m[1]! : null; };
const menuDaBarraAberto = () => document.querySelector(".an-menu-flutuante, [data-testid=menu-do-bloco]") !== null;

/** Quem sabe abrir o menu em lote de um editor (a tela registra aqui; o atalho Ctrl/⌘+/ chama). */
export const pedidosDeMenu = new WeakMap<Editor, () => void>();

export const KitSelecao = Extension.create<{ criarSubpagina: (() => Promise<string | null>) | null }>({
  name: "kitSelecao",
  priority: 1100,
  addOptions() { return { criarSubpagina: null }; },

  addKeyboardShortcuts() {
    return {
      // Esc: seleciona o bloco inteiro do cursor (o menu "/" e o menu do bloco tratam o próprio Esc antes)
      Escape: ({ editor }) => {
        if (menuDaBarraAberto() || faixaDe(editor.state)) return false;
        const b = blocoDaPosicao(editor.state.selection.$from);
        if (!b) return false;
        definirFaixa(editor, { a: b.i, h: b.i, pai: b.pai });
        return true;
      },
      // Ctrl/⌘+A: só o texto do bloco onde está o cursor (como no Notion). A página inteira fica no Ctrl/⌘+Shift+F.
      "Mod-a": ({ editor }) => {
        const { selection } = editor.state;
        if (!(selection instanceof TextSelection) || !selection.$from.parent.isTextblock) return false;
        const { $from } = selection;
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, $from.start(), $from.end())));
        return true;
      },
      "Mod-Shift-f": ({ editor }) => editor.commands.selectAll(),
      // Ctrl/⌘+D: duplica o(s) bloco(s) selecionado(s) (a seleção de blocos ou o bloco escolhido pela alça); fora disso, o atalho do navegador fica como está
      "Mod-d": ({ editor }) => duplicarSelecionados(editor),
      "Mod-/": ({ editor }) => {
        if (!editor.isEditable) return false;
        if (!faixaDe(editor.state)) {
          const b = blocoDaPosicao(editor.state.selection.$from);
          if (!b) return false;
          definirFaixa(editor, { a: b.i, h: b.i, pai: b.pai });
        }
        pedidosDeMenu.get(editor)?.();
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const criarSubpagina = () => this.options.criarSubpagina;
    return [new Plugin<Faixa | null>({
      key: chaveDaSelecao,
      state: {
        init: () => null,
        apply: (tr, atual) => { const m = tr.getMeta(chaveDaSelecao) as Faixa | null | undefined; return m !== undefined ? m : tr.docChanged ? null : atual; },
      },
      props: {
        decorations(state) {
          const l = limitesDe(state);
          if (!l) return null;
          const ds: Decoration[] = [];
          recipienteDe(state.doc, l.pai)?.forEach((no, rel, i) => { if (i >= l.i0 && i <= l.i1) ds.push(Decoration.node(l.pai + rel, l.pai + rel + no.nodeSize, { class: "an-selecionado" })); });
          return DecorationSet.create(state.doc, ds);
        },

        handleKeyDown(view, e) {
          const f = faixaDe(view.state);
          if (!f) return false;
          const l = limitesDe(view.state);
          if (!l) return false;
          const n = recipienteDe(view.state.doc, l.pai)?.childCount ?? 0;
          const mod = e.ctrlKey || e.metaKey;
          const mostrar = (i: number) => { let p = l.pai; recipienteDe(view.state.doc, l.pai)?.forEach((_no, off, j) => { if (j === i) p = l.pai + off; }); const el = view.nodeDOM(p); if (el instanceof HTMLElement) el.scrollIntoView({ block: "nearest" }); };

          if (e.key === "Escape") { definirFaixa(editor, null); return true; }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            const d = e.key === "ArrowDown" ? 1 : -1;
            const h = Math.max(0, Math.min(n - 1, f.h + d));
            definirFaixa(editor, e.shiftKey ? { a: f.a, h, pai: f.pai } : { a: h, h, pai: f.pai });
            mostrar(h);
            e.preventDefault();
            return true;
          }
          if (e.key === "Enter") {
            definirFaixa(editor, null);
            editor.chain().focus().setTextSelection(Math.max(l.de + 1, l.ate - 1)).run();
            return true;
          }
          if (e.key === "Backspace" || e.key === "Delete") { excluirFaixa(editor, l); return true; }
          if (e.key === "Tab") {
            recuarFaixa(editor, l, !e.shiftKey);
            definirFaixa(editor, null);
            return true;
          }
          const d = digito(e);
          if (d !== null && mod && (e.shiftKey || e.altKey)) {
            const tipo = TIPO_DO_NUMERO[d];
            if (tipo && tipo !== "pagina") { transformarFaixa(editor, l, tipo, criarSubpagina()); definirFaixa(editor, null); return true; }
            return true;
          }
          // letras soltas não podem escrever "por baixo" dos blocos selecionados
          if (e.key.length === 1 && !mod && !e.altKey) return true;
          return false;
        },

        handleDOMEvents: {
          mousedown(view, e) {
            if (faixaDe(view.state) && !e.shiftKey) definirFaixa(editor, null);
            return false;
          },
          copy(view, e) { return copiarFaixa(view, e, false, editor); },
          cut(view, e) { return copiarFaixa(view, e, true, editor); },
          paste(view) {
            const l = limitesDe(view.state);
            if (!l) return false;
            // colar com blocos selecionados: entra logo depois deles
            const tr = view.state.tr.setMeta(chaveDaSelecao, null);
            const fim = Math.min(l.ate, tr.doc.content.size);
            tr.setSelection(TextSelection.near(tr.doc.resolve(fim), -1));
            view.dispatch(tr);
            return false;
          },
        },
      },
    })];
  },
});

function copiarFaixa(view: EditorView, e: ClipboardEvent, cortar: boolean, editor: Editor): boolean {
  const l = limitesDe(view.state);
  if (!l || !e.clipboardData) return false;
  const { dom, text } = view.serializeForClipboard(view.state.doc.slice(l.de, l.ate));
  e.clipboardData.setData("text/html", dom.innerHTML);
  e.clipboardData.setData("text/plain", text);
  e.preventDefault();
  if (cortar) excluirFaixa(editor, l);
  return true;
}

/** Duplica os blocos selecionados (faixa) ou o bloco escolhido pela alça (seleção de nó). Devolve se tratou o atalho. */
export function duplicarSelecionados(editor: Editor): boolean {
  if (!editor.isEditable) return false;
  const l = limitesDe(editor.state);
  if (l) { const n = duplicarFaixa(editor, l); if (n) definirFaixa(editor, { a: n.i0, h: n.i1, pai: n.pai }); return true; }
  const { selection } = editor.state;
  if (selection instanceof NodeSelection) { duplicarBloco(editor, selection.from); return true; }
  return false;
}
