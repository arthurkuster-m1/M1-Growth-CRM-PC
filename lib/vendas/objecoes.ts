/**
 * OS TIPOS DE OBJEÇÃO. Uma lista só para o app inteiro: hoje as conversas de validação do Guia; depois, o banco
 * de objeções da área de Vendas (`docs/PLANO-VENDAS-M1.md`). O `id` vai para o banco: não se troca.
 */
export const TIPOS_DE_OBJECAO = [
  { id: "preco", rotulo: "Preço" },
  { id: "confianca", rotulo: "Confiança" },
  { id: "tempo", rotulo: "Falta de tempo" },
  { id: "prioridade", rotulo: "Não é prioridade" },
  { id: "ja_tem", rotulo: "Já tem quem faça" },
  { id: "decisor", rotulo: "Precisa falar com alguém" },
  { id: "outra", rotulo: "Outra" },
] as const;
export type TipoDeObjecao = (typeof TIPOS_DE_OBJECAO)[number]["id"];
export const IDS_DAS_OBJECOES = TIPOS_DE_OBJECAO.map((o) => o.id) as [
  TipoDeObjecao,
  ...TipoDeObjecao[],
];
export const rotuloDaObjecao = (id: TipoDeObjecao): string =>
  TIPOS_DE_OBJECAO.find((o) => o.id === id)!.rotulo;
