/**
 * O MODELO DE CRM DE CADA EMPRESA — quem decide é a agência (admin master), empresa por empresa.
 *
 *  - `completo`: o CRM de sempre (oportunidades por funil, vendas, clientes). É o padrão.
 *  - `simples`: barbearia, salão, clínica estética… só a lista de clientes; cada venda é
 *    registrada direto no cliente e ninguém vê oportunidade nem funil.
 *
 * Os DADOS são os mesmos nos dois: por baixo, a venda do modelo simples é a mesma oportunidade com
 * itens e parcelas. Por isso Finanças, metas e painéis funcionam igual, e a empresa pode trocar de
 * modelo a qualquer momento sem perder nada.
 *
 * Mora em `organizations.settings.crm_modelo` (só o servidor da agência escreve). Ausente ou
 * malformado = completo, com tudo ligado: nenhuma empresa muda de tela sem alguém ter escolhido.
 * É apresentação, não permissão: quem autoriza continua sendo o papel e a RLS.
 */
import { z } from "zod";

export const TIPOS_DE_CRM = ["completo", "simples"] as const;
export type TipoDeCrm = (typeof TIPOS_DE_CRM)[number];

export const RECURSOS_DO_CRM = [
  "avancado",
  "vendas",
  "importar",
  "prospeccao",
  "contato",
  "sumidos",
  "a_prazo",
  "quem_atendeu",
] as const;
export type RecursoDoCrm = (typeof RECURSOS_DO_CRM)[number];

export const DIAS_PARA_SUMIDO_PADRAO = 45;
/** No plano Essencial, enquanto a agência não escolhe outro número. */
export const DIAS_PARA_SUMIDO_NO_ESSENCIAL = 30;

export interface ModeloDeCrm {
  tipo: TipoDeCrm;
  recursos: Record<RecursoDoCrm, boolean>;
  /** Modelo simples: sem vir há mais dias que isto, o cliente conta como "sumido". */
  dias_para_sumido: number;
  /**
   * Modelo completo: a lista única (uma linha por cliente, já com o negócio atual) e a ficha única.
   * Ao contrário dos `recursos`, nasce DESLIGADA: troca a tela de abertura do CRM, então só muda
   * para quem a agência escolheu.
   */
  lista_unica: boolean;
}

export interface DescricaoDoRecurso {
  id: RecursoDoCrm;
  nome: string;
  descricao: string;
  /** Em quais modelos o recurso existe. */
  tipos: readonly TipoDeCrm[];
  /** Só faz sentido com a lista única ligada (sem ela, a tela de Oportunidades é a principal). */
  so_com_lista_unica?: true;
}

/** O que a agência liga e desliga em cada modelo, na ordem em que a tela mostra. */
export const CATALOGO_DE_RECURSOS: readonly DescricaoDoRecurso[] = [
  {
    id: "avancado",
    nome: "Aba Avançado",
    descricao:
      "A tela completa de Oportunidades. Desligada, a aba some do CRM e nada é apagado: os negócios continuam na lista de clientes.",
    tipos: ["completo"],
    so_com_lista_unica: true,
  },
  {
    id: "vendas",
    nome: "Aba Vendas",
    descricao: "A lista de vendas e pagamentos da empresa toda, num lugar só.",
    tipos: ["completo", "simples"],
  },
  {
    id: "contato",
    nome: "Quem entrou em contato",
    descricao: "Mostra e filtra quem já mandou mensagem e quem ainda não falou com a empresa.",
    tipos: ["simples"],
  },
  {
    id: "sumidos",
    nome: "Clientes sumidos",
    descricao: "Avisa quem parou de vir, para a empresa chamar de volta.",
    tipos: ["simples"],
  },
  {
    id: "a_prazo",
    nome: "Pagar depois e parcelar",
    descricao: "Permite registrar a venda fiada ou parcelada e cobrar depois.",
    tipos: ["simples"],
  },
  {
    id: "quem_atendeu",
    nome: "Quem atendeu",
    descricao: "Pergunta, em cada venda, qual pessoa da equipe fez o atendimento.",
    tipos: ["simples"],
  },
  {
    id: "prospeccao",
    nome: "Modo prospecção",
    descricao: "A fila de ligações do time comercial, um lead por vez.",
    tipos: ["completo"],
  },
  {
    id: "importar",
    nome: "Importar planilha",
    descricao: "Trazer a lista de clientes de uma planilha.",
    tipos: ["completo", "simples"],
  },
];

export function recursosDoTipo(tipo: TipoDeCrm, listaUnica = false): readonly DescricaoDoRecurso[] {
  return CATALOGO_DE_RECURSOS.filter(
    (r) => r.tipos.includes(tipo) && (listaUnica || !r.so_com_lista_unica),
  );
}

export const MODELO_PADRAO: ModeloDeCrm = {
  tipo: "completo",
  recursos: Object.fromEntries(RECURSOS_DO_CRM.map((r) => [r, true])) as Record<
    RecursoDoCrm,
    boolean
  >,
  dias_para_sumido: DIAS_PARA_SUMIDO_PADRAO,
  lista_unica: false,
};

/** O corpo que a agência envia. Recurso ausente = ligado. */
export const modeloDeCrmSchema = z
  .object({
    tipo: z.enum(TIPOS_DE_CRM),
    recursos: z.partialRecord(z.enum(RECURSOS_DO_CRM), z.boolean()).default({}),
    dias_para_sumido: z.number().int().min(7).max(730).default(DIAS_PARA_SUMIDO_PADRAO),
    lista_unica: z.boolean().default(false),
  })
  .strict();
export type EntradaDoModeloDeCrm = z.input<typeof modeloDeCrmSchema>;

function objeto(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/**
 * `organizations.settings` → o modelo da empresa. Pura; nunca lança (roda no layout de `/app`).
 * Só o `false` escrito desliga um recurso, só `"simples"` troca o modelo e só o `true` escrito liga a
 * lista única.
 */
export function lerModeloDeCrm(
  settings: unknown,
  diasPadrao: number = DIAS_PARA_SUMIDO_PADRAO,
): ModeloDeCrm {
  const bruto = objeto(objeto(settings).crm_modelo);
  const recursos = objeto(bruto.recursos);
  const dias = bruto.dias_para_sumido;
  return {
    tipo: bruto.tipo === "simples" ? "simples" : "completo",
    recursos: Object.fromEntries(RECURSOS_DO_CRM.map((r) => [r, recursos[r] !== false])) as Record<
      RecursoDoCrm,
      boolean
    >,
    dias_para_sumido:
      typeof dias === "number" && Number.isInteger(dias) && dias >= 7 && dias <= 730
        ? dias
        : diasPadrao,
    lista_unica: bruto.lista_unica === true,
  };
}

/** `settings` com o modelo novo, sem tocar no resto. */
export function comModeloDeCrm(settings: unknown, modelo: ModeloDeCrm): Record<string, unknown> {
  return { ...objeto(settings), crm_modelo: modelo };
}
