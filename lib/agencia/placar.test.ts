import { describe, expect, it } from "vitest";

import { naOrdemDoPlacar, periodoDoPlacar, placarDoCliente, type NumerosDaSemana } from "./placar";

const NADA: NumerosDaSemana = {
  contatos: 0,
  bons: 0,
  agendados: 0,
  compareceram: 0,
  clientes: 0,
  gastoCents: 0,
};
// 4,348 semanas por mês: 100 contatos no mês são 23 por semana.
const META = { contatos: 100, bons: 40, clientes: 10, verbaCents: 200_000 };
const placar = (n: Partial<NumerosDaSemana>, parte = 1, meta: typeof META | null = META) =>
  placarDoCliente({
    id: "a",
    moeda: "BRL",
    numeros: { ...NADA, ...n },
    meta,
    parte,
    foco: null,
  });

describe("o placar da semana", () => {
  it("a semana vai de segunda a domingo, e a corrente conta só o que já passou", () => {
    expect(periodoDoPlacar("2026-12-29", "atual")).toEqual({
      de: "2026-12-28",
      ate: "2027-01-03",
      parte: 2 / 7,
    });
    expect(periodoDoPlacar("2026-12-29", "passada")).toEqual({
      de: "2026-12-21",
      ate: "2026-12-27",
      parte: 1,
    });
  });
  it("no ritmo, em atenção e travado, com a frase do que travou", () => {
    expect(placar({ contatos: 24, bons: 10, clientes: 3 }).situacao).toBe("no-ritmo");
    expect(placar({ contatos: 24, bons: 1, clientes: 3 }).travou).toMatch(/vendas estão no ritmo/);
    expect(placar({ contatos: 24, bons: 7, clientes: 2 })).toMatchObject({
      situacao: "atencao",
      travou: expect.stringMatching(/^(Chegam contatos|Há contatos)/),
    });
    expect(placar({ contatos: 24, bons: 10, clientes: 0 })).toMatchObject({
      situacao: "travado",
      travou: "Há contatos, mas poucos fecham: 0 de 3 esperados.",
    });
  });
  it("nada aconteceu: o problema é o começo do funil", () => {
    expect(placar({}).travou).toMatch(/^Chegaram poucos contatos/);
  });
  it("no começo da semana cobra só a parte que já passou; meta pequena não vira alarme", () => {
    expect(placar({ contatos: 7, bons: 3 }, 2 / 7).situacao).toBe("no-ritmo");
    const pequena = { contatos: 2, bons: 1, clientes: 1, verbaCents: 0 };
    expect(placar({}, 1 / 7, pequena)).toMatchObject({
      situacao: "no-ritmo",
      travou: expect.stringMatching(/cedo/),
    });
  });
  it("sem meta, diz que falta; quem precisa de ajuda vem primeiro", () => {
    const sem = placar({ contatos: 5 }, 1, null);
    expect(sem.situacao).toBe("sem-meta");
    const bem = placar({ contatos: 24, bons: 10, clientes: 3 });
    expect(naOrdemDoPlacar([bem, sem, placar({})]).map((x) => x.situacao)).toEqual([
      "travado",
      "sem-meta",
      "no-ritmo",
    ]);
  });
});
