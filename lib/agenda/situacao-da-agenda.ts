import type { ScheduleWindow } from "@/lib/schemas/routing";

/** O que falta para um tipo ter horário livre para oferecer. `pronto` = nada. */
export type SituacaoDoTipo = "pronto" | "sem-atendente" | "sem-horario" | "sem-cruzamento";

export function situacaoDoTipo(
  horariosDoTipo: ScheduleWindow[] | null,
  /** Os horários de cada pessoa que atende o tipo. */
  atendentes: ScheduleWindow[][],
  /** O evento traz os próprios dias e horários: basta ter quem atenda. */
  ehEvento = false,
): SituacaoDoTipo {
  if (atendentes.length === 0) return "sem-atendente";
  if (ehEvento) return "pronto";
  const deles = atendentes.flat();
  if (deles.length === 0) return "sem-horario";
  if (!horariosDoTipo) return "pronto";
  const cruza = horariosDoTipo.some((t) =>
    deles.some((a) => a.dow === t.dow && a.start < t.end && t.start < a.end),
  );
  return cruza ? "pronto" : "sem-cruzamento";
}

export const PASSOS_DA_AGENDA = ["atendentes", "tipos", "google"] as const;
export type PassoDaAgenda = (typeof PASSOS_DA_AGENDA)[number];

/**
 * O próximo passo que IMPEDE a agenda de funcionar; `null` = já dá para marcar. O Google não entra:
 * a agenda funciona sem ele.
 */
export function passoQueFalta(estado: {
  /** Pessoas com algum dia de atendimento. */
  comHorario: number;
  tiposProntos: number;
}): Exclude<PassoDaAgenda, "google"> | null {
  if (estado.tiposProntos > 0) return null;
  return estado.comHorario === 0 ? "atendentes" : "tipos";
}
