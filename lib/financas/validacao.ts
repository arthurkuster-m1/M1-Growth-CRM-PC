import { z } from "zod";

/** Os formatos que a API das Finanças aceita — os mesmos que o cálculo (`lib/financas/*.ts`) usa. */
export const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
export const mesIso = z.string().regex(/^\d{4}-\d{2}$/, "Mês inválido.");
export const diaUmIso = z.string().regex(/^\d{4}-\d{2}-01$/, "Mês da fatura inválido.");
const centavos = z.number().int().min(1).max(1_000_000_000_000);

const campos = {
  data: dataIso,
  valor_cents: centavos,
  tipo: z.enum(["entrada", "saida", "transferencia"]),
  status: z.enum(["pendente", "pago", "cancelado"]),
  nota: z.string().trim().max(500).nullish(),
  category_id: z.string().uuid().nullish(),
  account_id: z.string().uuid().nullish(),
  account_destino_id: z.string().uuid().nullish(),
  fatura_mes: diaUmIso.nullish(),
  parcela_atual: z.number().int().min(1).max(60).nullish(),
  parcela_total: z.number().int().min(2).max(60).nullish(),
  /** De quem é a entrada (um contato do CRM). O banco confere se é da mesma empresa. */
  contact_id: z.string().uuid().nullish(),
} as const;

/** Um lançamento novo. `organization_id`, `origem` e `created_by` NUNCA vêm do corpo. */
export const novoLancamentoSchema = z
  .object({ ...campos, status: campos.status.default("pago") })
  .strict();

/** Mudança parcial de um lançamento (o banco confere a coerência da linha inteira no fim). */
export const mudancaDeLancamentoSchema = z.object(campos).partial().strict();

export const MAXIMO_POR_REQUISICAO = 120;
export const criarLancamentosSchema = z.object({
  lancamentos: z.array(novoLancamentoSchema).min(1).max(MAXIMO_POR_REQUISICAO),
});

const tipoConta = z.enum(["corrente", "investida", "emprestada", "bem", "cartao"]);
const dia = z.number().int().min(1).max(31).nullable();
const contaCampos = {
  nome: z.string().trim().min(1).max(80),
  tipo: tipoConta,
  ativa: z.boolean(),
  ordem: z.number().int().min(0).max(32000),
  rendimento_pct: z.number().gt(0).max(1000).nullable(),
  rendimento_base: z.enum(["ano", "cdi"]).nullable(),
  dia_fechamento: dia,
  dia_vencimento: dia,
  conta_pagamento_id: z.string().uuid().nullable(),
};
export const novaContaSchema = z
  .object(contaCampos)
  .partial()
  .required({ nome: true, tipo: true })
  .strict();
export const mudancaDeContaSchema = z.object(contaCampos).partial().strict();

const categoriaCampos = {
  nome: z.string().trim().min(1).max(80),
  tipo: z.enum(["entrada", "saida"]),
  group_id: z.string().uuid().nullable(),
  cor: z.number().int().min(1).max(10).nullable(),
  ativa: z.boolean(),
  ordem: z.number().int().min(0).max(1_000_000),
  /** Meta de ganho do mês (categoria de entrada); o único orçamento de gastos é o teto do mês. */
  orcamento_mensal_cents: z.number().int().min(0).max(1_000_000_000_000),
};
export const novaCategoriaSchema = z
  .object(categoriaCampos)
  .partial()
  .required({ nome: true, tipo: true })
  .strict();
export const mudancaDeCategoriaSchema = z.object(categoriaCampos).partial().strict();

const grupoCampos = {
  nome: z.string().trim().min(1).max(80),
  tipo: z.enum(["entrada", "saida"]),
  ordem: z.number().int().min(0).max(1_000_000),
};
export const novoGrupoSchema = z.object(grupoCampos).partial().required({ nome: true }).strict();
export const mudancaDeGrupoSchema = z.object(grupoCampos).partial().strict();

/** Teto e meta padrão, conta das vendas, e a exceção de UM mês (valor nulo = volta ao padrão). */
export const configSchema = z
  .object({
    teto_padrao_cents: z.number().int().min(0).max(1_000_000_000_000),
    meta_padrao_cents: z.number().int().min(0).max(1_000_000_000_000),
    conta_vendas_id: z.string().uuid().nullable(),
    conta_meta_id: z.string().uuid().nullable(),
    teto_do_mes: z.object({
      mes: mesIso,
      valor_cents: z.number().int().min(0).max(1_000_000_000_000).nullable(),
    }),
    meta_do_mes: z.object({
      mes: mesIso,
      valor_cents: z.number().int().min(0).max(1_000_000_000_000).nullable(),
    }),
  })
  .partial()
  .strict();

