"use client";

/**
 * A ALÇA do bloco (como no Notion): ao passar o mouse sobre um bloco, aparecem à esquerda o botão "+" (novo bloco logo abaixo, já com o menu "/")
 * e a alça ⋮⋮ — arrastar leva o bloco (com a linha-guia mostrando onde cai), clicar abre o menu: excluir, duplicar, transformar em…, copiar link, cor.
 * A alça é própria (a do Tiptap traz a biblioteca de edição em grupo, que não usamos).
 */
import type { Editor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ArrowsLeftRight, CaretRight, Copy, DotsSixVertical, LinkSimple, Palette, Plus, Trash } from "@/lib/ui/icons";
import { useToast } from "@/components/anotacoes/ds";
import { NOME_DO_TIPO, type TipoDeBloco } from "./atalhos";
import { CORES, NOMES_DAS_CORES, type NomeDaCor } from "./blocos";
import { duplicarFaixa, excluirFaixa, pintarFaixa, transformarFaixa, type Limites } from "./lote";
import { arrastarPorToque, comecarArrasto, origemDeBlocos, origemDeUmBloco, terminarArrasto } from "./arrasto";
import { definirFaixa, duplicarSelecionados, limitesDe, pedidosDeMenu } from "./selecao";
import { blocoDaSelecao, blocoNaCoordenada, duplicarBloco, moverBlocoPara, podeMover, excluirBloco, idDoBloco, inserirAbaixo, linkDoBloco, pintarBloco, podeDuplicar, podeTerCor, podeTransformar, transformarBlocoEm } from "./operacoes";

const TIPOS_DO_MENU: TipoDeBloco[] = ["texto", "h1", "h2", "h3", "tarefas", "marcadores", "numerada", "toggle", "toggle-h1", "toggle-h2", "toggle-h3", "codigo"];

interface Alvo { pos: number; topo: number; esq?: number }
type Vista = "principal" | "transformar" | "cor";

interface PropsDoMenu { editor: Editor; alvo: Alvo; lote?: Limites; ancora: DOMRect; paginaId: string; criarSubpagina: (() => Promise<string | null>) | null; aoFechar: () => void; }

