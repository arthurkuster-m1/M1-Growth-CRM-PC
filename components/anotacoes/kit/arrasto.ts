/**
 * ARRASTAR BLOCOS (alça ⋮⋮): leva um bloco ou VÁRIOS de uma vez (os selecionados) para qualquer lugar — entre blocos da página, de uma coluna ou de dentro
 * de um toggle, para DENTRO de um toggle (soltar em cima do título dele) ou, na borda de um bloco, para o lado dele (colunas, se o projeto oferece).
 * O que o mouse vai fazer aparece antes de soltar: uma linha entre os blocos, a moldura do toggle com "Soltar dentro do toggle" ou a linha vertical das colunas.
 * O código é o mesmo na Família Kuster e na Gestão de Frota: cada projeto só entrega a alça (que chama `comecarArrasto`) e, se quiser, `lateral`.
 */
import { Extension, type Editor } from "@tiptap/react";
import { Fragment, type Node as NoPM } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** O que se leva: blocos irmãos em sequência (`nos`) e o trecho `de`–`ate` a apagar na origem. */
export interface OrigemDeArrasto { de: number; ate: number; nos: Fragment }

export type AlvoDeSolta =
  | { tipo: "entre"; pos: number; x1: number; x2: number; y: number }
  | { tipo: "item"; pos: number; x1: number; x2: number; y: number }
  | { tipo: "toggle"; pos: number; resumo: DOMRect }
  | { tipo: "lateral"; alvo: number; lado: "esq" | "dir"; rect: DOMRect };

export interface OpcoesDoArrasto {
  /** Solta a origem na borda `lado` do bloco `alvo` (colunas). Devolve se fez. Sem isto, não há soltar de lado. */
  lateral?: (editor: Editor, origem: OrigemDeArrasto, alvo: number, lado: "esq" | "dir") => boolean;
  /** Esta origem pode ir para o lado de um bloco? (padrão: sim) */
  lateralPara?: (origem: OrigemDeArrasto) => boolean;
}

const RECIPIENTES = new Set(["doc", "coluna", "detailsContent"]);
const ehItem = (no: NoPM) => no.type.name === "listItem" || no.type.name === "taskItem";

const LISTAS = new Set(["bulletList", "orderedList", "taskList"]);

/** O item de lista (marcadores, números ou checkbox) mais fundo sob o ponto, se houver. */
function itemSob(view: EditorView, x: number, y: number): { pos: number; no: NoPM } | null {
  const dom = view.dom.getBoundingClientRect();
  const r = view.posAtCoords({ left: Math.min(Math.max(x, dom.left + 2), dom.right - 2), top: y });
  if (!r) return null;
  const $p = view.state.doc.resolve(r.pos);
  for (let d = $p.depth; d >= 1; d--) if (ehItem($p.node(d))) return { pos: $p.before(d), no: $p.node(d) };
  return null;
}

/** O que se solta numa lista vira item dela: itens de outra lista são convertidos (checkbox ↔ marcador ↔ número) e qualquer outro bloco ganha o seu item. */
export function itensParaLista(nos: Fragment, lista: NoPM): NoPM[] {
  const tipo = lista.firstChild?.type ?? lista.type.contentMatch.defaultType;
  const { paragraph } = lista.type.schema.nodes;
  if (!tipo) return [];
  const doItem = (it: NoPM): NoPM => it.type === tipo ? it : (tipo.createAndFill(undefined, it.content) ?? tipo.create(undefined, it.content));
  const doBloco = (n: NoPM): NoPM => {
    const conteudo = n.isTextblock && n.type !== paragraph && paragraph ? paragraph.create(null, n.content) : n;
    return tipo.createAndFill(undefined, conteudo) ?? tipo.create(undefined, conteudo);
  };
  const itens: NoPM[] = [];
  nos.forEach((n) => { if (LISTAS.has(n.type.name)) n.forEach((it) => itens.push(doItem(it))); else if (ehItem(n)) itens.push(doItem(n)); else itens.push(doBloco(n)); });
  return itens;
}

/** Blocos irmãos em sequência, de `de` a `ate`. */
export const origemDeBlocos = (doc: NoPM, de: number, ate: number): OrigemDeArrasto => ({ de, ate, nos: doc.slice(de, ate).content });

