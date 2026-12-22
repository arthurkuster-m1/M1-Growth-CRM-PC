/** O que o menu do bloco faz com um bloco (identificado pela posição dele no documento). Separado da tela para ser provado sem navegador. */
import type { Editor } from "@tiptap/react";
import type { Node as NoPM } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { novoIdDeBloco, TIPOS_COM_COR, type NomeDaCor } from "./blocos";
import { transformarBloco } from "./teclado";
import { limparColunas } from "./colunas";
import type { TipoDeBloco } from "./atalhos";

export const ehItemDeLista = (no: NoPM) => no.type.name === "listItem" || no.type.name === "taskItem";
const TIPOS_QUE_TRANSFORMAM = ["paragraph", "heading", "listItem", "taskItem", "blockquote", "codeBlock", "details"];
export const podeTransformar = (no: NoPM) => TIPOS_QUE_TRANSFORMAM.includes(no.type.name);
export const podeTerCor = (no: NoPM) => (TIPOS_COM_COR as readonly string[]).includes(no.type.name);
export const podeDuplicar = (no: NoPM) => no.type.name !== "subpagina" && no.type.name !== "galeria";

/** O bloco que contém uma posição resolvida: o item de lista mais fundo, o filho da coluna, ou o bloco de primeiro nível. */
export function blocoDoPonto(aqui: import("@tiptap/pm/model").ResolvedPos): number | null {
  for (let d = aqui.depth; d >= 1; d--) if (ehItemDeLista(aqui.node(d))) return aqui.before(d);
  for (let d = aqui.depth; d >= 2; d--) if (aqui.node(d - 1).type.name === "coluna") return aqui.before(d);
  return aqui.depth >= 1 ? aqui.before(1) : null;
}
/** O bloco onde está o cursor (no celular a alça segue o cursor, não o mouse). */
export function blocoDaSelecao(editor: Editor): number | null {
  const { selection } = editor.state;
  if ("node" in selection && (selection as unknown as { node: NoPM }).node) return selection.from;
  return blocoDoPonto(selection.$from);
}

/** O bloco sob o mouse: o item de lista mais fundo, ou o bloco de primeiro nível. Devolve a posição antes dele. */
export function blocoNaCoordenada(editor: Editor, x: number, y: number): number | null {
  const { view } = editor;
  const r = view.posAtCoords({ left: x, top: y });
  if (!r) return null;
  // Bloco que é uma peça só (divisor, cartão de subpágina): o próprio.
  const dentro = r.inside >= 0 ? view.state.doc.nodeAt(r.inside) : null;
  if (dentro && dentro.isAtom && !dentro.isInline) return r.inside;
  const aqui = view.state.doc.resolve(r.pos);
  for (let d = aqui.depth; d >= 1; d--) if (ehItemDeLista(aqui.node(d))) return aqui.before(d);
  // dentro de uma coluna, o bloco é o filho direto da coluna
  for (let d = aqui.depth; d >= 2; d--) if (aqui.node(d - 1).type.name === "coluna") return aqui.before(d);
  return aqui.depth >= 1 ? aqui.before(1) : r.inside >= 0 ? r.inside : null;
}

/** Apaga o bloco. Se era o único item da lista, a lista inteira sai; se o documento ficaria vazio, sobra um texto em branco. */
export function excluirBloco(editor: Editor, pos: number): boolean {
  const { state } = editor;
  const no = state.doc.nodeAt(pos);
  if (!no || !editor.isEditable) return false;
  let de = pos, ate = pos + no.nodeSize;
  const $pos = state.doc.resolve(pos);
  if (ehItemDeLista(no) && $pos.parent.childCount === 1) { de = $pos.before(); ate = $pos.after(); }
  const sozinhoNaColuna = $pos.parent.type.name === "coluna" && $pos.parent.childCount === 1;
  const tr = sozinhoNaColuna ? state.tr.replaceWith(de, ate, state.schema.nodes.paragraph!.create()) : state.tr.delete(de, ate);
  if (sozinhoNaColuna) limparColunas(tr);
  if (tr.doc.childCount === 0) tr.insert(0, state.schema.nodes.paragraph!.create());
  const alvo = Math.min(de, tr.doc.content.size);
  tr.setSelection(TextSelection.near(tr.doc.resolve(alvo), -1));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

/** Tira as subpáginas (cartões) de uma cópia: duplicar um cartão deixaria duas "portas" para a mesma página. */
function semCartoes(json: Record<string, unknown>): Record<string, unknown> | null {
  if (json.type === "subpagina") return null;
  const filhos = Array.isArray(json.content) ? (json.content as Record<string, unknown>[]).map(semCartoes).filter((f): f is Record<string, unknown> => f !== null) : undefined;
  return filhos ? { ...json, content: filhos } : json;
}

/** Cria uma cópia logo abaixo (com id novo) e põe o cursor nela. */
export function duplicarBloco(editor: Editor, pos: number): boolean {
  const { state } = editor;
  const no = state.doc.nodeAt(pos);
  if (!no || !editor.isEditable || !podeDuplicar(no)) return false;
  const json = semCartoes(no.toJSON() as Record<string, unknown>);
  if (!json) return false;
  let copia: NoPM;
  try { copia = state.schema.nodeFromJSON({ ...json, attrs: { ...(json.attrs as object), id: novoIdDeBloco() } }); copia.check(); } catch { return false; }
  const depois = pos + no.nodeSize;
  const tr = state.tr.insert(depois, copia);
  tr.setSelection(TextSelection.near(tr.doc.resolve(depois + 1)));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

/** Garante que o bloco tem id (blocos antigos não têm até a página mudar) e devolve esse id. */
export function idDoBloco(editor: Editor, pos: number): string | null {
  const no = editor.state.doc.nodeAt(pos);
  if (!no) return null;
  const atual = typeof no.attrs.id === "string" ? no.attrs.id : "";
  if (atual) return atual;
  if (!editor.isEditable) return null;
  const id = novoIdDeBloco();
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...no.attrs, id }).setMeta("addToHistory", false));
  return id;
}