export function MenuDoBloco({ editor, alvo, lote, ancora, paginaId, criarSubpagina, aoFechar }: PropsDoMenu) {
  const toast = useToast();
  const [vista, setVista] = useState<Vista>("principal");
  const caixa = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<{ left: number; top: number }>({ left: ancora.left, top: ancora.bottom + 4 });
  const no = lote ? editor.state.doc.nodeAt(lote.de) : editor.state.doc.nodeAt(alvo.pos);

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const h = el.offsetHeight, l = el.offsetWidth;
    const left = Math.max(8, Math.min(ancora.left, window.innerWidth - l - 8));
    const abaixo = ancora.bottom + 4;
    setLugar({ left, top: abaixo + h > window.innerHeight - 8 ? Math.max(8, window.innerHeight - h - 8) : abaixo });
  }, [ancora, vista]);

  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) aoFechar(); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); if (vista !== "principal") setVista("principal"); else { aoFechar(); editor.view.focus(); } }
      // com o bloco escolhido: Delete exclui, Ctrl/⌘+D duplica (o menu fecha)
      if (editor.isEditable && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); aoFechar(); if (lote) { excluirFaixa(editor, lote); definirFaixa(editor, null); } else excluirBloco(editor, alvo.pos); return; }
      if (editor.isEditable && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); aoFechar(); if (lote) duplicarSelecionados(editor); else duplicarBloco(editor, alvo.pos); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const itens = Array.from(caixa.current?.querySelectorAll<HTMLElement>("button") ?? []);
        if (!itens.length) return;
        e.preventDefault();
        const i = itens.indexOf(document.activeElement as HTMLElement);
        itens[(i + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", fora, true);
    document.addEventListener("keydown", tecla, true);
    caixa.current?.querySelector<HTMLElement>("button")?.focus();
    return () => { document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); };
  }, [aoFechar, vista]);

  if (!no) return null;
  const fazer = (acao: () => void) => () => { aoFechar(); acao(); if (lote) definirFaixa(editor, null); };

  const copiarLink = async () => {
    const id = idDoBloco(editor, alvo.pos);
    if (!id) { toast("Não deu para criar o link deste bloco."); return; }
    try { await navigator.clipboard.writeText(linkDoBloco(paginaId, id)); toast("Link do bloco copiado."); } catch { toast("Não consegui copiar o link."); }
  };
  const pintar = (m: { cor?: NomeDaCor | null; fundo?: NomeDaCor | null }) => { if (lote) pintarFaixa(editor, lote, m); else pintarBloco(editor, alvo.pos, m); aoFechar(); editor.view.focus(); };

  const Item = ({ icone, texto, aoClicar, perigo, mais }: { icone: React.ReactNode; texto: string; aoClicar: () => void; perigo?: boolean; mais?: boolean }) => (
    <button type="button" role="menuitem" className={`an-menu__item an-menu__item--linha${perigo ? " is-perigo" : ""}`} onClick={aoClicar}>
      <span className="an-menu__icone" aria-hidden>{icone}</span>
      <span className="an-menu__texto"><b>{texto}</b></span>
      {mais && <CaretRight size={14} aria-hidden />}
    </button>
  );

  return createPortal(
    <div ref={caixa} className="an-menu an-menu--bloco" role="menu" aria-label="Menu do bloco" data-testid="menu-do-bloco" style={{ position: "fixed", left: lugar.left, top: lugar.top, zIndex: 1000 }}>
      {vista === "principal" && (
        <>
          <Item icone={<Trash size={18} />} texto={lote ? "Excluir blocos" : "Excluir"} perigo aoClicar={fazer(() => (lote ? excluirFaixa(editor, lote) : excluirBloco(editor, alvo.pos)))} />
          {(lote || podeDuplicar(no)) && <Item icone={<Copy size={18} />} texto={lote ? "Duplicar blocos" : "Duplicar"} aoClicar={fazer(() => { if (lote) { const n = duplicarFaixa(editor, lote); if (n) definirFaixa(editor, { a: n.i0, h: n.i1, pai: n.pai }); } else duplicarBloco(editor, alvo.pos); })} />}
          {!lote && podeMover(editor, alvo.pos, -1) && <Item icone={<ArrowUp size={18} />} texto="Mover para cima" aoClicar={fazer(() => moverBlocoPara(editor, alvo.pos, -1))} />}
          {!lote && podeMover(editor, alvo.pos, 1) && <Item icone={<ArrowDown size={18} />} texto="Mover para baixo" aoClicar={fazer(() => moverBlocoPara(editor, alvo.pos, 1))} />}
          {(lote || podeTransformar(no)) && <Item icone={<ArrowsLeftRight size={18} />} texto="Transformar em…" mais aoClicar={() => setVista("transformar")} />}
          {!lote && <Item icone={<LinkSimple size={18} />} texto="Copiar link do bloco" aoClicar={fazer(() => void copiarLink())} />}
          {(lote || podeTerCor(no)) && <Item icone={<Palette size={18} />} texto="Cor" mais aoClicar={() => setVista("cor")} />}
        </>
      )}
      {vista === "transformar" && (
        <>
          <p className="an-menu__titulo">Transformar em</p>
          {TIPOS_DO_MENU.map((t) => <Item key={t} icone={null} texto={NOME_DO_TIPO[t]} aoClicar={fazer(() => (lote ? transformarFaixa(editor, lote, t, criarSubpagina) : transformarBlocoEm(editor, alvo.pos, t, criarSubpagina)))} />)}
        </>
      )}
      {vista === "cor" && (
        <div className="an-cores">
          <p className="an-menu__titulo">Cor da letra</p>
          <div className="an-cores__grade">
            <button type="button" className="an-cor an-cor--padrao" aria-label="Sem cor" title="Padrão" onClick={() => pintar({ cor: null })}>A</button>
            {CORES.map((c) => <button key={c} type="button" className="an-cor" data-cor={c} aria-label={`Letra ${NOMES_DAS_CORES[c]}`} title={NOMES_DAS_CORES[c]} onClick={() => pintar({ cor: c })}>A</button>)}
          </div>
          <p className="an-menu__titulo">Cor do fundo</p>
          <div className="an-cores__grade">
            <button type="button" className="an-cor an-cor--padrao" aria-label="Sem fundo" title="Padrão" onClick={() => pintar({ fundo: null })} />
            {CORES.map((c) => <button key={c} type="button" className="an-cor an-cor--fundo" data-fundo={c} aria-label={`Fundo ${NOMES_DAS_CORES[c]}`} title={NOMES_DAS_CORES[c]} onClick={() => pintar({ fundo: c })} />)}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

export function AlcaDoBloco({ editor, papel, paginaId, criarSubpagina }: { editor: Editor; papel: RefObject<HTMLDivElement | null>; paginaId: string; criarSubpagina: (() => Promise<string | null>) | null }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [menu, setMenu] = useState<{ alvo: Alvo; ancora: DOMRect; lote?: Limites } | null>(null);
  const arrastando = useRef(false);
  const menuAberto = useRef(false);
  menuAberto.current = menu !== null;
  const quadro = useRef(0);
  /** celular: segurar a alça ~0,5 s levanta o bloco (como no Notion); um toque curto continua abrindo o menu */
  const segurar = useRef<{ tempo: number; x: number; y: number; id: number } | null>(null);
  const levantou = useRef(false);

  const achar = useCallback((evento: globalThis.MouseEvent) => {
    cancelAnimationFrame(quadro.current);
    const sobreAAlca = (evento.target as HTMLElement | null)?.closest?.(".an-alca-grupo");
    if (sobreAAlca) return;   // com o mouse na própria alça, o bloco não troca
    quadro.current = requestAnimationFrame(() => {
      const caixa = papel.current;
      if (!caixa || arrastando.current || menuAberto.current || !editor.isEditable) return;
      const { view } = editor;
      const dom = view.dom.getBoundingClientRect();
      // O x do mouse conta dentro do texto (para achar a coluna certa); na margem, onde fica a alça, vale a borda esquerda do texto: o bloco da 1ª coluna.
      const pos = blocoNaCoordenada(editor, evento.clientX >= dom.left && evento.clientX <= dom.right ? evento.clientX : dom.left + 4, evento.clientY);
      if (pos === null) return;
      const no = view.state.doc.nodeAt(pos), el = view.nodeDOM(pos);
      if (!no || !(el instanceof HTMLElement)) return;
      const eb = el.getBoundingClientRect(), cb = caixa.getBoundingClientRect();
      const topo = eb.top - cb.top;
      const $b = view.state.doc.resolve(pos);
      let noMeio = false;
      for (let d = $b.depth; d >= 1; d--) if ($b.node(d).type.name === "coluna") noMeio = true;   // dentro de uma coluna (mesmo item de lista)
      const esq = noMeio ? Math.max(0, eb.left - cb.left - 52) : undefined;   // dentro de coluna a alça fica junto do bloco
      setAlvo((antes) => (antes && antes.pos === pos && antes.topo === topo && antes.esq === esq ? antes : { pos, topo, esq }));
    });
  }, [editor, papel]);

  // Celular (sem mouse): a alça fica presa ao bloco onde está o cursor.
  const toque = typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches;
  useEffect(() => {
    if (!toque) return;
    let adiar = 0;
    const seguir = () => {
      const caixa = papel.current;
      window.clearTimeout(adiar);
      if (!caixa || menuAberto.current || !editor.isEditable) return;
      // sem foco (ex.: o teclado fechou): a alça some um instante depois, para um toque nela ainda valer
      if (!editor.isFocused) { adiar = window.setTimeout(() => { if (!menuAberto.current && !editor.isFocused) setAlvo(null); }, 500); return; }
      const pos = blocoDaSelecao(editor);
      const el = pos === null ? null : editor.view.nodeDOM(pos);
      if (pos === null || !(el instanceof HTMLElement)) { setAlvo(null); return; }
      const topo = el.getBoundingClientRect().top - caixa.getBoundingClientRect().top;
      setAlvo((antes) => (antes && antes.pos === pos && antes.topo === topo ? antes : { pos, topo }));
    };
    editor.on("selectionUpdate", seguir); editor.on("focus", seguir); editor.on("blur", seguir); editor.on("update", seguir);
    seguir();
    return () => { window.clearTimeout(adiar); editor.off("selectionUpdate", seguir); editor.off("focus", seguir); editor.off("blur", seguir); editor.off("update", seguir); };
  }, [editor, papel, toque]);

  useEffect(() => {
    const caixa = papel.current;
    if (!caixa || toque) return;
    const sair = () => { if (!arrastando.current && !menuAberto.current) setAlvo(null); };
    caixa.addEventListener("mousemove", achar);
    caixa.addEventListener("mouseleave", sair);
    return () => { cancelAnimationFrame(quadro.current); caixa.removeEventListener("mousemove", achar); caixa.removeEventListener("mouseleave", sair); };
  }, [achar, papel, toque]);

  // Se o texto mudou, a posição guardada pode estar velha: a alça some até o mouse mexer de novo.
  useEffect(() => {
    const aoMudar = () => { if (!toque && !menuAberto.current && !arrastando.current) setAlvo(null); };
    editor.on("update", aoMudar);
    return () => { editor.off("update", aoMudar); };
  }, [editor, toque]);

  const fecharMenu = useCallback(() => { setMenu(null); setAlvo(null); }, []);

  // Ctrl/⌘+/ : o menu em lote (ou do bloco do cursor) aparece junto do primeiro bloco selecionado.
  useEffect(() => {
    pedidosDeMenu.set(editor, () => {
      const l = limitesDe(editor.state);
      const el = l ? editor.view.nodeDOM(l.de) : null;
      if (!l || !(el instanceof HTMLElement)) return;
      const r = el.getBoundingClientRect();
      setMenu({ alvo: { pos: l.de, topo: 0 }, lote: l, ancora: new DOMRect(r.left, r.top, 24, Math.min(r.height, 28)) });
    });
    return () => { pedidosDeMenu.delete(editor); };
  }, [editor]);

  if (!alvo) return null;

  function abrirMenu(e: React.MouseEvent<HTMLElement>) {
    if (!alvo) return;
    const { view } = editor;
    if (!view.state.doc.nodeAt(alvo.pos)) return;
    const grupo = limitesDe(view.state);
    if (grupo && view.state.doc.resolve(alvo.pos).depth === 0 && alvo.pos >= grupo.de && alvo.pos < grupo.ate) { setMenu({ alvo, lote: grupo, ancora: e.currentTarget.getBoundingClientRect() }); return; }
    try { view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, alvo.pos))); } catch { /* bloco que não se seleciona: segue sem destaque */ }
    setMenu({ alvo, ancora: e.currentTarget.getBoundingClientRect() });
  }
  function maisUm() {
    if (!alvo) return;
    const dentro = inserirAbaixo(editor, alvo.pos);
    if (dentro === null) return;
    editor.chain().focus().insertContent("/").run();   // abre o menu "/" no bloco novo
    setAlvo(null);
  }

  return (
    <>
      <div className="an-alca-grupo" style={{ top: alvo.topo, left: alvo.esq }} data-testid="alca-do-grupo">
        {!toque && <button type="button" className="an-alca-bloco an-alca-bloco--mais" aria-label="Novo bloco abaixo" title="Clique para adicionar um bloco abaixo" data-testid="alca-mais" onClick={maisUm}><Plus size={16} weight="bold" aria-hidden /></button>}
        <span
          className="an-alca-bloco" draggable={!toque} role="button" tabIndex={0} aria-haspopup="menu" aria-label="Arrastar bloco ou abrir o menu" title="Arraste para mover · clique para o menu" data-testid="alca-do-bloco"
          onClick={(e) => { if (levantou.current) { e.preventDefault(); return; } abrirMenu(e); }}
          onMouseDown={(e) => { if (toque) e.preventDefault(); }}
          onContextMenu={(e) => { if (toque) e.preventDefault(); }}
          onPointerDown={(e) => {
            if (!toque || e.pointerType === "mouse" || !editor.isEditable) return;
            const alca = e.currentTarget, id = e.pointerId, x = e.clientX, y = e.clientY;
            levantou.current = false;
            const cancelar = () => { if (segurar.current) { window.clearTimeout(segurar.current.tempo); segurar.current = null; } window.removeEventListener("pointermove", mexeu); window.removeEventListener("pointerup", cancelar); window.removeEventListener("pointercancel", cancelar); };
            const mexeu = (ev: PointerEvent) => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 10) cancelar(); };
            window.addEventListener("pointermove", mexeu); window.addEventListener("pointerup", cancelar); window.addEventListener("pointercancel", cancelar);
            segurar.current = { x, y, id, tempo: window.setTimeout(() => {
              cancelar();
              const { view } = editor;
              if (!view.state.doc.nodeAt(alvo.pos)) return;
              const grupo = limitesDe(view.state);
              const noGrupo = grupo && alvo.pos >= grupo.de && alvo.pos < grupo.ate;
              const origem = noGrupo ? origemDeBlocos(view.state.doc, grupo.de, grupo.ate) : origemDeUmBloco(view.state.doc, alvo.pos);
              if (!origem) return;
              levantou.current = true; arrastando.current = true;
              navigator.vibrate?.(15);
              const el = view.nodeDOM(noGrupo ? grupo.de : alvo.pos);
              arrastarPorToque(editor, origem, el instanceof HTMLElement ? el : null, { x, y, id }, alca, () => { arrastando.current = false; setAlvo(null); window.setTimeout(() => { levantou.current = false; }, 400); });
            }, 500) };
          }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirMenu(e as unknown as React.MouseEvent<HTMLElement>); } }}
          onDragStart={(e) => {
            const { view } = editor;
            if (!view.state.doc.nodeAt(alvo.pos)) return;
            arrastando.current = true;
            // com blocos selecionados e a alça de um deles: leva TODOS os selecionados; senão, só o bloco da alça
            const grupo = limitesDe(view.state);
            const noGrupo = grupo && alvo.pos >= grupo.de && alvo.pos < grupo.ate;
            const origem = noGrupo ? origemDeBlocos(view.state.doc, grupo.de, grupo.ate) : origemDeUmBloco(view.state.doc, alvo.pos);
            if (!origem) { e.preventDefault(); return; }
            view.dragging = null;
            comecarArrasto(editor, origem);
            const el = view.nodeDOM(noGrupo ? grupo.de : alvo.pos);
            if (el instanceof HTMLElement) e.dataTransfer.setDragImage(el, 0, 0);
            e.dataTransfer.setData("text/plain", " ");
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragEnd={() => { arrastando.current = false; terminarArrasto(); setAlvo(null); }}
        ><DotsSixVertical size={16} weight="bold" aria-hidden /></span>
      </div>
      {menu && <MenuDoBloco editor={editor} alvo={menu.alvo} lote={menu.lote} ancora={menu.ancora} paginaId={paginaId} criarSubpagina={criarSubpagina} aoFechar={fecharMenu} />}
    </>
  );
}
