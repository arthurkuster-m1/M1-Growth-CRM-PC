import type { ScheduleWindow } from "@/lib/schemas/routing";

/** A semana de um profissional para editar: um item por dia, começando na segunda. */
export type DiaDeTrabalho = { dow: number; faixas: Array<{ start: string; end: string }> };

const ORDEM = [1, 2, 3, 4, 5, 6, 0];
export const NOME_DO_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function semanaParaEditar(horarios: ScheduleWindow[]): DiaDeTrabalho[] {
  return ORDEM.map((dow) => ({
    dow,
    faixas: horarios
      .filter((h) => h.dow === dow)
      .map(({ start, end }) => ({ start, end }))
      .sort((a, b) => a.start.localeCompare(b.start)),
  }));
}

export function horariosDaSemana(semana: DiaDeTrabalho[]): ScheduleWindow[] {
  return semana.flatMap((d) => d.faixas.map((f) => ({ dow: d.dow, ...f })));
}

/** O primeiro dia com horário invertido ou por cima de outro; `null` quando está tudo certo. */
export function diaComErro(semana: DiaDeTrabalho[]): number | null {
  for (const d of semana) {
    const faixas = [...d.faixas].sort((a, b) => a.start.localeCompare(b.start));
    const ruim = faixas.some((f, i) => f.start >= f.end || (i > 0 && f.start < faixas[i - 1]!.end));
    if (ruim) return d.dow;
  }
  return null;
}

/** Parte um dia de período único ao meio: "09:00–18:00" vira manhã e tarde, com uma hora de pausa. */
export function comPausa(faixa: { start: string; end: string }) {
  if (faixa.start < "12:00" && faixa.end > "13:00")
    return [
      { start: faixa.start, end: "12:00" },
      { start: "13:00", end: faixa.end },
    ];
  return null;
}

const UTEIS = [1, 2, 3, 4, 5];

/** Segunda a sexta têm o mesmo horário? Então cabem numa linha só. */
export function uteisIguais(semana: DiaDeTrabalho[]): boolean {
  const faixas = semana.filter((d) => UTEIS.includes(d.dow)).map((d) => JSON.stringify(d.faixas));
  return new Set(faixas).size <= 1;
}

/** As linhas do editor: "Segunda a sexta", sábado e domingo; ou um dia por linha. */
export function linhasDaSemana(
  semana: DiaDeTrabalho[],
  juntos: boolean,
): Array<{ nome: string; dias: number[]; faixas: DiaDeTrabalho["faixas"] }> {
  const soltos = semana.map((d) => ({
    nome: NOME_DO_DIA[d.dow]!,
    dias: [d.dow],
    faixas: d.faixas,
  }));
  if (!juntos) return soltos;
  return [
    { ...soltos[0]!, nome: "Segunda a sexta", dias: UTEIS },
    ...soltos.filter((l) => !UTEIS.includes(l.dias[0]!)),
  ];
}