export const linkDoBloco = (paginaId: string, blocoId: string, base = typeof window === "undefined" ? "" : window.location.origin) => `${base}/app/anotacoes?p=${encodeURIComponent(paginaId)}&b=${encodeURIComponent(blocoId)}`;

/** Muda a cor da letra e/ou do fundo (nulo tira a cor). */
export function pintarBloco(editor: Editor, pos: number, mudanca: { cor?: NomeDaCor | null; fundo?: NomeDaCor | null }): boolean {
  const no = editor.state.doc.nodeAt(pos);
  if (!no || !editor.isEditable || !podeTerCor(no)) return false;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...no.attrs, ...mudanca }));
  return true;
}

/** Transforma o bloco no tipo pedido (o cursor vai para dentro dele e vale a mesma regra dos atalhos Ctrl/⌘+Shift+número). */
export function transformarBlocoEm(editor: Editor, pos: number, tipo: TipoDeBloco, criarSubpagina: (() => Promise<string | null>) | null): boolean {
  const no = editor.state.doc.nodeAt(pos);
  if (!no || !podeTransformar(no)) return false;
  const tr = editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(pos + 1)));
  editor.view.dispatch(tr);
  return transformarBloco(editor, tipo, criarSubpagina);
}

/** Insere um bloco vazio logo abaixo do bloco e põe o cursor nele (o botão +). Item de lista ganha outro item. Devolve a posição do cursor. */
export function inserirAbaixo(editor: Editor, pos: number): number | null {
  const { state } = editor;
  const no = state.doc.nodeAt(pos);
  if (!no || !editor.isEditable) return null;
  const vazio = no.type.name === "paragraph" && no.content.size === 0;
  if (vazio) { editor.chain().focus().setTextSelection(pos + 1).run(); return pos + 1; }
  const depois = pos + no.nodeSize;
  const { schema } = state;
  const novo = ehItemDeLista(no) ? no.type.createAndFill() : schema.nodes.paragraph!.create();
  if (!novo) return null;
  const tr = state.tr.insert(depois, novo);
  tr.setSelection(TextSelection.near(tr.doc.resolve(depois + 1)));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return editor.state.selection.from;
}

/** Troca o bloco de lugar com o vizinho de cima (-1) ou de baixo (1), no mesmo nível (também dentro de lista e de coluna). */
export function moverBlocoPara(editor: Editor, pos: number, direcao: -1 | 1): boolean {
  const { state } = editor;
  const no = state.doc.nodeAt(pos);
  if (!no || !editor.isEditable) return false;
  const $p = state.doc.resolve(pos);
  const i = $p.index();
  const vizinho = direcao < 0 ? ($p.parent.maybeChild(i - 1)) : $p.parent.maybeChild(i + 1);
  if (!vizinho) return false;
  const tr = state.tr.delete(pos, pos + no.nodeSize);
  const destino = direcao < 0 ? pos - vizinho.nodeSize : pos + vizinho.nodeSize;
  tr.insert(destino, no);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(destino + 1, tr.doc.content.size))));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}
/** Dá para mover para cima/baixo? (o botão some quando não dá) */
export function podeMover(editor: Editor, pos: number, direcao: -1 | 1): boolean {
  const { doc } = editor.state;
  if (!doc.nodeAt(pos)) return false;
  const $p = doc.resolve(pos);
  return !!$p.parent.maybeChild($p.index() + direcao);
}
