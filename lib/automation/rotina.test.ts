import { describe, expect, it } from "vitest";

import { erroDaRotina, rodadaDevida, rotinaEmFrase, type Rotina } from "./rotina";

const SP = "America/Sao_Paulo"; // UTC-3
const r = (x: Partial<Rotina>): Rotina => ({ frequencia: "dias", conditions: [], ...x });
const as = (iso: string) => new Date(iso);

describe("rodadaDevida", () => {
  it("a cada 2 horas: só nas horas certas, uma chave por hora", () => {
    const rot = r({ frequencia: "horas", a_cada: 2 });
    const chaves = Array.from({ length: 24 }, (_, h) =>
      rodadaDevida(rot, as(`2026-12-23T${String(h).padStart(2, "0")}:03:00Z`), SP),
    ).filter(Boolean);
    expect(chaves).toHaveLength(12);
    expect(new Set(chaves).size).toBe(12);
  });

  it("vale a hora da empresa, e quem perdeu mais de 15 minutos espera a próxima", () => {
    const rot = r({ a_cada: 1, hora: "09:00" });
    expect(rodadaDevida(rot, as("2026-12-23T12:00:00Z"), SP)).toBe("dia:2026-12-23T09:00");
    expect(rodadaDevida(rot, as("2026-12-23T12:14:00Z"), SP)).toBe("dia:2026-12-23T09:00");
    expect(rodadaDevida(rot, as("2026-12-23T12:15:00Z"), SP)).toBeNull();
    expect(rodadaDevida(rot, as("2026-12-23T09:00:00Z"), SP)).toBeNull();
  });

  it("a cada 3 dias conta do dia em que foi montada", () => {
    const rot = r({ a_cada: 3, hora: "09:00", desde: "2026-12-20" });
    const dias = [19, 20, 21, 22, 23].filter((d) =>
      rodadaDevida(rot, as(`2026-12-${d}T12:01:00Z`), SP),
    );
    expect(dias).toEqual([20, 23]);
  });

  it("dias da semana e do mês; o dia 31 vale o último dia de um mês curto", () => {
    const semana = r({ frequencia: "semana", dias_semana: [3], hora: "09:00" });
    expect(rodadaDevida(semana, as("2026-12-23T12:00:00Z"), SP)).not.toBeNull(); // quarta
    expect(rodadaDevida(semana, as("2026-12-24T12:00:00Z"), SP)).toBeNull();
    const mes = r({ frequencia: "mes", dias_mes: [31], hora: "09:00" });
    expect(rodadaDevida(mes, as("2027-02-28T12:00:00Z"), SP)).not.toBeNull();
    expect(rodadaDevida(mes, as("2027-03-30T12:00:00Z"), SP)).toBeNull();
  });

  it("incompleta nunca roda", () => {
    const semDia = r({ frequencia: "mes", dias_mes: [], hora: "09:00" });
    expect(erroDaRotina(semDia)).toBe("Escolha os dias do mês.");
    expect(rodadaDevida(semDia, as("2026-12-23T12:00:00Z"), SP)).toBeNull();
  });
});

it("a frase do diagrama", () => {
  expect(rotinaEmFrase({ frequencia: "horas", a_cada: 1 })).toBe("a cada hora");
  expect(rotinaEmFrase({ frequencia: "mes", dias_mes: [20, 5], hora: "09:00" })).toBe(
    "nos dias 5 e 20 do mês às 09:00",
  );
});
