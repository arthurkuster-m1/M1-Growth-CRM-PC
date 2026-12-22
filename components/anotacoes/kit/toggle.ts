/**
 * O jeito do TOGGLE se comportar, como no Notion:
 *  · "> " (ou Ctrl/⌘+Shift+7) numa linha COM texto: o texto vira o TÍTULO do toggle (e não entra dentro dele).
 *  · Backspace no começo da primeira linha de dentro: essa linha sobe e se junta ao título.
 *  · Delete no fim do título: a primeira linha de dentro sobe e se junta ao título.
 *  · Ctrl/⌘+Enter: abre o toggle onde está o cursor (ou fecha, se estiver aberto); com vários toggles selecionados, abre todos
 *    (se todos já estão abertos, fecha todos).
 */
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { TextSelection } from "@tiptap/pm/state";
import type { Node as NoPM } from "@tiptap/pm/model";

const ehTextoComum = (no: NoPM | null | undefined): no is NoPM => !!no && no.isTextblock && no.type.name !== "codeBlock";

/**
 * A linha de texto onde está o cursor vira o título de um toggle novo (aberto, com uma linha vazia dentro). Devolve se trocou.
 * Se a linha é um título (H1–H3) e `nivel` não foi pedido, o toggle nasce do MESMO nível (toggle heading), como no Notion.
 */
export function linhaViraToggle(tr: Transaction, nivel: number | null = null): boolean {
  const { $from } = tr.selection;
  const linha = $from.parent;
  const { schema } = tr.doc.type;
  if ($from.depth < 1 || (linha.type.name !== "paragraph" && linha.type.name !== "heading")) return false;
  if (linha.content.size === 0 && linha.type.name !== "heading") return false;   // parágrafo vazio: o toggle comum já serve
  if (!nivel && linha.type.name === "heading") nivel = Math.min(3, Math.max(1, Number(linha.attrs.level) || 1));
  const { details, detailsSummary, detailsContent, paragraph } = schema.nodes;
  if (!details || !detailsSummary || !detailsContent) return false;
  const toggle = details.create({ open: true, ...(nivel ? { nivel } : {}) }, [detailsSummary.create(null, linha.content), detailsContent.create(null, paragraph!.create())]);
  const indice = $from.index(-1), dentro = $from.node(-1);
  if (!dentro.canReplaceWith(indice, indice + 1, details)) return false;
  const ini = $from.before(), fim = $from.after();
  tr.replaceWith(ini, fim, toggle);
  tr.setSelection(TextSelection.create(tr.doc, ini + 2));   // cursor no começo do título
  return true;
}

/** O toggle em que o cursor está e onde está cada parte (null se não está dentro de um). */
function toggleDoCursor(state: EditorState) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name !== "details") continue;
    const no = $from.node(d), inicio = $from.before(d);
    const titulo = no.child(0), conteudo = no.child(1);
    return { no, inicio, titulo, conteudo, fimDoTitulo: inicio + titulo.nodeSize, inicioDoConteudo: inicio + 1 + titulo.nodeSize, profundidade: d };
  }
  return null;
}

/** Tira a primeira linha de dentro do toggle (ou, se for a única, deixa uma linha vazia) e a junta ao fim do título. */
function subirPrimeiraLinha(tr: Transaction, t: NonNullable<ReturnType<typeof toggleDoCursor>>): boolean {
  const primeira = t.conteudo.firstChild;
  if (!ehTextoComum(primeira)) return false;
  const ini = t.inicioDoConteudo + 1, fim = ini + primeira.nodeSize;
  if (t.conteudo.childCount === 1) tr.replaceWith(ini, fim, tr.doc.type.schema.nodes.paragraph!.create()); else tr.delete(ini, fim);
  if (primeira.content.size > 0) tr.insert(t.fimDoTitulo, primeira.content);   // o título vem ANTES de tudo que foi mexido: a posição não se desloca
  tr.setSelection(TextSelection.create(tr.doc, t.fimDoTitulo));
  return true;
}

/** Backspace no começo da primeira linha de dentro de um toggle: ela sobe para o título. */
export function backspaceSobeParaOTitulo(state: EditorState): Transaction | null {
  const { selection } = state;
  if (!selection.empty || selection.$from.parentOffset !== 0) return null;
  const { $from } = selection;
  if (!ehTextoComum($from.parent) || $from.parent.type.name !== "paragraph" || $from.node(-1).type.name !== "detailsContent" || $from.index(-1) !== 0) return null;
  const t = toggleDoCursor(state);
  if (!t || $from.node(-2) !== t.no) return null;
  const tr = state.tr;
  return subirPrimeiraLinha(tr, t) ? tr.scrollIntoView() : null;
}

