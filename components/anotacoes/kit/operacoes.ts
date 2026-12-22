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

/** Quem guarda blocos soltos: cada filho é um bloco com a própria alça. */
const RECIPIENTES = ["doc", "coluna", "detailsContent"];
/** Quem É um bloco e ainda tem outros dentro: a 1ª linha responde por ele; da 2ª em diante, cada um tem a própria alça. */
const COM_BLOCOS_DENTRO = ["listItem", "taskItem", "callout", "blockquote"];
const LISTAS = ["bulletList", "orderedList", "taskList"];

/** O bloco que contém uma posição resolvida: o mais fundo que tem alça (item de lista, linha de tópico, de coluna, de destaque…). */
export function blocoDoPonto(aqui: import("@tiptap/pm/model").ResolvedPos): number | null {
  for (let d = aqui.depth; d >= 1; d--) {
    const mae = aqui.node(d - 1).type.name;
    if (ehItemDeLista(aqui.node(d)) || RECIPIENTES.includes(mae) || (COM_BLOCOS_DENTRO.includes(mae) && aqui.index(d - 1) > 0)) return aqui.before(d);
  }
  return null;
}
/** O bloco onde está o cursor (no celular a alça segue o cursor, não o mouse). */
export function blocoDaSelecao(editor: Editor): number | null {
  const { selection } = editor.state;
  if ("node" in selection && (selection as unknown as { node: NoPM }).node) return selection.from;
  return blocoDoPonto(selection.$from);
}

/**
 * O bloco na LINHA do mouse: o mais fundo que tem alça. Vale a altura, não o que há exatamente embaixo do ponteiro: ao levar o mouse da linha até a alça
 * (passando pelo recuo, pela bolinha e pela margem) o bloco continua o mesmo. O `x` só escolhe a coluna e o card da galeria. Devolve a posição antes dele.
 */
export function blocoNaCoordenada(editor: Editor, x: number, y: number): number | null {
  const { view } = editor;
  const caixa = (pos: number): DOMRect | null => { const el = view.nodeDOM(pos); return el instanceof HTMLElement ? el.getBoundingClientRect() : null; };
  const filhosDe = (no: NoPM, inicio: number) => { const f: { no: NoPM; pos: number }[] = []; no.forEach((filho, off) => f.push({ no: filho, pos: inicio + off })); return f; };
  /** O filho nesta altura (no vão entre dois, o mais perto). Busca binária: uma página pode ter milhares de linhas. */
  const naAltura = (filhos: { no: NoPM; pos: number }[]): number => {
    let de = 0, ate = filhos.length - 1;
    while (de < ate) { const meio = (de + ate) >> 1; if ((caixa(filhos[meio]!.pos)?.bottom ?? 0) > y) ate = meio; else de = meio + 1; }
    if (de > 0) {
      const topo = caixa(filhos[de]!.pos)?.top ?? y, fundo = caixa(filhos[de - 1]!.pos)?.bottom ?? y;
      if (y < topo && y - fundo < topo - y) return de - 1;
    }
    return de;
  };
  const dentroDe = (no: NoPM, inicio: number): number | null => { const f = filhosDe(no, inicio); const a = f[naAltura(f)]; return a ? descer(a.no, a.pos) : null; };
  const descer = (no: NoPM, pos: number): number => {
    const tipo = no.type.name;
    if (LISTAS.includes(tipo)) return dentroDe(no, pos + 1) ?? pos;
    if (COM_BLOCOS_DENTRO.includes(tipo)) { const f = filhosDe(no, pos + 1), i = f.length ? naAltura(f) : 0; return i > 0 ? descer(f[i]!.no, f[i]!.pos) : pos; }
    if (tipo === "details" && no.attrs.open && no.childCount > 1) {
      const conteudo = pos + 1 + no.child(0).nodeSize, r = caixa(conteudo);
      return r && r.height > 0 && y >= r.top ? dentroDe(no.child(1), conteudo + 1) ?? pos : pos;
    }
    if (tipo === "colunas") {
      const distancia = (p: number) => { const r = caixa(p); return r ? Math.max(r.left - x, x - r.right, 0) : Infinity; };
      const c = filhosDe(no, pos + 1).reduce((a, b) => (distancia(b.pos) < distancia(a.pos) ? b : a));
      return dentroDe(c.no, c.pos + 1) ?? pos;
    }
    if (tipo === "galeria") return filhosDe(no, pos + 1).find((f) => { const r = caixa(f.pos); return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.pos ?? pos;
    return pos;
  };
  return dentroDe(view.state.doc, 0);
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