/** Um bloco só em `de`; item de lista vai embrulhado na lista dele (e, se era o único, a lista inteira sai). */
export function origemDeUmBloco(doc: NoPM, de: number): OrigemDeArrasto | null {
  const no = doc.nodeAt(de);
  if (!no) return null;
  if (!ehItem(no)) return { de, ate: de + no.nodeSize, nos: Fragment.from(no) };
  const $d = doc.resolve(de);
  const lista = $d.parent;
  const nos = Fragment.from(lista.type.create(lista.attrs, no));
  return lista.childCount === 1 ? { de: $d.before(), ate: $d.after(), nos } : { de, ate: de + no.nodeSize, nos };
}

/** Tira colunas vazias e desfaz grupos com menos de 2 colunas (de trás para frente, para as posições valerem). */
export function limparColunasVazias(tr: Transaction): Transaction {
  const { colunas, coluna, paragraph } = tr.doc.type.schema.nodes;
  if (!colunas || !coluna) return tr;
  const grupos: { pos: number; no: NoPM }[] = [];
  tr.doc.descendants((no, pos) => { if (no.type === colunas) { grupos.push({ pos, no }); return false; } return no.type.name !== "paragraph" && no.type.name !== "heading" && no.type.name !== "codeBlock"; });
  const vazia = (c: NoPM) => c.childCount === 1 && c.firstChild!.type === paragraph && c.firstChild!.content.size === 0;
  for (const { pos, no } of grupos.reverse()) {
    const vivas = no.children.filter((c) => !vazia(c));
    if (vivas.length === no.childCount && no.childCount >= 2) continue;
    const fim = pos + no.nodeSize;
    if (vivas.length === 0) tr.replaceWith(pos, fim, paragraph!.create());
    else if (vivas.length === 1) tr.replaceWith(pos, fim, vivas[0]!.content);
    else tr.replaceWith(pos, fim, colunas.create(no.attrs, vivas));
  }
  return tr;
}

/** O bloco (filho da página, de uma coluna ou do conteúdo de um toggle) sob o ponto. */
function blocoSob(view: EditorView, x: number, y: number): { pos: number; no: NoPM } | null {
  const dom = view.dom.getBoundingClientRect();
  const r = view.posAtCoords({ left: Math.min(Math.max(x, dom.left + 2), dom.right - 2), top: y });
  if (!r) return null;
  const { doc } = view.state;
  if (r.inside >= 0) {
    const n = doc.nodeAt(r.inside);
    if (n && n.isAtom && !n.isInline && RECIPIENTES.has(doc.resolve(r.inside).parent.type.name)) return { pos: r.inside, no: n };
  }
  const $p = doc.resolve(r.pos);
  if (RECIPIENTES.has($p.parent.type.name)) {   // entre dois blocos
    if ($p.nodeAfter) return { pos: r.pos, no: $p.nodeAfter };
    if ($p.nodeBefore) return { pos: r.pos - $p.nodeBefore.nodeSize, no: $p.nodeBefore };
  }
  for (let d = $p.depth; d >= 1; d--) if (RECIPIENTES.has($p.node(d - 1).type.name)) return { pos: $p.before(d), no: $p.node(d) };
  return null;
}

