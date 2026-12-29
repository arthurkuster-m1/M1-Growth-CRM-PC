import { describe, expect, it } from "vitest";

import { horariosQueAPaginaMostra, lerAgendaDaPagina } from "./agenda-da-pagina";

const FUSO = "America/Sao_Paulo";
/** Das 09:00 às 16:00 no relógio de São Paulo. */
const horas = (dia: string) =>
  Array.from({ length: 8 }, (_, i) => `${dia}T${String(12 + i).padStart(2, "0")}:00:00.000Z`);
const LIVRES = {
  "2027-01-18": horas("2027-01-18"),
  "2027-01-15": horas("2027-01-15"),
  "2027-01-16": [],
  "2027-01-19": horas("2027-01-19"),
};
const TUDO = { dias: 0, mostrar: 100 as const, esconder: [] };
const ver = (regras: Partial<Parameters<typeof horariosQueAPaginaMostra>[1]>, pagina = "p1") =>
  horariosQueAPaginaMostra(LIVRES, { ...TUDO, ...regras }, pagina, FUSO);

describe("os horários que a página mostra", () => {
  it("conta só dia com vaga: fim de semana vazio não gasta o limite", () => {
    expect(ver({ dias: 2 }).map((d) => d.dia)).toEqual(["2027-01-15", "2027-01-18"]);
    expect(ver({})).toHaveLength(3);
  });

  it("a hora sai no relógio da empresa, e a hora tirada some de todos os dias", () => {
    expect(ver({})[0]!.horarios[0]).toEqual({ inicio: "2027-01-15T12:00:00.000Z", hora: "09:00" });
    const horasVistas = ver({ esconder: ["09:00", "15:00"] }).flatMap((d) =>
      d.horarios.map((h) => h.hora),
    );
    expect(horasVistas).toHaveLength(18);
    expect(horasVistas).not.toContain("09:00");
  });

  it("mostrar menos escolhe sempre os mesmos, e outra página escolhe outros", () => {
    const metade = ver({ mostrar: 50 });
    expect(ver({ mostrar: 50 })).toEqual(metade);
    expect(ver({ mostrar: 50 }, "p2")).not.toEqual(metade);
    const quantos = metade.flatMap((d) => d.horarios).length;
    expect(quantos).toBeGreaterThan(4);
    expect(quantos).toBeLessThan(20);
  });

  it("dia com vaga nunca fica vazio por mostrar menos, mas a hora tirada continua fora", () => {
    for (let i = 0; i < 40; i++) {
      const dias = ver({ mostrar: 25, esconder: ["09:00"] }, `p${i}`);
      expect(dias).toHaveLength(3);
      expect(dias.flatMap((d) => d.horarios.map((h) => h.hora))).not.toContain("09:00");
    }
  });

  it("ficha antiga ou estragada vale o padrão", () => {
    const padrao = { servico: "", profissional: "qualquer", dias: 3, mostrar: 100, esconder: [] };
    expect(lerAgendaDaPagina({})).toEqual(padrao);
    expect(lerAgendaDaPagina({ agenda: { dias: "x" } })).toEqual(padrao);
    expect(lerAgendaDaPagina(null)).toEqual(padrao);
  });
});
