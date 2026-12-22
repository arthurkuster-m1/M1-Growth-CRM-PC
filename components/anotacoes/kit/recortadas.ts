/**
 * Subpáginas recortadas (Ctrl+X no cartão): ficam "no ar" por um tempo, sem ir para a lixeira. Se o cartão for colado noutra página, ela passa a ser a mãe
 * da subpágina (é uma mudança de lugar). Se ninguém colar, a subpágina continua onde estava e o cartão volta ao abrir a página de novo.
 */
import type { Fragment } from "@tiptap/pm/model";

const VALIDADE_MS = 60 * 60 * 1000;
const recortadas = new Map<string, number>();

export function anotarRecortadas(conteudo: Fragment, agora = Date.now()): void {
  conteudo.descendants((no) => {
    if (no.type.name === "subpagina" && typeof no.attrs.pageId === "string" && no.attrs.pageId) recortadas.set(no.attrs.pageId, agora);
  });
}
export const foiRecortada = (id: string, agora = Date.now()): boolean => { const t = recortadas.get(id); return t !== undefined && agora - t < VALIDADE_MS; };
export const esquecerRecortada = (id: string): void => { recortadas.delete(id); };
export const limparRecortadas = (): void => recortadas.clear();
