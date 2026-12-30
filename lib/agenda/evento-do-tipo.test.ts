import { describe, expect, it } from "vitest";

import {
  aconteceNoDia,
  comEventoDoTipo,
  eventoDoTipoSchema,
  eventoJaPassou,
  lerEventoDoTipo,
  resumoDoEvento,
  vagasDoEvento,
} from "./evento-do-tipo";
import { horariosLivres, type EntradaDeHorariosLivres } from "./horarios-livres";

const FUSO = "America/Sao_Paulo";
const dia = (data: string, inicio = "09:00", fim = "12:00") => ({ data, inicio, fim });
// Dias 13 (sábado) e 14 (domingo) de março de 2027: nenhum deles é dia de expediente.
const EVENTO = [dia("2027-03-13"), dia("2027-03-14", "14:00", "16:00")];

const grade = (mudar: Partial<EntradaDeHorariosLivres> = {}, tipo = {}) =>
  horariosLivres({
    jornada: { timezone: FUSO, windows: [] },
    excecoes: [],
    ocupados: [],
    tipo: {
      duracaoMin: 60,
      bufferAntesMin: 0,
      bufferDepoisMin: 0,
      avisoMinimoMin: 0,
      janelaDias: 30,
      evento: EVENTO,
      ...tipo,
    },
    de: new Date("2027-03-01T03:00:00Z"),
    ate: new Date("2027-04-01T03:00:00Z"),
    agora: new Date("2026-12-30T12:00:00Z"),
    ...mudar,
  }).map((s) => s.inicio.toISOString());

describe("a grade do evento", () => {
  it("só tem os dias do evento, no horário dele, mesmo longe e sem jornada semanal", () => {
    expect(grade()).toEqual([
      "2027-03-13T12:00:00.000Z",
      "2027-03-13T13:00:00.000Z",
      "2027-03-13T14:00:00.000Z",
      "2027-03-14T17:00:00.000Z",
      "2027-03-14T18:00:00.000Z",
    ]);
  });

  it("a jornada de quem atende não acrescenta outros dias nem estreita o evento", () => {
    const toda = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, start: "10:00", end: "11:00" }));
    expect(grade({ jornada: { timezone: FUSO, windows: toda } })).toEqual(grade());
  });

  it("folga e compromisso já marcado continuam tirando horário", () => {
    const livres = grade({
      excecoes: [{ data: "2027-03-14", indisponivel: true, inicioMinuto: 0, fimMinuto: 1440 }],
      ocupados: [
        { inicio: new Date("2027-03-13T13:00:00Z"), fim: new Date("2027-03-13T14:00:00Z") },
      ],
    });
    expect(livres).toEqual(["2027-03-13T12:00:00.000Z", "2027-03-13T14:00:00.000Z"]);
  });

  it("sem evento, nada muda: sem jornada não há horário", () => {
    expect(grade({}, { evento: null })).toEqual([]);
  });
});

describe("os dias do evento nas configurações da empresa", () => {
  it("vai e volta, em ordem, sem mexer no resto", () => {
    const antes = { horarios_por_tipo: { a: 1 }, evento_por_tipo: { outro: [dia("2027-05-01")] } };
    const depois = comEventoDoTipo(antes, "t", EVENTO);
    expect(lerEventoDoTipo(depois, "t")).toEqual(EVENTO);
    expect(lerEventoDoTipo(depois, "outro")).toEqual([dia("2027-05-01")]);
    expect(depois.horarios_por_tipo).toEqual({ a: 1 });
    expect(lerEventoDoTipo(comEventoDoTipo(depois, "t", null), "t")).toBeNull();
  });

  it("aceita manhã e tarde no mesmo dia e recusa o que não existe", () => {
    const tarde = dia("2027-03-13", "13:00", "18:00");
    expect(eventoDoTipoSchema.parse([tarde, dia("2027-03-13")])).toEqual([
      dia("2027-03-13"),
      tarde,
    ]);
    for (const ruim of [
      [],
      [dia("2027-02-30")],
      [dia("2027-03-13", "12:00", "09:00")],
      [dia("2027-03-13"), dia("2027-03-13", "11:00", "13:00")],
    ])
      expect(eventoDoTipoSchema.safeParse(ruim).success).toBe(false);
  });

  it("sabe se o instante cai num dia do evento, no relógio de quem atende", () => {
    expect(aconteceNoDia(EVENTO, new Date("2027-03-15T01:00:00Z"), FUSO)).toBe(true); // 14, 22h
    expect(aconteceNoDia(EVENTO, new Date("2027-03-15T12:00:00Z"), FUSO)).toBe(false);
  });

  it("só passou quando o último dia ficou para trás", () => {
    expect(eventoJaPassou(EVENTO, "2027-03-14")).toBe(false);
    expect(eventoJaPassou(EVENTO, "2027-03-15")).toBe(true);
  });

  it("conta as vagas e resume em uma linha", () => {
    expect(vagasDoEvento(EVENTO, 60, 3)).toBe(15);
    expect(vagasDoEvento(EVENTO, 50, 1)).toBe(5);
    expect(resumoDoEvento([dia("2027-03-13"), dia("2027-03-14")])).toBe(
      "13/03 e 14/03 · 09:00 às 12:00",
    );
    expect(resumoDoEvento(EVENTO)).toBe("13/03 e 14/03 · horários por dia");
  });
});
