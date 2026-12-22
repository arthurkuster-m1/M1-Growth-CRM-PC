"use client";

import type { Editor } from "@tiptap/core";
import { useEffect } from "react";

/** O que o editor abre solto no <body>: menus, janelinha de cores, imagem em tela cheia, perguntas. */
const SOLTOS =
  ".an-menu-flutuante, .an-menu, .an-cor-janela, .an-lightbox, .an-colar, .an-botao-lapis, .an-teclado, .an-aviso";
/** Destes, os que o Esc fecha antes de fechar a janela onde o editor está. */
const FECHAM_COM_ESC =
  ".an-menu-flutuante, .an-menu, .an-cor-janela, .an-lightbox, .an-colar, .an-aviso, .an-localizar";

const ehSolto = (alvo: unknown): boolean =>
  alvo instanceof Element && alvo.closest(SOLTOS) !== null;

/**
 * O EDITOR DENTRO DE UMA JANELA (gaveta ou pop-up do Radix). A janela trava tudo o que está fora dela, e
 * os menus do editor nascem fora: clicar neles a fecharia, o Esc fecharia a janela em vez do menu, e nem
 * dava para rolar o menu ou escrever nele. Passe o que isto devolve para o `SheetContent`/`DialogContent`.
 * (O clique em si volta a valer por CSS: `body[data-scroll-locked]`, em `app/anotacoes-editor.css`.)
 */
export function useEditorNaJanela(aberta: boolean) {
  useEffect(() => {
    if (!aberta) return;
    // Na captura da `window`, antes de quem trava a rolagem e o foco (que escutam no `document`).
    const rolagem = (e: Event) => ehSolto(e.target) && e.stopPropagation();
    const foco = (e: FocusEvent) =>
      (ehSolto(e.target) || ehSolto(e.relatedTarget)) && e.stopPropagation();
    const captura = { capture: true, passive: true };
    window.addEventListener("wheel", rolagem, captura);
    window.addEventListener("touchmove", rolagem, captura);
    window.addEventListener("focusin", foco, true);
    window.addEventListener("focusout", foco, true);
    return () => {
      window.removeEventListener("wheel", rolagem, captura);
      window.removeEventListener("touchmove", rolagem, captura);
      window.removeEventListener("focusin", foco, true);
      window.removeEventListener("focusout", foco, true);
    };
  }, [aberta]);

  return {
    onInteractOutside: (e: Event) => {
      if (ehSolto(e.target)) e.preventDefault();
    },
    onEscapeKeyDown: (e: KeyboardEvent) => {
      if (!document.querySelector(FECHAM_COM_ESC)) return;
      e.preventDefault();
      // O editor ignora uma tecla já tratada: o Esc do menu "/" é entregue a ele direto.
      const editor = (document.activeElement as (Element & { editor?: Editor }) | null)?.editor;
      const view = editor?.view;
      view?.someProp("handleKeyDown", (tratar) => tratar(view, e) || undefined);
    },
  };
}