export const aberturaSchema = z
  .object({
    conta: z.string().uuid(),
    mes: mesIso,
    saldo_cents: z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000).nullable(),
  })
  .strict();

/** Conferência de saldo: o que o banco diz × o que o app calcula; a diferença vira rendimento, ajuste ou só registro. */
export const conferenciaSchema = z
  .object({
    conta: z.string().uuid(),
    data: dataIso,
    saldo_sistema_cents: z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000),
    saldo_real_cents: z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000),
    destino: z.enum(["rendimento", "ajuste", "ignorar"]),
    nota: z.string().trim().max(500).nullish(),
  })
  .strict();

/** Conferência de fatura: o total que o banco diz; valor nulo remove a conferência do mês. */
export const conferenciaDeFaturaSchema = z
  .object({
    conta: z.string().uuid(),
    mes: mesIso,
    total_banco_cents: z.number().int().min(0).max(1_000_000_000_000).nullable(),
  })
  .strict();

/** Importação em massa: lançamentos já com a impressão digital (SHA-256 da linha), para não duplicar ao reimportar. */
export const importarLancamentosSchema = z.object({
  lancamentos: z
    .array(
      z
        .object({
          ...campos,
          status: campos.status.default("pago"),
          import_hash: z.string().regex(/^[0-9a-f]{64}$/, "Impressão digital inválida."),
        })
        .strict(),
    )
    .min(1)
    .max(500),
});

/** Lançamento recorrente: `inicio_mes` é o primeiro mês em que vale ("AAAA-MM"). */
const recorrenteCampos = {
  descricao: z.string().trim().min(1).max(120),
  valor_cents: centavos,
  tipo: z.enum(["entrada", "saida"]),
  category_id: z.string().uuid().nullable(),
  account_id: z.string().uuid().nullable(),
  dia_do_mes: z.number().int().min(1).max(31),
  ativo: z.boolean(),
  inicio_mes: mesIso,
};
export const recorrenteSchema = z.object(recorrenteCampos).strict();

/** Reserva de gasto: precisa de uma conta ou de categorias que abatam (senão qualquer gasto a consumiria). */
export const reservaSchema = z
  .object({
    nome: z.string().trim().min(1).max(60),
    valor_cents: centavos,
    category_id: z.string().uuid().nullable(),
    categorias_abatem: z.array(z.string().uuid()).max(200),
    account_id: z.string().uuid().nullable(),
    ativa: z.boolean(),
  })
  .strict()
  .refine((r) => r.account_id !== null || r.categorias_abatem.length > 0, {
    message: "Escolha a conta ou as categorias que abatem.",
  });

const valorOuZero = z.number().int().min(0).max(1_000_000_000_000);
/** Orçamento por categoria: em meses soltos, no ano inteiro, ou o ajuste de um mês (o modo anual redistribui). Zero tira. */
export const orcamentoCategoriaSchema = z.discriminatedUnion("acao", [
  z
    .object({
      acao: z.literal("meses"),
      categoria: z.string().uuid(),
      meses: z.array(mesIso).min(1).max(24),
      valor_cents: valorOuZero,
    })
    .strict(),
  z
    .object({
      acao: z.literal("ano"),
      categoria: z.string().uuid(),
      ano: z.number().int().min(2000).max(2100),
      modo: z.enum(["anual", "mensal"]),
      valor_cents: valorOuZero,
    })
    .strict(),
  z
    .object({
      acao: z.literal("ajustar_mes"),
      categoria: z.string().uuid(),
      mes: mesIso,
      valor_cents: valorOuZero,
    })
    .strict(),
]);

const linhaDoPlano = {
  nome: z.string().trim().min(1).max(120),
  valor_cents: valorOuZero,
  status: z.enum(["manter", "adicionar"]),
  ordem: z.number().int().min(0).max(1_000_000),
};
export const novaLinhaDoPlanoSchema = z.object(linhaDoPlano).strict();
export const mudancaDaLinhaDoPlanoSchema = z.object(linhaDoPlano).partial().strict();
