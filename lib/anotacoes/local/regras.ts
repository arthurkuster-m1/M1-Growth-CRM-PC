/** Regras puras do "primeiro no aparelho": impressão digital, mescla com o servidor, ordem de envio. */
import { lerDocumento } from "@/lib/anotacoes/documento";
import {
  PROFUNDIDADE_MAXIMA,
  profundidadeDaNota,
  type ResumoDaNota,
} from "@/lib/anotacoes/paginas";

import { CAMPOS_META, type CampoMeta, type PaginaLocal } from "./tipos";

/** O banco devolve as chaves em outra ordem: a comparação não pode depender disso. */
const emOrdem = (_chave: string, v: unknown) =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
    : v;

/** Impressão digital rápida (cyrb53) de um conteúdo: o texto do servidor é o que tínhamos? */
export function hashDoDocumento(valor: unknown): string {
  const s = JSON.stringify(lerDocumento(valor), emOrdem);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${s.length}:${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}

export const mesmoValor = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

export const estaSujaPagina = (p: PaginaLocal): boolean =>
  p.novo || p.sujo.length > 0 || p.sujoBlocos;

/**
 * Traz para a página do aparelho o que o servidor tem. O que mudamos aqui e ainda não enviamos fica
 * como está. A `rev` só avança se o CONTEÚDO daqui não foi mexido: se foi, ela fica na antiga de
 * propósito, para o envio notar que o servidor mudou e resolver em vez de passar por cima.
 */
export function mesclarComServidor(local: PaginaLocal, srv: ResumoDaNota): PaginaLocal {
  const novo: PaginaLocal = { ...local, updated_at: srv.updated_at, kind: srv.kind };
  for (const c of CAMPOS_META) {
    if (!local.sujo.includes(c)) (novo as unknown as Record<string, unknown>)[c] = srv[c];
  }
  return novo;
}

export const deLinhaDoServidor = (srv: ResumoDaNota): PaginaLocal => ({
  ...srv,
  rev: srv.updated_at,
  novo: false,
  sujo: [],
  sujoBlocos: false,
});

/** Depois de enviar: só limpa o "sujo" dos campos que continuam com o valor que foi enviado. */
export function semOsCamposEnviados(
  p: PaginaLocal,
  enviados: Partial<Record<CampoMeta, unknown>>,
): CampoMeta[] {
  return p.sujo.filter((c) => !(c in enviados) || !mesmoValor(p[c], enviados[c]));
}

/** "Título (conflito 16/11 14:32)". */
export function nomeDaCopiaDeConflito(titulo: string, agora: Date): string {
  const d = (n: number) => String(n).padStart(2, "0");
  return `${titulo.trim() || "Sem título"} (conflito ${d(agora.getDate())}/${d(agora.getMonth() + 1)} ${d(agora.getHours())}:${d(agora.getMinutes())})`.slice(
    0,
    200,
  );
}

/** As mães antes das filhas (a filha precisa que a mãe já exista no servidor). */
export function porProfundidade(
  paginas: readonly PaginaLocal[],
  todas: readonly ResumoDaNota[],
): PaginaLocal[] {
  const nivel = (p: PaginaLocal) => Math.min(PROFUNDIDADE_MAXIMA, profundidadeDaNota(todas, p.id));
  return [...paginas].sort((a, b) => nivel(a) - nivel(b));
}
