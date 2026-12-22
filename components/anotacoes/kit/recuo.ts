/**
 * TAB e SHIFT+TAB no editor: Tab põe a linha "dentro" da de cima (filha), Shift+Tab tira.
 *  · Lista (marcadores, números, tarefas): Tab recua o item para dentro do anterior, Shift+Tab sai (no primeiro nível, vira texto).
 *  · Toggle: Tab numa linha logo abaixo de um toggle a põe DENTRO dele (e o abre); Shift+Tab, numa linha de dentro, a tira para depois do toggle.
 *    Vale também para o título de um toggle (o toggle inteiro entra no de cima ou sai do que o contém).
 *  · Tabela: deixa a tabela cuidar (Tab vai para a próxima célula). Bloco de código: Tab escreve dois espaços.
 *  · Em qualquer outro lugar o Tab é "engolido": nunca joga o foco para fora do texto (o navegador faria isso).
 * A mesma função serve aos botões da barra do teclado do celular.
 */
import { Extension } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { limitesDe } from "./selecao";

/** A linha que anda: o texto sob o cursor, ou o toggle inteiro se o cursor está no título dele. Só vale se ela mora direto no texto da página ou dentro de um toggle. */
function unidade(state: EditorState) {
  const { $from } = state.selection;
  const noTitulo = $from.parent.type.name === "detailsSummary";
  const d = noTitulo ? $from.depth - 1 : $from.depth;
  if (d < 1) return null;
  const pai = $from.node(d - 1);
  if (pai.type.name !== "doc" && pai.type.name !== "detailsContent") return null;
  return { d, pai, no: $from.node(d), pos: $from.before(d), indice: $from.index(d - 1) };
}

/** O cursor continua no mesmo ponto da linha que se moveu (`inicio` = onde a linha começa agora). Seleção que passa dos limites da linha vai para o começo dela. */
function cursorNaLinha(tr: Transaction, state: EditorState, u: { pos: number; no: { nodeSize: number } }, inicio: number) {
  const { from, to } = state.selection;
  if (from >= u.pos && to <= u.pos + u.no.nodeSize) return TextSelection.create(tr.doc, inicio + (from - u.pos), inicio + (to - u.pos));
  return TextSelection.near(tr.doc.resolve(inicio + 1));
}

/** Tab numa linha logo abaixo de um toggle: ela entra no fim do conteúdo dele (e o toggle abre). */
export function entrarNoToggleDeCima(state: EditorState): Transaction | null {
  const u = unidade(state);
  if (!u || u.indice === 0) return null;
  const anterior = u.pai.child(u.indice - 1);
  if (anterior.type.name !== "details") return null;
  const posAnterior = u.pos - anterior.nodeSize;
  const conteudo = anterior.lastChild!;
  const iniConteudo = posAnterior + anterior.nodeSize - 1 - conteudo.nodeSize;
  const ultimo = conteudo.lastChild;
  const tr = state.tr;
  tr.delete(u.pos, u.pos + u.no.nodeSize);   // depois do toggle: as posições de dentro dele não mudam
  let ondeEntrou: number;
  if (conteudo.childCount === 1 && ultimo && ultimo.type.name === "paragraph" && ultimo.content.size === 0) {   // o toggle só tinha a linha vazia de sempre: a linha ocupa o lugar dela
    ondeEntrou = iniConteudo + 1;
    tr.replaceWith(ondeEntrou, ondeEntrou + ultimo.nodeSize, u.no);
  } else {
    ondeEntrou = iniConteudo + conteudo.nodeSize - 1;
    tr.insert(ondeEntrou, u.no);
  }
  tr.setNodeMarkup(posAnterior, undefined, { ...tr.doc.nodeAt(posAnterior)!.attrs, open: true });
  if (u.pai.type.name === "doc" && tr.doc.lastChild?.type.name !== "paragraph") tr.insert(tr.doc.content.size, state.schema.nodes.paragraph!.create());   // a página sempre termina numa linha de texto
  tr.setSelection(cursorNaLinha(tr, state, u, ondeEntrou));
  return tr.scrollIntoView();
}

