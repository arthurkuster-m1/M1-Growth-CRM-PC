/**
 * As áreas marcadas "EM BREVE" no menu (decisão do Arthur, 03/11/2026): ainda não fazem parte do que a
 * operação usa hoje. A marca é só de apresentação (um selo no menu e uma faixa na página); a página
 * continua abrindo. Agente de IA saiu da lista em 22/12/2026 e Automações, em
 * 23/12/2026. "Meu site" entrou em 28/12/2026: a página da empresa é a fase 4 do plano Essencial.
 */
export const ROTAS_EM_BREVE: readonly string[] = ["/app/site"];

export function ehEmBreve(href: string): boolean {
  const puro = href.split(/[?#]/)[0] ?? href;
  return ROTAS_EM_BREVE.some((r) => puro === r);
}