/** Onde cairia o que está sendo arrastado se o mouse fosse solto em (x, y). Nulo = em lugar nenhum (ou em cima da própria origem). */
export function alvoDaSolta(view: EditorView, x: number, y: number, origem: OrigemDeArrasto, opcoes: OpcoesDoArrasto = {}): AlvoDeSolta | null {
  const { doc } = view.state;
  let b = blocoSob(view, x, y);
  if (!b && doc.childCount > 0) {   // acima do primeiro ou abaixo do último bloco
    const primeiro = view.nodeDOM(0);
    const topo = primeiro instanceof HTMLElement ? primeiro.getBoundingClientRect().top : 0;
    const no = y < topo ? doc.firstChild! : doc.lastChild!;
    b = { pos: y < topo ? 0 : doc.content.size - no.nodeSize, no };
  }
  if (!b || (b.pos >= origem.de && b.pos < origem.ate)) return null;
  const el = view.nodeDOM(b.pos);
  if (!(el instanceof HTMLElement)) return null;
  const r = el.getBoundingClientRect();
  const $b = doc.resolve(b.pos);
  const nomesDaOrigem: string[] = []; origem.nos.forEach((n) => nomesDaOrigem.push(n.type.name));
  const temColunas = nomesDaOrigem.includes("colunas") || nomesDaOrigem.includes("coluna");

  // de lado: colunas
  if (opcoes.lateral && (opcoes.lateralPara?.(origem) ?? true) && !temColunas && ($b.parent.type.name === "doc" || $b.parent.type.name === "coluna") && y >= r.top && y <= r.bottom) {
    const zona = Math.min(56, r.width * 0.2);
    const lado = x < r.left + zona ? "esq" : x > r.right - zona ? "dir" : null;
    if (lado) return { tipo: "lateral", alvo: b.pos, lado, rect: r };
  }

  // em cima de um item de lista: entra na lista, antes ou depois do item
  const item = itemSob(view, x, y);
  if (item && !(item.pos >= origem.de && item.pos < origem.ate)) {
    const li = view.nodeDOM(item.pos);
    if (li instanceof HTMLElement) {
      const ri = li.getBoundingClientRect();
      const antes = y < ri.top + ri.height / 2;
      const pos = antes ? item.pos : item.pos + item.no.nodeSize;
      const lista = doc.resolve(item.pos).parent;
      if (itensParaLista(origem.nos, lista).length > 0 && !(pos >= origem.de && pos <= origem.ate)) return { tipo: "item", pos, x1: ri.left, x2: ri.right, y: antes ? ri.top : ri.bottom };
      return null;
    }
  }

  const dentroDeColuna = (pos: number) => { const $p = doc.resolve(pos); for (let d = $p.depth; d >= 1; d--) if ($p.node(d).type.name === "coluna") return true; return false; };
  // em cima do título de um toggle: entra nele (o toggle fechado inteiro conta como título)
  if (b.no.type.name === "details") {
    const resumo = (el.querySelector("summary") ?? el).getBoundingClientRect();
    const aberto = !!b.no.attrs.open;
    if (y < resumo.top + resumo.height * 0.25) return entre(b, r, true);
    if (!aberto && y > r.bottom - r.height * 0.25) return entre(b, r, false);
    if (temColunas && dentroDeColuna(b.pos)) return null;
    return { tipo: "toggle", pos: b.pos, resumo };
  }
  return entre(b, r, y < r.top + r.height / 2);

  function entre(bloco: { pos: number; no: NoPM }, rect: DOMRect, antes: boolean): AlvoDeSolta | null {
    const pos = antes ? bloco.pos : bloco.pos + bloco.no.nodeSize;
    const $i = doc.resolve(pos);
    if (!$i.parent.canReplace($i.index(), $i.index(), origem.nos)) return null;
    if (temColunas && dentroDeColuna(pos)) return null;
    return { tipo: "entre", pos, x1: rect.left, x2: rect.right, y: antes ? rect.top : rect.bottom };
  }
}

/** Faz o que `alvoDaSolta` mostrou. Devolve se mexeu no documento. */
export function soltarBlocos(editor: Editor, origem: OrigemDeArrasto, alvo: AlvoDeSolta, opcoes: OpcoesDoArrasto = {}): boolean {
  const { state, view } = editor;
  if (!editor.isEditable) return false;
  if (alvo.tipo === "lateral") return opcoes.lateral?.(editor, origem, alvo.alvo, alvo.lado) ?? false;
  let inserirEm: number, abrir: number | null = null;
  let nosParaInserir = origem.nos;
  if (alvo.tipo === "item") {
    const lista = state.doc.resolve(alvo.pos).parent;
    nosParaInserir = Fragment.from(itensParaLista(origem.nos, lista));
    inserirEm = alvo.pos;
  } else if (alvo.tipo === "toggle") {
    const t = state.doc.nodeAt(alvo.pos);
    if (!t || t.type.name !== "details") return false;
    inserirEm = alvo.pos + 1 + t.child(0).nodeSize + 1;   // o começo do conteúdo do toggle
    abrir = alvo.pos;
  } else inserirEm = alvo.pos;
  if (inserirEm >= origem.de && inserirEm <= origem.ate) return false;   // soltou onde já estava
  const tr = state.tr;
  tr.delete(origem.de, origem.ate);
  const para = tr.mapping.map(inserirEm);
  const toggle = abrir === null ? null : tr.mapping.map(abrir);
  try { tr.insert(para, nosParaInserir); } catch { return false; }
  if (toggle !== null) { const n = tr.doc.nodeAt(toggle); if (n && !n.attrs.open) tr.setNodeMarkup(toggle, undefined, { ...n.attrs, open: true }); }
  limparColunasVazias(tr);
  try { tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(para + 1, tr.doc.content.size)), 1)); } catch { /* fica onde o editor puser */ }
  view.dispatch(tr.scrollIntoView());
  return true;
}

