/**
 * GATILHO DE ROTINA: «a cada 2 horas», «todo dia às 9h», «segunda e quinta», «nos dias 5 e 20». Puro: decide se é
 * hora agora; quem varre e inscreve é `lib/followup/rotina-sweep.ts`.
 *
 * ═══ SEM GUARDAR A ÚLTIMA VEZ ═══
 *
 * A hora certa sai do relógio de parede da empresa, e cada rodada tem uma CHAVE única (o dia e a hora dela). O banco
 * recusa a segunda rodada com a mesma chave, então dois relógios ao mesmo tempo não rodam em dobro. Quem perde a
 * hora por mais de 15 minutos (servidor fora do ar) pula aquela vez, em vez de disparar de madrugada.
 */
import { z } from "zod";

import { diaDaSemanaLocal, partesNoFuso } from "@/lib/agenda/fuso";
import type { RuleCondition } from "@/lib/automation/conditions";
import { conditionSchema } from "@/lib/schemas/webhooks";

export const FREQUENCIAS = ["horas", "dias", "semana", "mes"] as const;
export type Frequencia = (typeof FREQUENCIAS)[number];

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const rotinaSchema = z.strictObject({
  frequencia: z.enum(FREQUENCIAS),
  /** Horas ou dias entre uma vez e outra. */
  a_cada: z.number().int().min(1).max(365).optional(),
  /** 0 = domingo. */
  dias_semana: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  /** Dia que o mês não tem vale o último dia dele. */
  dias_mes: z.array(z.number().int().min(1).max(31)).max(31).optional(),
  hora: z.string().regex(HORA).optional(),
  /** De que dia «a cada N dias» conta (AAAA-MM-DD). */
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  conditions: z.array(conditionSchema).max(10).default([]),
});
export type Rotina = Omit<z.infer<typeof rotinaSchema>, "conditions"> & {
  conditions: RuleCondition[];
};

/** O que falta preencher; `null` = completa. */
export function erroDaRotina(r: Rotina): string | null {
  if ((r.frequencia === "horas" || r.frequencia === "dias") && !r.a_cada) {
    return "Informe de quanto em quanto tempo.";
  }
  if (r.frequencia === "semana" && !r.dias_semana?.length) return "Escolha os dias da semana.";
  if (r.frequencia === "mes" && !r.dias_mes?.length) return "Escolha os dias do mês.";
  if (r.frequencia !== "horas" && !r.hora) return "Informe a hora.";
  return null;
}

export const TOLERANCIA_MIN = 15;
const DIA_MS = 86_400_000;
const dois = (n: number) => String(n).padStart(2, "0");

/** A chave da rodada que deveria estar acontecendo agora, ou `null`. */
export function rodadaDevida(r: Rotina, agora: Date, fuso: string): string | null {
  if (erroDaRotina(r)) return null;
  const p = partesNoFuso(agora, fuso);
  const dia = `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`;
  const numeroDoDia = Date.UTC(p.ano, p.mes - 1, p.dia) / DIA_MS;

  if (r.frequencia === "horas") {
    if (p.minuto >= TOLERANCIA_MIN) return null;
    if ((numeroDoDia * 24 + p.hora) % r.a_cada! !== 0) return null;
    return `horas:${dia}T${dois(p.hora)}`;
  }

  const [h, m] = r.hora!.split(":").map(Number) as [number, number];
  const atraso = p.hora * 60 + p.minuto - (h * 60 + m);
  if (atraso < 0 || atraso >= TOLERANCIA_MIN) return null;

  if (r.frequencia === "dias") {
    const desde = r.desde ? Date.parse(`${r.desde}T00:00:00Z`) / DIA_MS : 0;
    if (numeroDoDia < desde || (numeroDoDia - desde) % r.a_cada! !== 0) return null;
  } else if (r.frequencia === "semana") {
    if (!r.dias_semana!.includes(diaDaSemanaLocal(agora, fuso))) return null;
  } else {
    const ultimo = new Date(Date.UTC(p.ano, p.mes, 0)).getUTCDate();
    if (!r.dias_mes!.some((d) => Math.min(d, ultimo) === p.dia)) return null;
  }
  return `dia:${dia}T${r.hora}`;
}

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const lista = (xs: readonly (string | number)[]) =>
  xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}` : String(xs[0] ?? "…");

/** «a cada 2 horas», «todo dia às 09:00», «segunda e quinta às 09:00». */
export function rotinaEmFrase(r: Partial<Rotina>): string {
  const as = ` às ${r.hora ?? "…"}`;
  const n = r.a_cada ?? 1;
  const ordenados = (xs: number[] | undefined) => [...(xs ?? [])].sort((a, b) => a - b);
  switch (r.frequencia) {
    case "horas":
      return n === 1 ? "a cada hora" : `a cada ${n} horas`;
    case "dias":
      return (n === 1 ? "todo dia" : `a cada ${n} dias`) + as;
    case "semana":
      return lista(ordenados(r.dias_semana).map((d) => SEMANA[d]!)) + as;
    case "mes":
      return `${(r.dias_mes?.length ?? 0) > 1 ? "nos dias" : "no dia"} ${lista(ordenados(r.dias_mes))} do mês${as}`;
    default:
      return "";
  }
}
