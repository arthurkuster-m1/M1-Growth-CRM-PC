"use client";

/**
 * O RETÂNGULO DE SELEÇÃO (lasso): clicar no branco e arrastar desenha um retângulo azul; os blocos que ele toca ficam selecionados.
 * Começa em qualquer área vazia: a margem do texto, a borda da página e até FORA da página (o fundo ao redor); arrastar sobre o texto continua
 * selecionando texto. No MODO SELECIONAR (botão do cursor, ao lado da lupa) o arrasto começa em qualquer lugar, até em cima do texto, e vale
 * com o dedo; um toque num bloco o seleciona.
 */
import type { Editor } from "@tiptap/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { blocoDaPosicao, definirFaixa, type Faixa } from "./selecao";

/** O elemento que rola a página: o ancestral com barra de rolagem, ou o documento. */
function quemRola(el: HTMLElement | null): HTMLElement {
  for (let e = el?.parentElement ?? null; e; e = e.parentElement) {
    const o = getComputedStyle(e).overflowY;
    if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight) return e;
  }
  return (document.scrollingElement ?? document.documentElement) as HTMLElement;
}
const BORDA_DA_ROLAGEM = 56, VELOCIDADE_MAXIMA = 22;

interface Retangulo { x0: number; y0: number; x1: number; y1: number }

/** Coisas que continuam sendo clicáveis: o lasso nunca começa em cima delas. */
const INTERATIVO = "button, a, input, textarea, select, label, summary, [role=menu], [role=dialog], [role=listbox], dialog, .an-localizar, .an-alca-bloco, header, nav, aside, .an-folha, .an-cabeca";

