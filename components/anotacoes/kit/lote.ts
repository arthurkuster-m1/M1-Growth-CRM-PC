/** O que se faz com VÁRIOS blocos de primeiro nível de uma vez (a faixa selecionada): excluir, duplicar, transformar, pintar, recuar, mover. */
import type { Editor } from "@tiptap/react";
import type { Node as NoPM } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { liftListItem, sinkListItem } from "@tiptap/pm/schema-list";
import { novoIdDeBloco, type NomeDaCor } from "./blocos";
import { ehItemDeLista, podeTerCor, podeTransformar, transformarBlocoEm } from "./operacoes";
import type { TipoDeBloco } from "./atalhos";

/**
 * A faixa de blocos irmãos, do índice `i0` ao `i1` (inclusive), com as posições no documento. Os irmãos são os da página (`pai` = 0) ou os de DENTRO de um toggle
 * (`pai` = a posição onde começa o conteúdo dele): selecionar blocos ignora o toggle e pega cada bloco de dentro dele, um a um.
 */
export interface Limites { i0: number; i1: number; de: number; ate: number; pai: number }

/** O nó que guarda os irmãos (a página ou o conteúdo de um toggle) e onde eles começam; nulo se `pai` não é um desses. */
export function recipienteDe(doc: NoPM, pai: number): NoPM | null {
  if (pai < 0 || pai > doc.content.size) return null;
  const no = doc.resolve(pai).parent;
  return no.type.name === "doc" || no.type.name === "detailsContent" ? no : null;
}

export function limitesDaFaixa(doc: NoPM, a: number, h: number, pai = 0): Limites | null {
  const cont = recipienteDe(doc, pai);
  const n = cont?.childCount ?? 0;
  if (!cont || n === 0) return null;
  const i0 = Math.max(0, Math.min(a, h, n - 1)), i1 = Math.min(n - 1, Math.max(a, h));
  let de = 0, ate = 0;
  cont.forEach((no, off, i) => { if (i === i0) de = pai + off; if (i === i1) ate = pai + off + no.nodeSize; });
  return { i0, i1, de, ate, pai };
}

/** A posição do filho de índice `indice` dentro do recipiente que começa em `pai`. */
export const posDoFilho = (doc: NoPM, indice: number, pai = 0): number => { let p = pai; recipienteDe(doc, pai)?.forEach((_no, off, i) => { if (i === indice) p = pai + off; }); return p; };

export function excluirFaixa(editor: Editor, l: Limites): boolean {
  if (!editor.isEditable) return false;
  const { state } = editor;
  const tr = state.tr.delete(l.de, l.ate);
  if (tr.doc.resolve(Math.min(l.de, tr.doc.content.size)).parent.childCount === 0) tr.insert(l.de, state.schema.nodes.paragraph!.create());   // a página (ou o toggle) nunca fica sem nenhum bloco
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(l.de, tr.doc.content.size)), -1));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

/** Cópia logo abaixo da faixa (ids novos; cartões de subpágina ficam de fora). Devolve a nova faixa. */
export function duplicarFaixa(editor: Editor, l: Limites): { i0: number; i1: number; pai: number } | null {
  if (!editor.isEditable) return null;
  const { state } = editor;
  const copias: NoPM[] = [];
  const limpar = (j: Record<string, unknown>): Record<string, unknown> | null => {
    if (j.type === "subpagina") return null;
    const filhos = Array.isArray(j.content) ? (j.content as Record<string, unknown>[]).map(limpar).filter((f): f is Record<string, unknown> => f !== null) : undefined;
    return filhos ? { ...j, content: filhos } : j;
  };
  recipienteDe(state.doc, l.pai)?.forEach((no, _off, i) => {
    if (i < l.i0 || i > l.i1) return;
    const j = limpar(no.toJSON() as Record<string, unknown>);
    if (!j) return;
    try { const c = state.schema.nodeFromJSON({ ...j, attrs: { ...(j.attrs as object), id: novoIdDeBloco() } }); c.check(); copias.push(c); } catch { /* bloco que não copia: segue */ }
  });
  if (copias.length === 0) return null;
  editor.view.dispatch(state.tr.insert(l.ate, copias));
  return { i0: l.i1 + 1, i1: l.i1 + copias.length, pai: l.pai };
}