/* ───── o arrasto em andamento e as guias na tela ───── */
let atual: OrigemDeArrasto | null = null;
let guia: HTMLDivElement | null = null;
let rotulo: HTMLDivElement | null = null;
let dimmed: HTMLElement[] = [];

function esconderGuias() { guia?.remove(); guia = null; rotulo?.remove(); rotulo = null; }

function mostrarGuia(alvo: AlvoDeSolta | null) {
  if (!alvo) { esconderGuias(); return; }
  const classe = alvo.tipo === "entre" || alvo.tipo === "item" ? "an-arrasto-linha" : alvo.tipo === "toggle" ? "an-arrasto-toggle" : "an-arrasto-coluna";
  if (!guia || guia.className !== classe) { guia?.remove(); guia = document.createElement("div"); guia.className = classe; guia.setAttribute("aria-hidden", "true"); document.body.appendChild(guia); }
  if (alvo.tipo === "entre" || alvo.tipo === "item") guia.style.cssText = `left:${alvo.x1}px;top:${alvo.y - 1.5}px;width:${alvo.x2 - alvo.x1}px`;
  else if (alvo.tipo === "toggle") guia.style.cssText = `left:${alvo.resumo.left - 6}px;top:${alvo.resumo.top - 3}px;width:${alvo.resumo.width + 12}px;height:${alvo.resumo.height + 6}px`;
  else guia.style.cssText = `left:${(alvo.lado === "esq" ? alvo.rect.left : alvo.rect.right) - 1.5}px;top:${alvo.rect.top}px;height:${alvo.rect.height}px`;
  if (alvo.tipo === "toggle") {
    if (!rotulo) { rotulo = document.createElement("div"); rotulo.className = "an-arrasto-rotulo"; rotulo.textContent = "Soltar dentro do toggle"; rotulo.setAttribute("aria-hidden", "true"); document.body.appendChild(rotulo); }
    rotulo.style.cssText = `left:${alvo.resumo.right + 2}px;top:${alvo.resumo.top + alvo.resumo.height / 2}px`;   // dentro da moldura, no canto direito
  } else { rotulo?.remove(); rotulo = null; }
}

/** A alça avisa que o arrasto começou: o que está sendo levado fica esmaecido até soltar. */
export function comecarArrasto(editor: Editor, origem: OrigemDeArrasto) {
  atual = origem;
  document.body.classList.add("an-arrastando-bloco");
  requestAnimationFrame(() => {   // depois que o navegador tirou a "foto" do arrasto
    if (atual !== origem) return;
    let p = origem.de;
    origem.nos.forEach((no) => { const el = editor.view.nodeDOM(p); if (el instanceof HTMLElement) { el.classList.add("an-arrasto-origem"); dimmed.push(el); } p += no.nodeSize; });
  });
}
export function terminarArrasto() {
  atual = null;
  esconderGuias();
  document.body.classList.remove("an-arrastando-bloco");
  dimmed.forEach((el) => el.classList.remove("an-arrasto-origem")); dimmed = [];
}

/** as opções de cada editor (o arrasto por toque, fora do plugin, precisa delas) */
const opcoesDoEditor = new WeakMap<Editor, OpcoesDoArrasto>();

/**
 * Arrasto no celular, como no Notion: o dedo segurou a alça por ~0,5 s, o bloco "levanta" (cópia flutuante sob o dedo, original esmaecido)
 * e anda com o dedo; a linha-guia mostra onde cai e a tela rola perto das bordas. Soltar larga o bloco; devolve se o toque terminou.
 */
