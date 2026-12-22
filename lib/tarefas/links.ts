/** Acha os endereços dentro de um texto puro, para virarem links no editor. */

export type Segmento = { tipo: "texto"; valor: string } | { tipo: "link"; valor: string };

const REGRA_DE_LINK = /https?:\/\/[^\s<>"']+/gi;

/** Tira do fim do link a pontuação da frase ("veja https://x.com/a.") e o ")" que não abriu. */
function aparar(url: string): { link: string; resto: string } {
  let link = url;
  for (;;) {
    const ultimo = link.at(-1);
    if (!ultimo) break;
    if (".,;:!?]}".includes(ultimo) || (ultimo === ")" && !link.includes("("))) {
      link = link.slice(0, -1);
      continue;
    }
    break;
  }
  return { link, resto: url.slice(link.length) };
}

/** Parte o texto em pedaços de texto e de link, na ordem em que aparecem. */
export function partirEmLinks(texto: string): Segmento[] {
  const saida: Segmento[] = [];
  let cursor = 0;
  for (const achado of texto.matchAll(REGRA_DE_LINK)) {
    const inicio = achado.index ?? 0;
    const { link } = aparar(achado[0]);
    // "https://" sozinho (sem endereço depois) não é link.
    if (!/^https?:\/\/[^/\s]+/i.test(link)) continue;
    if (inicio > cursor) saida.push({ tipo: "texto", valor: texto.slice(cursor, inicio) });
    saida.push({ tipo: "link", valor: link });
    cursor = inicio + link.length;
  }
  if (cursor < texto.length) saida.push({ tipo: "texto", valor: texto.slice(cursor) });
  return saida;
}
