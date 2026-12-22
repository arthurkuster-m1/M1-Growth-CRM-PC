"use client";

/**
 * A BARRA ACIMA DO TECLADO (celular): sem mouse e sem atalhos de teclado, o que o Notion faz com Ctrl+Shift+número, Tab e Ctrl+Z fica em botões que sobem junto com o teclado:
 * novo bloco (+, já com o menu "/"), transformar o bloco atual, recuar, avançar, desfazer, refazer e fechar o teclado.
 */
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowArcLeft, ArrowArcRight, KeyboardIcon, Plus, TextIndent, TextOutdent, TextT } from "@/lib/ui/icons";
import { NOME_DO_TIPO, type TipoDeBloco } from "./atalhos";
import { blocoDaSelecao, inserirAbaixo } from "./operacoes";
import { podeRecuarBloco, recuarBloco } from "./recuo";
import { transformarBloco } from "./teclado";

const TIPOS: TipoDeBloco[] = ["texto", "h1", "h2", "h3", "tarefas", "marcadores", "numerada", "toggle", "toggle-h1", "toggle-h2", "toggle-h3", "codigo"];

/** Onde (a partir do topo da tela) a barra começa para o fundo dela encostar no fundo da área visível, isto é, no teclado. */
export const posicaoDaBarra = (vv: { offsetTop: number; height: number }, alturaDaBarra: number) => Math.round(vv.offsetTop + vv.height - alturaDaBarra);

export const ehCelular = () => typeof window !== "undefined" && !!window.matchMedia?.("(hover: none)").matches;

export function BarraDoTeclado({ editor, criarSubpagina }: { editor: Editor; criarSubpagina: () => Promise<string | null> }) {
  const foco = useEditorState({ editor, selector: ({ editor: ed }) => ({ focado: ed.isFocused, pode: ed.can().undo(), refaz: ed.can().redo(), avanca: podeRecuarBloco(ed, false), volta: podeRecuarBloco(ed, true) }) });
  const [painel, setPainel] = useState(false);
  const barra = useRef<HTMLDivElement>(null);
  const visivel = foco.focado && editor.isEditable;
  const [lugar, setLugar] = useState<{ topo: number; teclado: boolean } | null>(null);

  // Fica COLADA no teclado e PARADA. Duas situações:
  //  · O navegador encurta a página quando o teclado abre (`interactive-widget=resizes-content`, no index.html; Chrome do Android): a barra é só `fixed; bottom: 0`, sem JavaScript, e não se mexe ao arrastar a tela.
  //  · O teclado fica POR CIMA da página (iPhone e navegadores antigos): aí a barra segue o fundo da área visível (fixed + translateY, sem depender de `innerHeight`).
  useLayoutEffect(() => {
    const vv = window.visualViewport, el = barra.current;
    if (!visivel || !el) return;
    if (!vv) { setLugar(null); return; }
    let quadro = 0;
    const ajusta = () => {
      quadro = 0;
      const porCima = window.innerHeight - (vv.height + vv.offsetTop) > 80;   // a página não encolheu: o teclado está por cima dela
      if (!porCima) { setLugar(null); return; }
      const topo = posicaoDaBarra(vv, el.offsetHeight);
      setLugar((a) => (a && a.topo === topo ? a : { topo, teclado: true }));
    };
    const agenda = () => { if (!quadro) quadro = requestAnimationFrame(ajusta); };   // um ajuste por quadro
    ajusta();
    vv.addEventListener("resize", agenda); vv.addEventListener("scroll", agenda); window.addEventListener("resize", agenda);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(agenda) : null; ro?.observe(el);
    return () => { if (quadro) cancelAnimationFrame(quadro); ro?.disconnect(); vv.removeEventListener("resize", agenda); vv.removeEventListener("scroll", agenda); window.removeEventListener("resize", agenda); };
  }, [visivel, painel]);
  useEffect(() => { if (!foco.focado) setPainel(false); }, [foco.focado]);

  if (!foco.focado || !editor.isEditable) return null;
  const sem = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();   // tocar nos botões não tira o foco (o teclado não fecha)
  const botao = (rotulo: string, aoClicar: () => void, icone: React.ReactNode, ativo = false, desligado = false) => (
    <button type="button" className={`an-teclado__botao${ativo ? " is-ativo" : ""}`} aria-label={rotulo} aria-pressed={ativo || undefined} disabled={desligado} onPointerDown={sem} onMouseDown={sem} onClick={aoClicar}>{icone}</button>
  );
  const recuar = (fora: boolean) => recuarBloco(editor, fora);   // o mesmo do Tab / Shift+Tab: listas, tarefas e toggles
  const maisUm = () => { const pos = blocoDaSelecao(editor); if (pos === null) return; if (inserirAbaixo(editor, pos) !== null) editor.chain().focus().insertContent("/").run(); };

  // Direto no <body>: dentro da página, um contêiner com `transform` vira o ponto de referência do `fixed` e a barra sai do lugar (afundava atrás do teclado).
  return createPortal(
    <div ref={barra} className="an-teclado" style={lugar ? { top: 0, bottom: "auto", transform: `translateY(${lugar.topo}px)`, ...(lugar.teclado ? { paddingBottom: 0 } : {}) } : { bottom: 0 }} role="toolbar" aria-label="Edição" data-testid="barra-do-teclado">
      {painel && (
        <div className="an-teclado__tipos" role="menu" aria-label="Transformar em" data-testid="teclado-tipos">
          {TIPOS.map((t) => <button key={t} type="button" role="menuitem" onPointerDown={sem} onMouseDown={sem} onClick={() => { transformarBloco(editor, t, criarSubpagina); setPainel(false); }}>{NOME_DO_TIPO[t]}</button>)}
        </div>
      )}
      <div className="an-teclado__linha">
        {botao("Novo bloco abaixo", maisUm, <Plus size={20} weight="bold" aria-hidden />)}
        {botao("Transformar o bloco em…", () => setPainel((v) => !v), <TextT size={20} aria-hidden />, painel)}
        {botao("Tirar um nível (voltar)", () => { recuar(true); }, <TextOutdent size={20} aria-hidden />, false, !foco.volta)}
        {botao("Pôr um nível (avançar)", () => { recuar(false); }, <TextIndent size={20} aria-hidden />, false, !foco.avanca)}
        {botao("Desfazer", () => { editor.chain().focus().undo().run(); }, <ArrowArcLeft size={20} aria-hidden />, false, !foco.pode)}
        {botao("Refazer", () => { editor.chain().focus().redo().run(); }, <ArrowArcRight size={20} aria-hidden />, false, !foco.refaz)}
        {botao("Fechar o teclado", () => editor.commands.blur(), <KeyboardIcon size={20} aria-hidden />)}
      </div>
    </div>,
    document.body,
  );
}
