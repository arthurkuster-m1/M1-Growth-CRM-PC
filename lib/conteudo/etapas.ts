/**
 * O ANDAMENTO DE CADA PARTE DA PEÇA (migration 0730): o que a tela mostra no canto de cada bloco.
 * Planejamento, roteiro e legenda são marcados à mão; gancho e criativos saem do que está cadastrado.
 */
import { z } from "zod";

export const etapasSchema = z
  .object({ planejamento: z.boolean(), roteiro: z.boolean(), legenda: z.boolean() })
  .partial()
  .strict();
export type EtapasDaPeca = z.infer<typeof etapasSchema>;

/** O limite da legenda quando a pessoa não escolhe outro: o do Instagram. */
export const LIMITE_DA_LEGENDA = 2200;

export function lerEtapas(bruto: unknown): EtapasDaPeca {
  const r = etapasSchema.safeParse(bruto);
  return r.success ? r.data : {};
}

export type Andamento = "a_fazer" | "fazendo" | "feito";

/** Sem nada escrito é "a fazer", mesmo marcado antes; com texto é "fazendo" até o ok à mão. */
export const andamentoDoTexto = (temTexto: boolean, marcado: boolean | undefined): Andamento =>
  !temTexto ? "a_fazer" : marcado ? "feito" : "fazendo";

/** Quantos caracteres passaram do limite (0 = cabe). */
export const excedente = (tamanho: number, limite: number): number => Math.max(0, tamanho - limite);