export function arrastarPorToque(editor: Editor, origem: OrigemDeArrasto, elemento: HTMLElement | null, inicio: { x: number; y: number; id: number }, captura: HTMLElement, aoFim: () => void) {
  const opcoes = opcoesDoEditor.get(editor) ?? {};
  comecarArrasto(editor, origem);
  let fantasma: HTMLElement | null = null;
  let dx = 0, dy = 0;
  if (elemento) {
    const r = elemento.getBoundingClientRect();
    fantasma = elemento.cloneNode(true) as HTMLElement;
    fantasma.classList.add("an-arrasto-fantasma");
    fantasma.removeAttribute("id");
    fantasma.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;max-height:160px;overflow:hidden;`;
    dx = inicio.x - r.left; dy = inicio.y - r.top;
    document.body.appendChild(fantasma);
  }
  let x = inicio.x, y = inicio.y, quadro = 0, vivo = true;
  const rolavel = (() => { let n: HTMLElement | null = editor.view.dom as HTMLElement; while (n) { const o = getComputedStyle(n).overflowY; if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n; n = n.parentElement; } return null; })();
  const atualizar = () => {
    if (!vivo) return;
    if (fantasma) fantasma.style.transform = `translate(${x - dx - parseFloat(fantasma.style.left)}px, ${y - dy - parseFloat(fantasma.style.top)}px)`;
    mostrarGuia(alvoDaSolta(editor.view, x, y, origem, opcoes));
  };
  const rolar = () => {
    if (!vivo) return;
    const topo = rolavel ? rolavel.getBoundingClientRect().top : 0, base = rolavel ? rolavel.getBoundingClientRect().bottom : window.innerHeight;
    const faixa = 90;
    const passo = y < topo + faixa ? -Math.ceil((topo + faixa - y) / 6) : y > base - faixa ? Math.ceil((y - (base - faixa)) / 6) : 0;
    if (passo) { if (rolavel) rolavel.scrollTop += passo; else window.scrollBy(0, passo); atualizar(); }
    quadro = requestAnimationFrame(rolar);
  };
  const mexe = (e: PointerEvent) => { if (e.pointerId !== inicio.id) return; e.preventDefault(); x = e.clientX; y = e.clientY; atualizar(); };
  const fim = (soltar: boolean) => (e: PointerEvent) => {
    if (e.pointerId !== inicio.id || !vivo) return;
    vivo = false; cancelAnimationFrame(quadro);
    window.removeEventListener("pointermove", mexe); window.removeEventListener("pointerup", soltou); window.removeEventListener("pointercancel", cancelou);
    try { captura.releasePointerCapture(inicio.id); } catch { /* já solto */ }
    const alvo = soltar ? alvoDaSolta(editor.view, e.clientX, e.clientY, origem, opcoes) : null;
    fantasma?.remove();
    terminarArrasto();
    if (alvo) soltarBlocos(editor, origem, alvo, opcoes);
    aoFim();
  };
  const soltou = fim(true), cancelou = fim(false);
  try { captura.setPointerCapture(inicio.id); } catch { /* sem captura: a janela ainda recebe os eventos */ }
  window.addEventListener("pointermove", mexe, { passive: false }); window.addEventListener("pointerup", soltou); window.addEventListener("pointercancel", cancelou);
  atualizar(); quadro = requestAnimationFrame(rolar);
}

export const ArrastoDeBlocos = Extension.create<OpcoesDoArrasto>({
  name: "arrastoDeBlocos",
  priority: 2000,   // antes de qualquer outro tratamento de soltar (e do cursor de soltar do editor)
  addOptions() { return {}; },
  addProseMirrorPlugins() {
    const editor = this.editor;
    const opcoes = this.options;
    opcoesDoEditor.set(editor, opcoes);
    return [new Plugin({
      key: new PluginKey("arrastoDeBlocos"),
      props: {
        handleDOMEvents: {
          dragover(view, e) {
            if (!atual) return false;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            mostrarGuia(alvoDaSolta(view, e.clientX, e.clientY, atual, opcoes));
            return true;
          },
          dragleave(view, e) {
            if (atual && (!(e.relatedTarget instanceof Element) || !view.dom.contains(e.relatedTarget))) esconderGuias();
            return false;
          },
        },
        handleDrop(view, e) {
          const origem = atual;
          if (!origem) return false;
          const alvo = alvoDaSolta(view, e.clientX, e.clientY, origem, opcoes);
          terminarArrasto();
          e.preventDefault();
          if (alvo) soltarBlocos(editor, origem, alvo, opcoes);
          return true;
        },
      },
    })];
  },
});
