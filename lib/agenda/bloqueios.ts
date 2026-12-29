import type { SupabaseClient } from "@supabase/supabase-js";

import { diaLocalISO, instanteDe } from "./fuso";

export interface LinhaDeBloqueio {
  exception_date: string;
  start_minute: number;
  end_minute: number;
}

/** O começo e o fim de um bloqueio em instantes, no fuso da jornada de quem atende. */
export function intervaloDoBloqueio(b: LinhaDeBloqueio, fuso: string): { inicio: Date; fim: Date } {
  const [ano = 0, mes = 1, dia = 1] = b.exception_date.split("-").map(Number);
  const emInstante = (minuto: number) => {
    // 1440 é a meia-noite do dia seguinte: o `Date.UTC` faz a virada do mês e do ano.
    const d = new Date(Date.UTC(ano, mes - 1, dia, 0, minuto));
    return instanteDe(
      {
        ano: d.getUTCFullYear(),
        mes: d.getUTCMonth() + 1,
        dia: d.getUTCDate(),
        hora: d.getUTCHours(),
        minuto: d.getUTCMinutes(),
      },
      fuso,
    );
  };
  return { inicio: emInstante(b.start_minute), fim: emInstante(b.end_minute) };
}

/** Existe bloqueio desta pessoa cruzando o período? Lança se o banco não respondeu. */
export async function cruzaBloqueio(
  db: SupabaseClient,
  organizationId: string,
  args: { donoId: string; inicio: Date; fim: Date; fuso: string },
): Promise<boolean> {
  const { data, error } = await db
    .from("calendar_availability_exceptions")
    .select("exception_date, start_minute, end_minute")
    .eq("organization_id", organizationId)
    .eq("user_id", args.donoId)
    .eq("is_unavailable", true)
    .gte("exception_date", diaLocalISO(args.inicio, args.fuso))
    .lte("exception_date", diaLocalISO(args.fim, args.fuso));
  if (error) throw new Error(error.message);
  return ((data ?? []) as LinhaDeBloqueio[]).some((b) => {
    const faixa = intervaloDoBloqueio(b, args.fuso);
    return faixa.inicio < args.fim && faixa.fim > args.inicio;
  });
}
