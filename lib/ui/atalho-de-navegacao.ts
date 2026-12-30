/**
 * O ATALHO de ir para o próximo e voltar ao anterior, igual na ficha do cliente e no Modo
 * prospecção: Alt+J avança, Alt+K volta. Com Alt ele vale até com o cursor num campo, e nenhum
 * navegador usa as duas. Lê a posição da tecla (`code`): no Mac, Option+J digitaria outro sinal.
 */
export const ATALHO_PROXIMO = "Alt+J";
export const ATALHO_ANTERIOR = "Alt+K";

export function direcaoDoAtalho(
  e: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "code">,
): 1 | -1 | 0 {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return 0;
  return e.code === "KeyJ" ? 1 : e.code === "KeyK" ? -1 : 0;
}