/**
 * Delete no fim do título de um toggle ABERTO: a primeira linha de dentro sobe para o título.
 * Devolve `true` quando não há o que subir mas a tecla não deve apagar nada (a linha de dentro é vazia e única).
 */
export function deleteTrazALinhaDeBaixo(state: EditorState): Transaction | "nada" | null {
  const { selection } = state;
  if (!selection.empty) return null;
  const { $from } = selection;
  if ($from.parent.type.name !== "detailsSummary" || $from.parentOffset !== $from.parent.content.size) return null;
  const t = toggleDoCursor(state);
  if (!t || !t.no.attrs.open) return null;
  const primeira = t.conteudo.firstChild;
  if (!ehTextoComum(primeira)) return null;
  if (t.conteudo.childCount === 1 && primeira.content.size === 0) return "nada";
  const tr = state.tr;
  return subirPrimeiraLinha(tr, t) ? tr.scrollIntoView() : null;
}

/** Ctrl/⌘+Enter. `faixa` = blocos escolhidos no lasso (posições), se houver. Devolve null se não há toggle para abrir/fechar. */
export function alternarToggles(state: EditorState, faixa?: { de: number; ate: number } | null): Transaction | null {
  const alvos: { pos: number; no: NoPM }[] = [];
  const { selection } = state;
  if (faixa || !selection.empty) {
    const de = faixa ? faixa.de : selection.from, ate = faixa ? faixa.ate : selection.to;
    state.doc.nodesBetween(de, ate, (no, pos) => { if (no.type.name === "details") alvos.push({ pos, no }); return true; });
    // seleção que cabe dentro de um toggle só (ex.: texto marcado no título): conta aquele toggle
    if (alvos.length === 0) { const t = toggleDoCursor(state); if (t) alvos.push({ pos: t.inicio, no: t.no }); }
  } else {
    const t = toggleDoCursor(state);
    if (t) alvos.push({ pos: t.inicio, no: t.no });
  }
  if (alvos.length === 0) return null;
  const abrir = alvos.some((a) => !a.no.attrs.open);   // algum fechado: abre todos; todos abertos: fecha todos
  const tr = state.tr;
  for (const a of alvos) if (!!a.no.attrs.open !== abrir) tr.setNodeMarkup(a.pos, undefined, { ...a.no.attrs, open: abrir });
  // fechando com o cursor lá dentro: o cursor vai para o título (o de dentro ficaria escondido)
  if (!abrir) {
    for (const a of alvos) {
      const conteudoIni = a.pos + 1 + a.no.child(0).nodeSize, conteudoFim = a.pos + a.no.nodeSize;
      if (selection.empty && selection.from >= conteudoIni && selection.from <= conteudoFim) { tr.setSelection(TextSelection.create(tr.doc, a.pos + a.no.child(0).nodeSize)); break; }
    }
  }
  return tr;
}

/**
 * O cursor está no TÍTULO de um toggle: transforma o toggle.
 *  · em título comum (`titulo` 1–3) ou texto (`titulo` 0): o título vira a linha de texto e o que estava dentro fica logo abaixo, solto;
 *  · em outro nível de toggle (`nivel` 1–3) ou toggle comum (`nivel` null): só muda o nível, mantendo o id, a cor, o ícone e o texto.
 * Devolve nulo se o cursor não está no título de um toggle.
 */
export function toggleMuda(state: EditorState, alvo: { titulo: number } | { nivel: number | null }): Transaction | null {
  const { $from } = state.selection;
  if ($from.parent.type.name !== "detailsSummary") return null;
  const t = toggleDoCursor(state);
  if (!t) return null;
  const { schema } = state;
  if ("nivel" in alvo) return state.tr.setNodeMarkup(t.inicio, undefined, { ...t.no.attrs, nivel: alvo.nivel });
  const { heading, paragraph } = schema.nodes;
  const primeira = alvo.titulo > 0 ? heading!.create({ level: alvo.titulo }, t.titulo.content) : paragraph!.create(null, t.titulo.content);
  const dentro: import("@tiptap/pm/model").Node[] = [];
  t.conteudo.forEach((n) => { if (!(n.type.name === "paragraph" && n.content.size === 0 && t.conteudo.childCount === 1)) dentro.push(n); });
  const lista = [primeira, ...dentro];
  const tr = state.tr.replaceWith(t.inicio, t.inicio + t.no.nodeSize, lista);
  tr.setSelection(TextSelection.create(tr.doc, Math.min(tr.doc.content.size, t.inicio + 1 + t.titulo.content.size)));
  return tr;
}
