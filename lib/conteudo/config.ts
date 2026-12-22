/** AS CONFIGURAÇÕES da Produção de conteúdo: as redes e as linhas editoriais que a empresa usa. */
import { z } from "zod";

import { CANAIS, type CanalDaPeca } from "@/lib/conteudo/pecas";

export const configDoConteudoSchema = z
  .object({
    canais: z.array(z.enum(CANAIS)).max(CANAIS.length),
    linhas: z
      .array(z.string().trim().min(1).max(120))
      .max(40)
      .transform((l) => [...new Set(l)]),
  })
  .strict();
export type ConfigDoConteudo = z.infer<typeof configDoConteudoSchema>;

export function lerConfig(linha: { canais?: unknown; linhas?: unknown } | null): ConfigDoConteudo {
  const canais = Array.isArray(linha?.canais) ? linha.canais : [];
  const linhas = Array.isArray(linha?.linhas) ? linha.linhas : [];
  return {
    canais: CANAIS.filter((c) => canais.includes(c)),
    linhas: linhas.filter((l): l is string => typeof l === "string" && l !== ""),
  };
}

/** Nenhuma rede marcada quer dizer "ainda não configurei": valem todas. */
export const canaisEmUso = (c: ConfigDoConteudo): CanalDaPeca[] =>
  c.canais.length > 0 ? c.canais : [...CANAIS];
