/** AS CONFIGURAÇÕES da Produção de conteúdo: as redes da empresa e o recado fixo para a IA. */
import { z } from "zod";

import { CANAIS, type CanalDaPeca } from "@/lib/conteudo/pecas";

export const configDoConteudoSchema = z
  .object({
    canais: z.array(z.enum(CANAIS)).max(CANAIS.length),
    /** Vão no começo do arquivo de toda peça: a marca, o estilo, o que a IA nunca deve fazer. */
    instrucoes_padrao: z
      .string()
      .max(20_000)
      .nullable()
      .transform((v) => (v?.trim() ? v : null)),
  })
  .strict();
export type ConfigDoConteudo = z.infer<typeof configDoConteudoSchema>;

export const mudancaDaConfigSchema = configDoConteudoSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0);

export function lerConfig(
  linha: { canais?: unknown; instrucoes_padrao?: unknown } | null,
): ConfigDoConteudo {
  const canais = Array.isArray(linha?.canais) ? linha.canais : [];
  const instrucoes = linha?.instrucoes_padrao;
  return {
    canais: CANAIS.filter((c) => canais.includes(c)),
    instrucoes_padrao: typeof instrucoes === "string" && instrucoes ? instrucoes : null,
  };
}

/** Nenhuma rede marcada quer dizer "ainda não configurei": valem todas. */
export const canaisEmUso = (c: ConfigDoConteudo): CanalDaPeca[] =>
  c.canais.length > 0 ? c.canais : [...CANAIS];
