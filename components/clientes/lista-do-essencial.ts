/**
 * A lista de clientes do plano ESSENCIAL: a mesma tabela da lista única, só com as colunas que um
 * pequeno negócio usa. Funil, etapa, cadência, campanha e anúncio não existem para ele.
 */

/** À vista de fábrica, nesta ordem. */
export const COLUNAS_DO_ESSENCIAL: readonly string[] = [
  "nome",
  "telefone",
  "whatsapp",
  "inbox",
  "ultima-visita",
  "proximo-horario",
  "visitas",
  "ltv",
  "ltv-previsto",
  "tags",
];

/** Ficam no menu de colunas, a um clique. */
const A_UM_CLIQUE: ReadonlySet<string> = new Set([
  "email",
  "responsavel",
  "entrou",
  "primeira-compra",
  "ultimo-pagamento",
  "proximo-pagamento",
  "vendas",
]);

/** A coluna (ou o filtro) existe no Essencial? Os campos criados pela empresa (`cf:`) sempre existem. */
export const ehDoEssencial = (id: string): boolean =>
  COLUNAS_DO_ESSENCIAL.includes(id) || A_UM_CLIQUE.has(id) || id.startsWith("cf:");

/** Os nomes de quem tem um pequeno negócio, no lugar dos do CRM completo. */
export const NOMES_NO_ESSENCIAL: Readonly<Record<string, string>> = {
  ltv: "Já gastou",
  "ltv-previsto": "Falta pagar",
  vendas: "Compras pagas",
};