/** As posições (do fim para o começo) dos blocos que se transformam: os de primeiro nível e cada item das listas. */
function posicoesParaMudar(doc: NoPM, l: Limites, serve: (no: NoPM) => boolean): number[] {
  const pos: number[] = [];
  recipienteDe(doc, l.pai)?.forEach((no, rel, i) => {
    if (i < l.i0 || i > l.i1) return;
    const off = l.pai + rel;
    if (no.type.name === "bulletList" || no.type.name === "orderedList" || no.type.name === "taskList") no.forEach((item, o) => { if (serve(item)) pos.push(off + 1 + o); });
    else if (serve(no)) pos.push(off);
  });
  return pos.reverse();
}

export function transformarFaixa(editor: Editor, l: Limites, tipo: TipoDeBloco, criarSubpagina: (() => Promise<string | null>) | null): boolean {
  if (!editor.isEditable || tipo === "pagina") return false;
  let fez = false;
  for (const pos of posicoesParaMudar(editor.state.doc, l, podeTransformar)) fez = transformarBlocoEm(editor, pos, tipo, criarSubpagina) || fez;
  return fez;
}

/** Pinta a letra e/ou o fundo de todos (cada item de lista leva a própria cor). */
export function pintarFaixa(editor: Editor, l: Limites, mudanca: { cor?: NomeDaCor | null; fundo?: NomeDaCor | null }): boolean {
  if (!editor.isEditable) return false;
  const { state } = editor;
  const tr = state.tr;
  const alvos: number[] = [];
  recipienteDe(state.doc, l.pai)?.forEach((no, rel, i) => {
    if (i < l.i0 || i > l.i1) return;
    const off = l.pai + rel;
    if (no.type.name === "bulletList" || no.type.name === "orderedList" || no.type.name === "taskList") no.descendants((n, o) => { if (ehItemDeLista(n)) alvos.push(off + 1 + o); return true; });
    else if (podeTerCor(no)) alvos.push(off);
  });
  for (const pos of alvos) { const no = tr.doc.nodeAt(pos); if (no) tr.setNodeMarkup(pos, undefined, { ...no.attrs, ...mudanca }); }
  if (!alvos.length) return false;
  editor.view.dispatch(tr);
  return true;
}

/** Tab (para dentro) / Shift+Tab (para fora) em todos os itens de lista da faixa. */
export function recuarFaixa(editor: Editor, l: Limites, paraDentro: boolean): boolean {
  if (!editor.isEditable) return false;
  // cada item (do último ao primeiro) recua por conta própria: o primeiro da lista não tem onde entrar e fica, os outros acompanham
  const itens: number[] = [];
  editor.state.doc.nodesBetween(l.de, l.ate, (no, pos) => { if (ehItemDeLista(no)) itens.push(pos); return true; });
  let fez = false;
  for (const pos of itens.reverse()) {
    const { state } = editor;
    const no = state.doc.nodeAt(pos);
    if (!no) continue;
    editor.view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(pos + 1))));
    const cmd = paraDentro ? sinkListItem(no.type) : liftListItem(no.type);
    fez = cmd(editor.state, editor.view.dispatch) || fez;
  }
  return fez;
}

/** Leva a faixa para antes do bloco de índice `destino` (0 a n). Devolve a nova faixa, ou nulo se o destino está dentro dela. */
export function moverFaixa(editor: Editor, l: Limites, destino: number): { i0: number; i1: number; pai: number } | null {
  const { state } = editor;
  const cont = recipienteDe(state.doc, l.pai);
  if (!cont || !editor.isEditable || (destino >= l.i0 && destino <= l.i1 + 1)) return null;
  const alvoPos = destino >= cont.childCount ? l.pai + cont.content.size : posDoFilho(state.doc, destino, l.pai);
  const conteudo = state.doc.slice(l.de, l.ate).content;
  const tr = state.tr;
  tr.delete(l.de, l.ate);
  const para = tr.mapping.map(alvoPos);
  tr.insert(para, conteudo);
  editor.view.dispatch(tr);
  const n = l.i1 - l.i0 + 1;
  const novoI0 = destino > l.i1 ? destino - n : destino;
  return { i0: novoI0, i1: novoI0 + n - 1, pai: l.pai };
}
