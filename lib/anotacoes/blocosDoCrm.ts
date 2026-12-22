import { blocoEmBranco, blocoSchema, type Bloco, type TipoDeBloco } from "@/lib/marketing/blocos";

/**
 * Os blocos que só o CRM tem (não existem no app da Família): paleta, oferta, calculadora da meta,
 * ficha, antes e depois e imagem com texto. No editor de anotações são UM nó só (`blocoCrm`), que
 * guarda em `dados` o mesmo bloco da Estratégia (`lib/marketing/blocos.ts`) — mesmo formato, mesmo
 * desenho.
 */
export const TIPOS_DO_CRM = [
  "oferta",
  "calculadora",
  "ficha",
  "paleta",
  "antes-depois",
  "imagem-texto",
] as const satisfies readonly TipoDeBloco[];
export type TipoDoCrm = (typeof TIPOS_DO_CRM)[number];
export type BlocoDoCrm = Extract<Bloco, { tipo: TipoDoCrm }>;

export const NO_DO_CRM = "blocoCrm";

export const ehBlocoDoCrm = (b: Bloco): b is BlocoDoCrm =>
  (TIPOS_DO_CRM as readonly string[]).includes(b.tipo);

/** Lê o dado de um bloco do CRM, de onde vier. Nulo = não é um bloco que se entenda. */
export function lerBlocoDoCrm(bruto: unknown): BlocoDoCrm | null {
  const r = blocoSchema.safeParse(bruto);
  return r.success && ehBlocoDoCrm(r.data) ? r.data : null;
}

export const blocoDoCrmEmBranco = (tipo: TipoDoCrm, id: string): BlocoDoCrm =>
  blocoEmBranco(tipo, id) as BlocoDoCrm;
