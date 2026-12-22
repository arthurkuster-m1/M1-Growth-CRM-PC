/** AS CONFIGURAÇÕES da Produção de conteúdo: as redes que a empresa usa. */
import { z } from "zod";

import { CANAIS, type CanalDaPeca } from "@/lib/conteudo/pecas";

export const configDoConteudoSchema = z
  .object({
    canais: z.array(z.enum(CANAIS)).max(CANAIS.length),
  })
  .strict();
export type ConfigDoConteudo = z.infer<typeof configDoConteudoSchema>;

export function lerConfig(linha: { canais?: unknown } | null): ConfigDoConteudo {
  const canais = Array.isArray(linha?.canais) ? linha.canais : [];
  return { canais: CANAIS.filter((c) => canais.includes(c)) };
}

/** Nenhuma rede marcada quer dizer "ainda não configurei": valem todas. */
export const canaisEmUso = (c: ConfigDoConteudo): CanalDaPeca[] =>
  c.canais.length > 0 ? c.canais : [...CANAIS];
