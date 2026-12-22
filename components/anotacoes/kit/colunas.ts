/**
 * COLUNAS (2 a 5): arrastar um bloco pela alça até a BORDA ESQUERDA ou DIREITA de outro cria colunas lado a lado (ou acrescenta uma coluna);
 * soltar entre blocos continua só mudando o bloco de lugar, inclusive para dentro e para fora de colunas. No celular as colunas se empilham.
 * Coluna que fica vazia some; sobrando uma só, ela se desfaz e os blocos voltam para a página.
 */
import { Node, mergeAttributes } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import type { Node as NoPM } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";

export const MAXIMO_DE_COLUNAS = 5;

export const Colunas = Node.create({
  name: "colunas", group: "block", content: "coluna{2,5}", defining: true, isolating: true,
  parseHTML() { return [{ tag: "div[data-colunas]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-colunas": "" }), 0]; },
});
export const Coluna = Node.create({
  name: "coluna", content: "block+", defining: true, isolating: true,
  parseHTML() { return [{ tag: "div[data-coluna]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-coluna": "" }), 0]; },
});

/** Um documento de N colunas vazias (o menu "/"). */
export const colunasVazias = (n: number) => ({ type: "colunas", content: Array.from({ length: n }, () => ({ type: "coluna", content: [{ type: "paragraph" }] })) });

const ehItem = (no: NoPM) => no.type.name === "listItem" || no.type.name === "taskItem";
const colunaVazia = (c: NoPM) => c.childCount === 1 && c.firstChild!.type.name === "paragraph" && c.firstChild!.content.size === 0;

/** Tira colunas vazias e desfaz grupos com menos de 2 colunas (de trás para frente, para as posições valerem). */
export function limparColunas(tr: Transaction): Transaction {
  const grupos: { pos: number; no: NoPM }[] = [];
  tr.doc.descendants((no, pos) => { if (no.type.name === "colunas") { grupos.push({ pos, no }); return false; } return no.type.name !== "paragraph" && no.type.name !== "heading" && no.type.name !== "codeBlock"; });
  for (const { pos, no } of grupos.reverse()) {
    const vivas = no.children.filter((c) => !colunaVazia(c));
    if (vivas.length === no.childCount && no.childCount >= 2) continue;
    const fim = pos + no.nodeSize;
    if (vivas.length === 0) tr.replaceWith(pos, fim, tr.doc.type.schema.nodes.paragraph!.create());
    else if (vivas.length === 1) tr.replaceWith(pos, fim, vivas[0]!.content);
    else tr.replaceWith(pos, fim, tr.doc.type.schema.nodes.colunas!.create(no.attrs, vivas));
  }
  return tr;
}

/** O bloco que se move: o próprio nó, ou (item de lista) o item embrulhado na lista dele; e o trecho a apagar na origem. */
function origemDoArrasto(doc: NoPM, de: number): { bloco: NoPM; de: number; ate: number } | null {
  const no = doc.nodeAt(de);
  if (!no) return null;
  if (!ehItem(no)) return { bloco: no, de, ate: de + no.nodeSize };
  const $d = doc.resolve(de);
  const lista = $d.parent;
  const bloco = lista.type.create(lista.attrs, no);
  return lista.childCount === 1 ? { bloco, de: $d.before(), ate: $d.after() } : { bloco, de, ate: de + no.nodeSize };
}

/** Solta o bloco de origem `de` na borda `lado` do bloco `alvo`: cria colunas, ou acrescenta uma coluna ao grupo. Devolve se fez. */
export function soltarNaLateral(editor: Editor, de: number, alvo: number, lado: "esq" | "dir"): boolean {
  const { state } = editor;
  const origem = origemDoArrasto(state.doc, de);
  const alvoNo = state.doc.nodeAt(alvo);
  if (!origem || !alvoNo || !editor.isEditable) return false;
  if (origem.bloco.type.name === "colunas" || (alvo >= origem.de && alvo < origem.ate)) return false;
  const { schema } = state;
  const coluna = (no: NoPM) => schema.nodes.coluna!.create(null, no);
  const tr = state.tr;
  const $a = state.doc.resolve(alvo);
  if (alvoNo.type.name === "colunas") {
    if (alvoNo.childCount >= MAXIMO_DE_COLUNAS) return false;
    tr.insert(lado === "esq" ? alvo + 1 : alvo + alvoNo.nodeSize - 1, coluna(origem.bloco));
  } else if ($a.parent.type.name === "coluna") {
    const grupo = $a.node($a.depth - 1);
    if (grupo.childCount >= MAXIMO_DE_COLUNAS) return false;
    const colunaPos = $a.before($a.depth);
    tr.insert(lado === "esq" ? colunaPos : colunaPos + $a.parent.nodeSize, coluna(origem.bloco));
  } else {
    const par = lado === "esq" ? [coluna(origem.bloco), coluna(alvoNo)] : [coluna(alvoNo), coluna(origem.bloco)];
    tr.replaceWith(alvo, alvo + alvoNo.nodeSize, schema.nodes.colunas!.create(null, par));
  }
  tr.delete(tr.mapping.map(origem.de, 1), tr.mapping.map(origem.ate, -1));
  limparColunas(tr);
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}
