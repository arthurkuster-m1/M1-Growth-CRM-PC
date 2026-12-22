export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

/** Centavos → "R$ 1.234,56". Dinheiro no app é sempre inteiro em centavos. */
export const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O atalho padrão de "salvar e fechar" (pop-up, entrada, folha): Ctrl+Enter (⌘+Enter no Mac). Enter e Shift+Enter não salvam. */
export function ehCtrlEnter(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}): boolean {
  return e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
}
