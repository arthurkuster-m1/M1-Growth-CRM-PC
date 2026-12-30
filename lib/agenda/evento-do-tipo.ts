import { z } from "zod";

import { diaLocalISO } from "./fuso";

/**
 * O TIPO "EVENTO": em vez de toda semana, ele só acontece nos dias marcados no calendário ("dias 14 e
 * 15, das 9h às 18h").
 *
 * Nesses dias o horário do evento vale NO LUGAR do horário semanal de quem atende (é um dia
 * excepcional: a pessoa pode nem ter jornada). Folgas, bloqueios e o que já está marcado continuam
 * tirando horário. Fora desses dias não se marca, por ninguém. Mora em
 * `organizations.settings.evento_por_tipo`, ao lado de `horarios_por_tipo`, e é lido no fuso de quem
 * atende.
 */
const CHAVE = "evento_por_tipo";
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const ehDiaDeVerdade = (dia: string) => {
  const d = new Date(`${dia}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
};

/** Um período de um dia. O mesmo dia pode ter dois (manhã e tarde, com pausa no meio). */
const periodoSchema = z
  .object({
    data: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(ehDiaDeVerdade, "Dia inválido."),
    inicio: z.string().regex(HORA),
    fim: z.string().regex(HORA),
  })
  .refine((p) => p.inicio < p.fim, { message: "O evento precisa terminar depois de começar." });
export type PeriodoDoEvento = z.infer<typeof periodoSchema>;

const emOrdem = (a: PeriodoDoEvento, b: PeriodoDoEvento) =>
  a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio);

export const PERIODOS_NO_MAXIMO = 120;

/** `null` = deixa de ser evento. Lista vazia não existe: seria um evento sem dia nenhum. */
export const eventoDoTipoSchema = z
  .array(periodoSchema)
  .min(1, { message: "Escolha pelo menos um dia para o evento." })
  .max(PERIODOS_NO_MAXIMO, { message: "São dias demais para um evento só." })
  .transform((lista) => [...lista].sort(emOrdem))
  .refine(
    (l) => l.every((p, i) => i === 0 || l[i - 1]!.data !== p.data || l[i - 1]!.fim <= p.inicio),
    {
      message: "No mesmo dia, um período não pode entrar no outro.",
    },
  )
  .nullable();

function mapa(settings: unknown): Record<string, unknown> {
  const m = (settings as Record<string, unknown> | null | undefined)?.[CHAVE];
  return m && typeof m === "object" && !Array.isArray(m) ? (m as Record<string, unknown>) : {};
}

export function lerEventoDoTipo(settings: unknown, tipoId: string): PeriodoDoEvento[] | null {
  const lido = eventoDoTipoSchema.safeParse(mapa(settings)[tipoId]);
  return lido.success ? lido.data : null;
}

export function comEventoDoTipo(
  settings: unknown,
  tipoId: string,
  evento: PeriodoDoEvento[] | null,
): Record<string, unknown> {
  const { [tipoId]: _antes, ...outros } = mapa(settings);
  return {
    ...((settings as Record<string, unknown> | null) ?? {}),
    [CHAVE]: evento ? { ...outros, [tipoId]: evento } : outros,
  };
}

/** Os dias do evento, sem repetir, do primeiro ao último. */
export const diasDoEvento = (evento: readonly PeriodoDoEvento[]): string[] =>
  [...new Set(evento.map((p) => p.data))].sort();

/** O instante cai num dia do evento? (O dia é o do relógio de quem atende.) */
export const aconteceNoDia = (
  evento: readonly PeriodoDoEvento[],
  instante: Date,
  fuso: string,
): boolean => {
  const dia = diaLocalISO(instante, fuso);
  return evento.some((p) => p.data === dia);
};

/** O último dia já ficou para trás? Aí não há mais o que marcar. */
export const eventoJaPassou = (evento: readonly PeriodoDoEvento[], hoje: string): boolean =>
  evento.every((p) => p.data < hoje);

const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** Quantas pessoas cabem no evento, com tantos atendentes: a mesma conta da grade de horários. */
export function vagasDoEvento(
  evento: readonly PeriodoDoEvento[],
  duracaoMin: number,
  atendentes: number,
): number {
  if (!(duracaoMin > 0)) return 0;
  const porAtendente = evento.reduce(
    (soma, p) => soma + Math.max(0, Math.floor((minutos(p.fim) - minutos(p.inicio)) / duracaoMin)),
    0,
  );
  return porAtendente * atendentes;
}

const diaCurto = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;

/** "14/03 e 15/03 · 09:00 às 18:00"; com horários diferentes, só os dias. */
export function resumoDoEvento(evento: readonly PeriodoDoEvento[]): string {
  const dias = diasDoEvento(evento);
  const nomes = dias.map(diaCurto);
  const lista =
    nomes.length === 1
      ? nomes[0]!
      : nomes.length <= 4
        ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`
        : `${nomes.length} dias, de ${nomes[0]} a ${nomes.at(-1)}`;
  const horas = dias.map((d) =>
    evento
      .filter((p) => p.data === d)
      .map((p) => `${p.inicio} às ${p.fim}`)
      .join(" e "),
  );
  return new Set(horas).size === 1 ? `${lista} · ${horas[0]}` : `${lista} · horários por dia`;
}
