import type { VisaoDeFabrica } from "@/hooks/motor/useVisoesDaTela";

/** Todas as colunas da tabela de clientes, na ordem de fábrica. */
export const COLUNAS_DOS_CLIENTES = [
  "cliente",
  "status",
  "tipo",
  "a_receber",
  "vencido",
  "recebido",
  "ltv",
  "meses_ativos",
  "ticket_mensal",
  "mrr",
  "proxima",
  "ultimo_pagamento",
  "valor_da_proxima",
  "dias_de_atraso",
  "pagas",
  "pagas_em_dia",
  "ltv_previsto",
  "contrato_ate",
  "compras",
  "valor_por_compra",
  "dias_sem_pagar",
  "volta_a_cada",
  "retorno_esperado",
  "proximo_agendamento",
  "cliente_desde",
  "vendas",
  "forma",
  "telefone",
  "etiquetas",
  "origem",
  "responsavel",
] as const;
export type ColunaDosClientes = (typeof COLUNAS_DOS_CLIENTES)[number];

/** Só estas aparecem, nesta ordem; as outras ficam a um clique, em "Configurar visualização". */
const so = (ids: readonly ColunaDosClientes[]) => ({
  ordem: [...ids, ...COLUNAS_DOS_CLIENTES.filter((id) => !ids.includes(id))],
  visiveis: Object.fromEntries(COLUNAS_DOS_CLIENTES.map((id) => [id, ids.includes(id)])),
});

/**
 * As abas prontas. "Mensalidades" serve a quem vive de contrato (a agência); "Retorno", a quem atende
 * o mesmo cliente várias vezes sem mensalidade (clínica, barbearia, veterinária, dentista).
 */
export const VISOES_DOS_CLIENTES: readonly VisaoDeFabrica[] = [
  {
    id: "todos",
    nome: "Todos",
    descricao: "Todos os clientes, com quem deve primeiro.",
    config: so(COLUNAS_DOS_CLIENTES.slice(0, 12)),
  },
  {
    id: "cobranca",
    nome: "Cobrança",
    descricao: "Quem está com parcela vencida, do atraso maior para o menor.",
    config: {
      ...so([
        "cliente",
        "vencido",
        "dias_de_atraso",
        "telefone",
        "tipo",
        "a_receber",
        "pagas_em_dia",
        "ltv",
        "ultimo_pagamento",
        "responsavel",
      ]),
      filtros: [{ campo: "status", operador: "e", valor: ["atrasado"] }],
      ordenacao: [{ campo: "dias_de_atraso", direcao: "desc" }],
    },
  },
  {
    id: "mensalidades",
    nome: "Mensalidades",
    descricao: "Contratos e mensalidades em vigor: quanto somam por mês e quando acabam.",
    config: {
      ...so([
        "cliente",
        "status",
        "tipo",
        "mrr",
        "meses_ativos",
        "ticket_mensal",
        "ltv",
        "proxima",
        "pagas",
        "contrato_ate",
        "vencido",
        "pagas_em_dia",
      ]),
      // Um valor por filtro: é como o painel de filtros os mostra e deixa editar.
      filtros: [
        { campo: "tipo", operador: "nao_e", valor: ["avulso"] },
        { campo: "tipo", operador: "nao_e", valor: ["encerrado"] },
      ],
      ordenacao: [{ campo: "mrr", direcao: "desc" }],
    },
  },
  {
    id: "retorno",
    nome: "Retorno",
    descricao:
      "Quem compra sem mensalidade: de quanto em quanto tempo volta e quem já devia ter voltado.",
    config: {
      ...so([
        "cliente",
        "status",
        "ultimo_pagamento",
        "dias_sem_pagar",
        "volta_a_cada",
        "retorno_esperado",
        "proximo_agendamento",
        "compras",
        "valor_por_compra",
        "ltv",
        "telefone",
      ]),
      filtros: [
        { campo: "tipo", operador: "nao_e", valor: ["contrato"] },
        { campo: "tipo", operador: "nao_e", valor: ["mensalidade"] },
      ],
      ordenacao: [{ campo: "retorno_esperado", direcao: "asc" }],
    },
  },
];

export const VISOES_DAS_PARCELAS: readonly VisaoDeFabrica[] = [
  {
    id: "todas",
    nome: "Todas",
    descricao: "Todas as parcelas, pela data.",
    config: { ordenacao: [{ campo: "data", direcao: "asc" }] },
  },
  {
    id: "em-aberto",
    nome: "Em aberto",
    descricao: "O que venceu e o que ainda vai vencer, o mais antigo primeiro.",
    config: {
      filtros: [
        { campo: "parcelas", operador: "nao_contem", valor: ["recebida"] },
        { campo: "parcelas", operador: "nao_contem", valor: ["cancelada"] },
      ],
      ordenacao: [{ campo: "data", direcao: "asc" }],
    },
  },
  {
    id: "pagas",
    nome: "Pagas",
    descricao: "O que já entrou, o mais recente primeiro.",
    config: {
      filtros: [{ campo: "parcelas", operador: "contem", valor: ["recebida"] }],
      ordenacao: [{ campo: "data", direcao: "desc" }],
    },
  },
];
