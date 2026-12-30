import type { KeyboardEvent } from "react";

/**
 * A lista de opções de uma célula, pelo teclado: abre na opção ATUAL (marcada com `data-atual`), as
 * setas andam e Enter escolhe. Sem opção atual, nada começa escolhido: um Enter a mais só fecha a
 * lista, em vez de trocar o valor pela primeira opção.
 */
export function focarOpcaoAtual(e: Event) {
  const lista = e.currentTarget as HTMLElement | null;
  if (!lista) return;
  e.preventDefault();
  const atual = lista.querySelector<HTMLElement>("[data-atual='true']");
  (atual ?? lista).focus({ preventScroll: true });
  atual?.scrollIntoView?.({ block: "nearest" });
}

export function andarNaLista(e: KeyboardEvent<HTMLElement>, fechar: () => void) {
  const alvo = e.target as HTMLElement;
  if (alvo.closest("input, textarea, select")) return;
  // Enter sem ter andado: a opção continua a mesma, e nada é gravado.
  if (e.key === "Enter" && (alvo === e.currentTarget || alvo.dataset.atual === "true")) {
    e.preventDefault();
    fechar();
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const itens = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")];
  if (itens.length === 0) return;
  e.preventDefault();
  const aqui = itens.indexOf(alvo);
  const ultimo = itens.length - 1;
  const proximo =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? ultimo
        : e.key === "ArrowDown"
          ? Math.min(ultimo, aqui + 1)
          : aqui < 0
            ? ultimo
            : Math.max(0, aqui - 1);
  itens[proximo]!.focus({ preventScroll: true });
  itens[proximo]!.scrollIntoView?.({ block: "nearest" });
}