export function Lasso({ editor, papel, modo }: { editor: Editor; papel: RefObject<HTMLDivElement | null>; /** modo selecionar ligado */ modo: boolean }) {
  const [ret, setRet] = useState<Retangulo | null>(null);
  const quadro = useRef(0);

  useEffect(() => {
    const caixa = papel.current;
    if (!caixa) return;
    // o lasso escuta a área toda da tela do app (a página e o fundo ao redor), não só o papel; num cartão pequeno (Início), só o papel
    const raiz: HTMLElement = caixa.classList.contains("is-compacto") ? caixa : caixa.closest("main") ?? document.body;
    let inicio: { x: number; y: number } | null = null;
    let ativo = false;
    let rolador: HTMLElement | null = null, rolagemInicial = 0, ultimo = { x: 0, y: 0 }, loop = 0;

    /**
     * Os blocos que o retângulo toca. Vale o recipiente mais fundo que contém tudo o que foi tocado: se só há blocos de DENTRO de um toggle aberto
     * (o título dele não foi tocado), a seleção ignora o toggle e pega os blocos de dentro; se o retângulo pega o título do toggle ou blocos de fora, pega o toggle inteiro.
     */
    const tocados = (r: Retangulo): Faixa | null => {
      const { view } = editor;
      const esq = Math.min(r.x0, r.x1), dir = Math.max(r.x0, r.x1), topo = Math.min(r.y0, r.y1), base = Math.max(r.y0, r.y1);
      const toca = (el: Element | null | undefined) => { if (!(el instanceof HTMLElement)) return false; const b = el.getBoundingClientRect(); return b.height > 0 && b.bottom >= topo && b.top <= base && b.right >= esq && b.left <= dir; };
      const analisa = (pai: number, recipiente: import("@tiptap/pm/model").Node): Faixa | null => {
        let primeiro = -1, ultimo = -1;
        recipiente.forEach((_no, off, i) => { if (toca(view.nodeDOM(pai + off) as Element | null)) { if (primeiro < 0) primeiro = i; ultimo = i; } });
        if (primeiro < 0) return null;
        if (primeiro === ultimo) {
          const no = recipiente.child(primeiro);
          let off0 = 0; recipiente.forEach((_n, off, i) => { if (i === primeiro) off0 = off; });
          const el = view.nodeDOM(pai + off0);
          // um toggle aberto tocado só por dentro: desce para os blocos dele
          if (no.type.name === "details" && no.attrs.open && el instanceof HTMLElement) {
            const resumo = el.querySelector(":scope > div > summary");
            const corpo = el.querySelector(':scope > div > [data-type="detailsContent"]');
            if (!toca(resumo) && toca(corpo)) {
              const dentro = no.child(1);
              const f = analisa(pai + off0 + 1 + no.child(0).nodeSize + 1, dentro);
              if (f) return f;
            }
          }
        }
        return { a: primeiro, h: ultimo, pai };
      };
      return analisa(0, view.state.doc);
    };

    const podeComecar = (e: PointerEvent, alvo: HTMLElement): boolean => {
      if (alvo.closest(INTERATIVO)) return false;
      if (e.pointerType !== "mouse" && !modo) return false;   // com o dedo, só no modo selecionar (senão o arrasto rola a página)
      if (modo) return caixa.contains(alvo) || !alvo.closest(".an-editor");
      if (!caixa.contains(alvo)) return !alvo.closest(".an-editor");   // fora do papel: borda e fundo ao redor
      // dentro do papel: só em área vazia (o próprio papel ou a margem do editor), nunca em cima de texto
      if (alvo !== caixa && alvo !== editor.view.dom) return false;
      const dentroDoTexto = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
      return !(alvo === editor.view.dom && dentroDoTexto && e.clientX > editor.view.dom.getBoundingClientRect().left + 56);
    };
    let toque = false;
    const baixo = (e: PointerEvent) => {
      if (e.button !== 0 || !editor.isEditable) return;
      if (!podeComecar(e, e.target as HTMLElement)) return;
      if (modo) e.preventDefault();   // em modo selecionar, tocar/clicar não põe cursor no texto
      inicio = { x: e.clientX, y: e.clientY };
      toque = e.pointerType !== "mouse";
      ativo = false;
      rolador = quemRola(caixa); rolagemInicial = rolador.scrollTop;
    };
    const mexe = (e: PointerEvent) => {
      if (!inicio) return;
      if (!ativo && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) return;
      if (!ativo) { ativo = true; editor.view.dom.blur(); window.getSelection()?.removeAllRanges(); document.body.style.userSelect = "none"; }
      e.preventDefault();
      ultimo = { x: e.clientX, y: e.clientY };
      redesenhar();
      if (!loop) loop = requestAnimationFrame(rolar);
    };
    // o ponto onde o arrasto começou anda junto com a página quando ela rola (ele é do texto, não da tela)
    const redesenhar = () => {
      if (!inicio) return;
      const r = { x0: inicio.x, y0: inicio.y - ((rolador?.scrollTop ?? 0) - rolagemInicial), x1: ultimo.x, y1: ultimo.y };
      cancelAnimationFrame(quadro.current);
      quadro.current = requestAnimationFrame(() => { setRet(r); definirFaixa(editor, tocados(r)); });
    };
    // perto da borda de cima ou de baixo da janela, a página rola sozinha (mais rápido quanto mais perto da borda)
    const rolar = () => {
      loop = 0;
      if (!inicio || !ativo || !rolador) return;
      const topo = rolador === document.scrollingElement || rolador === document.documentElement ? 0 : rolador.getBoundingClientRect().top;
      const base = rolador === document.scrollingElement || rolador === document.documentElement ? window.innerHeight : rolador.getBoundingClientRect().bottom;
      const acima = BORDA_DA_ROLAGEM - (ultimo.y - Math.max(topo, 0)), abaixo = BORDA_DA_ROLAGEM - (Math.min(base, window.innerHeight) - ultimo.y);
      const passo = acima > 0 ? -Math.min(VELOCIDADE_MAXIMA, (acima / BORDA_DA_ROLAGEM) * VELOCIDADE_MAXIMA + 2) : abaixo > 0 ? Math.min(VELOCIDADE_MAXIMA, (abaixo / BORDA_DA_ROLAGEM) * VELOCIDADE_MAXIMA + 2) : 0;
      if (passo !== 0) { const antes = rolador.scrollTop; rolador.scrollTop += passo; if (rolador.scrollTop !== antes) redesenhar(); }
      if (passo !== 0) loop = requestAnimationFrame(rolar);
    };
    const solta = (e: PointerEvent) => {
      document.body.style.userSelect = "";
      // modo selecionar: um toque (sem arrastar) num bloco seleciona esse bloco
      if (inicio && !ativo && modo && editor.isEditable) {
        const alvo = e.target as HTMLElement;
        const pos = alvo.closest(".an-editor") ? editor.view.posAtCoords({ left: e.clientX, top: e.clientY }) : null;
        if (pos) { const b = blocoDaPosicao(editor.state.doc.resolve(pos.pos)); if (b) definirFaixa(editor, { a: b.i, h: b.i, pai: b.pai }); }
      }
      if (ativo) {
        // o clique que vem depois do arrasto não pode mandar o cursor para o fim da página
        const engole = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        raiz.addEventListener("click", engole, { capture: true, once: true });
        window.setTimeout(() => raiz.removeEventListener("click", engole, true), 0);
        if (!modo && !toque) editor.view.focus();
      }
      inicio = null; ativo = false; cancelAnimationFrame(quadro.current); cancelAnimationFrame(loop); loop = 0; setRet(null);
    };
    raiz.addEventListener("pointerdown", baixo);
    window.addEventListener("pointermove", mexe, { passive: false });
    window.addEventListener("pointerup", solta);
    window.addEventListener("pointercancel", solta);
    return () => { document.body.style.userSelect = ""; cancelAnimationFrame(quadro.current); cancelAnimationFrame(loop); raiz.removeEventListener("pointerdown", baixo); window.removeEventListener("pointermove", mexe); window.removeEventListener("pointerup", solta); window.removeEventListener("pointercancel", solta); };
  }, [editor, papel, modo]);

  if (!ret) return null;
  // No <body>, fora de qualquer ancestral com transformação/animação (que faria o "fixed" contar a partir dele e deslocaria o retângulo do mouse).
  return createPortal(<div className="an-lasso" data-testid="lasso" style={{ left: Math.min(ret.x0, ret.x1), top: Math.min(ret.y0, ret.y1), width: Math.abs(ret.x1 - ret.x0), height: Math.abs(ret.y1 - ret.y0) }} />, document.body);
}
