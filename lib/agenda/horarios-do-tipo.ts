import { z } from "zod";

import { scheduleWindowSchema, type ScheduleWindow } from "@/lib/schemas/routing";

/**
 * O HORÁRIO DO PRÓPRIO TIPO: "Reunião só de segunda a quinta, das 14h às 17h".
 *
 * Só ESTREITA o horário de quem atende: o que se oferece é o cruzamento dos dois. Sem nada gravado,
 * vale o horário do atendente inteiro. Mora em `organizations.settings.horarios_por_tipo`, ao lado de
 * `atendimento_por_tipo`, e é lido no fuso de quem atende.
 */
const CHAVE = "horarios_por_tipo";

/** `null` = tirar o horário próprio. Lista vazia não existe: seria um tipo que ninguém marca. */
export const horariosDoTipoSchema = z.array(scheduleWindowSchema).min(1).max(50).nullable();

function mapa(settings: unknown): Record<string, unknown> {
  const m = (settings as Record<string, unknown> | null | undefined)?.[CHAVE];
  return m && typeof m === "object" && !Array.isArray(m) ? (m as Record<string, unknown>) : {};
}

export function lerHorariosDoTipo(settings: unknown, tipoId: string): ScheduleWindow[] | null {
  const lido = horariosDoTipoSchema.safeParse(mapa(settings)[tipoId]);
  return lido.success ? lido.data : null;
}

export function comHorariosDoTipo(
  settings: unknown,
  tipoId: string,
  horarios: ScheduleWindow[] | null,
): Record<string, unknown> {
  const { [tipoId]: _antes, ...outros } = mapa(settings);
  return {
    ...((settings as Record<string, unknown> | null) ?? {}),
    [CHAVE]: horarios ? { ...outros, [tipoId]: horarios } : outros,
  };
}