/** Shift+Tab numa linha de dentro de um toggle: ela sai para logo depois dele. */
export function sairDoToggle(state: EditorState): Transaction | null {
  const u = unidade(state);
  if (!u || u.pai.type.name !== "detailsContent") return null;
  const { $from } = state.selection;
  const dToggle = u.d - 2;   // a linha está no nível u.d; o pai dela (detailsContent) em u.d - 1; o toggle, em u.d - 2
  if (dToggle < 0) return null;
  const toggle = $from.node(dToggle);
  if (toggle.type.name !== "details") return null;
  const fimDoToggle = $from.before(dToggle) + toggle.nodeSize;
  const tr = state.tr;
  tr.insert(fimDoToggle, u.no);
  if (u.pai.childCount === 1) tr.replaceWith(u.pos, u.pos + u.no.nodeSize, state.schema.nodes.paragraph!.create());   // o conteúdo do toggle nunca fica sem linha
  else tr.delete(u.pos, u.pos + u.no.nodeSize);
  const novo = tr.mapping.map(fimDoToggle, -1);
  tr.setSelection(cursorNaLinha(tr, state, u, novo));
  return tr.scrollIntoView();
}

/** O que o Tab (`fora` = false) ou o Shift+Tab (`fora` = true) faz onde está o cursor. Devolve `true` se tratou (ou engoliu) a tecla; `false` deixa para quem vem depois (tabela). */
export function recuarBloco(editor: Editor, fora: boolean): boolean {
  const { state } = editor;
  if (limitesDe(state)) return false;                     // com blocos selecionados quem cuida é a seleção (kit/selecao.ts)
  const { $from } = state.selection;
  const nomes = Array.from({ length: $from.depth + 1 }, (_, d) => $from.node(d).type.name);
  if (nomes.includes("tableCell") || nomes.includes("tableHeader")) return false;   // tabela: Tab vai para a próxima célula
  if ($from.parent.type.spec.code) { if (!fora) editor.commands.insertContent("  "); return true; }
  const lista = [...nomes].reverse().find((n) => n === "taskItem" || n === "listItem");
  const toggle = [...nomes].reverse().find((n) => n === "detailsContent" || n === "detailsSummary");
  if (lista && (!toggle || nomes.lastIndexOf(lista) > nomes.lastIndexOf(toggle))) {
    if (fora) editor.commands.liftListItem(lista); else editor.commands.sinkListItem(lista);
    return true;
  }
  const tr = fora ? sairDoToggle(state) : entrarNoToggleDeCima(state);
  if (tr) editor.view.dispatch(tr);
  return true;
}

/** Dá para recuar (ou voltar) aqui agora? Serve para apagar os botões da barra do teclado quando não há o que fazer (o primeiro item de uma lista, uma linha solta). */
export function podeRecuarBloco(editor: Editor, fora: boolean): boolean {
  const { state } = editor;
  if (limitesDe(state)) return false;
  const { $from } = state.selection;
  const nomes = Array.from({ length: $from.depth + 1 }, (_, d) => $from.node(d).type.name);
  if (nomes.includes("tableCell") || nomes.includes("tableHeader")) return false;
  if ($from.parent.type.spec.code) return !fora;
  const lista = [...nomes].reverse().find((n) => n === "taskItem" || n === "listItem");
  const toggle = [...nomes].reverse().find((n) => n === "detailsContent" || n === "detailsSummary");
  if (lista && (!toggle || nomes.lastIndexOf(lista) > nomes.lastIndexOf(toggle))) return fora ? editor.can().liftListItem(lista) : editor.can().sinkListItem(lista);
  return (fora ? sairDoToggle(state) : entrarNoToggleDeCima(state)) !== null;
}

export const KitRecuo = Extension.create({
  name: "kitRecuo",
  priority: 1000,   // antes dos atalhos padrão do Tiptap (que deixam o Tab escapar do texto quando o item não pode recuar)
  addKeyboardShortcuts() {
    return { Tab: ({ editor }) => recuarBloco(editor, false), "Shift-Tab": ({ editor }) => recuarBloco(editor, true) };
  },
});
