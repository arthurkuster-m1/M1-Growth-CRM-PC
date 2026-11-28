/**
 * A TRAVA DA FASE 0 — regras puras. Quando a empresa está marcada como "exigida" e ainda não
 * respondeu as perguntas obrigatórias, a pessoa que administra é levada à Fase 0 em vez de ver o
 * app inteiro. É APRESENTAÇÃO: nunca nega API nem ação, e sempre deixa um caminho de volta (a própria
 * Fase 0 e as portas essenciais). O menu e o resto do app não são alterados.
 */

/** Para onde a trava leva: a aba das perguntas iniciais do Guia. */
export const CAMINHO_DA_FASE0 = "/app/guia?aba=fase0";

/** Portas que continuam abertas na trava: a Fase 0 (o Guia) e o que a pessoa precisa para não se trancar. */
const PREFIXOS_LIBERADOS = [
  "/app/guia",
  "/app/settings/profile",
  "/app/settings/security",
  "/app/settings/tenant",
  "/app/team",
] as const;

/** O caminho continua acessível com a trava ligada? Compara por segmento (`/app/guias` não vale). */
export function rotaLiberadaNaTrava(pathname: string): boolean {
  const caminho = pathname.split("?")[0] ?? "";
  return PREFIXOS_LIBERADOS.some((p) => caminho === p || caminho.startsWith(`${p}/`));
}

export interface EstadoDaTrava {
  disponivel: boolean;
  exigida: boolean;
  liberadoEm: string | null;
}

/**
 * A trava vale quando a tabela existe, a empresa a exigiu e ainda não foi liberada. Sem dado (ainda
 * carregando, erro, migration 0708 ausente) NÃO trava: na dúvida, o app abre.
 */
export function travaAtiva(e: EstadoDaTrava | null | undefined): boolean {
  return !!e && e.disponivel && e.exigida && e.liberadoEm === null;
}
