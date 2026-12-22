/**
 * A TELA ACOMPANHA QUEM ESCREVE: ao digitar (principalmente no celular), a linha do cursor não pode ficar escondida atrás do teclado nem da barra de edição.
 * Quando o cursor chega perto do fundo da área visível, rola a tela o bastante para ele ficar um pouco acima, e o texto já escrito segue visível em cima.
 */
import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** Quanto rolar (para baixo, positivo; para cima, negativo; 0 se o cursor já está confortável). Conta pura. */
export function rolagemNecessaria(cursor: { topo: number; fundo: number }, visivel: { topo: number; fundo: number }, folga: number): number {
  if (cursor.fundo > visivel.fundo - folga) return Math.ceil(cursor.fundo - (visivel.fundo - folga));
  if (cursor.topo < visivel.topo + folga / 2) return Math.floor(cursor.topo - (visivel.topo + folga / 2));
  return 0;
}

function rolavel(el: HTMLElement | null): HTMLElement | null {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const o = getComputedStyle(e).overflowY;
    if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight) return e;
  }
  return null;
}

const chave = new PluginKey<boolean>("acompanharDigitacao");
function acompanhar(view: EditorView) {
  if (!view.hasFocus() || !view.editable) return;
  if (chave.getState(view.state)) return;   // desfazer/refazer: a tela fica onde está, só a informação volta
  const sel = view.state.selection;
  let c: { top: number; bottom: number };
  try { c = view.coordsAtPos(sel.head); } catch { return; }
  const vv = window.visualViewport;
  const topoVisivel = vv?.offsetTop ?? 0, fundoVisivel = vv ? vv.offsetTop + vv.height : window.innerHeight;
  const barra = document.querySelector<HTMLElement>(".an-teclado");
  const alturaDaBarra = barra ? barra.offsetHeight : 0;
  // fundo útil: acima do teclado e da barra de edição (se a barra já está embaixo do teclado, o fundo dela é o do teclado)
  const fundo = fundoVisivel - alturaDaBarra;
  const folga = Math.max(56, Math.round((c.bottom - c.top) * 2.5));   // ~2 linhas de respiro
  const area = rolavel(view.dom as HTMLElement);
  const topoDaArea = area ? Math.max(topoVisivel, area.getBoundingClientRect().top) : topoVisivel;
  const dy = rolagemNecessaria({ topo: c.top, fundo: c.bottom }, { topo: topoDaArea, fundo }, folga);
  if (!dy) return;
  if (area) area.scrollBy({ top: dy }); else window.scrollBy({ top: dy });
}

export const AcompanharDigitacao = Extension.create({
  name: "acompanharDigitacao",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: chave,
      // o último passo foi um desfazer/refazer (Ctrl+Z, Ctrl+Y ou os botões)? Então nem a rolagem do editor nem a nossa mexem na tela
      state: { init: () => false, apply: (tr, anterior) => (tr.docChanged || tr.selectionSet ? !!tr.getMeta("history$") : anterior) },
      props: { handleScrollToSelection: (view) => !!chave.getState(view.state) },
      view(view) {
        let quadro = 0;
        const agenda = () => { if (quadro) cancelAnimationFrame(quadro); quadro = requestAnimationFrame(() => { quadro = 0; acompanhar(view); }); };
        const vv = window.visualViewport;
        vv?.addEventListener("resize", agenda);   // o teclado abriu: o cursor pode ter ficado por baixo dele
        return {
          update(v, antes) { if (v.state.selection !== antes.selection || v.state.doc !== antes.doc) agenda(); },
          destroy() { if (quadro) cancelAnimationFrame(quadro); vv?.removeEventListener("resize", agenda); },
        };
      },
    })];
  },
});
