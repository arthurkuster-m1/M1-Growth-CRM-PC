import { describe, expect, it } from "vitest";

import { parcelasDoContrato, rotinaDaRecorrencia } from "./vendas-contrato";

const p = (number: number, due_on: string, recebida = false, amount_cents = 150_000) => ({
  number,
  due_on,
  amount_cents,
  recebida,
  paid_on: recebida ? due_on : null,
});

describe("contrato com prazo", () => {
  it("6 meses: seis parcelas iguais, uma por mês, a partir da primeira cobrança", () => {
    const r = parcelasDoContrato([], { meses: 6, valorCents: 150_000, inicio: "2026-10-31" });
    expect(r.map((x) => x.due_on)).toEqual([
      "2026-10-31",
      "2026-11-30",
      "2026-12-31",
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
    ]);
    expect(r.every((x) => x.amount_cents === 150_000 && !x.recebida)).toBe(true);
    expect(r.map((x) => x.number)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("renovar: as recebidas ficam com o valor delas e só o que falta é gerado", () => {
    const r = parcelasDoContrato([p(1, "2026-01-10", true, 100_000), p(2, "2026-02-15")], {
      meses: 4,
      valorCents: 200_000,
      inicio: "2030-01-01",
    });
    expect(r.map((x) => [x.due_on, x.amount_cents])).toEqual([
      ["2026-01-10", 100_000],
      ["2026-02-15", 200_000],
      ["2026-03-15", 200_000],
      ["2026-04-15", 200_000],
    ]);
  });

  it("prazo menor apara as últimas abertas e nunca tira uma recebida", () => {
    const tres = [p(1, "2026-01-10", true), p(2, "2026-02-10", true), p(3, "2026-03-10")];
    expect(parcelasDoContrato(tres, { meses: 1, valorCents: 1, inicio: "" })).toHaveLength(2);
  });
});

describe("rotina diária da recorrência", () => {
  const g = (number: number, due_on: string, status = "prevista") => ({ number, due_on, status });

  it("contrato completa até o prazo, contando a cancelada, e não passa dele", () => {
    const tres = [
      g(1, "2026-01-10", "recebida"),
      g(2, "2026-02-10", "cancelada"),
      g(3, "2026-03-10"),
    ];
    expect(rotinaDaRecorrencia(tres, { meses: 6, aFrente: 1, hoje: "2026-03-01" }).gerar).toBe(3);
    expect(rotinaDaRecorrencia(tres, { meses: 3, aFrente: 12, hoje: "2026-03-01" })).toEqual({
      gerar: 0,
      acabou: false,
    });
  });

  it("acaba um mês depois da última parcela, só se nada ficou em aberto", () => {
    const pagas = [g(1, "2026-01-10", "recebida"), g(2, "2026-02-10", "recebida")];
    const em = (hoje: string, l = pagas) =>
      rotinaDaRecorrencia(l, { meses: 2, aFrente: 1, hoje }).acabou;
    expect(em("2026-03-09")).toBe(false);
    expect(em("2026-03-10")).toBe(true);
    expect(em("2026-06-01", [pagas[0]!, g(2, "2026-02-10")])).toBe(false);
  });

  it("sem prazo mantém os meses à frente e nunca acaba; sem parcela válida não cobra", () => {
    const uma = [g(1, "2026-01-10", "recebida")];
    expect(rotinaDaRecorrencia(uma, { meses: null, aFrente: 2, hoje: "2027-01-01" })).toEqual({
      gerar: 2,
      acabou: false,
    });
    expect(rotinaDaRecorrencia([], { meses: 6, aFrente: 1, hoje: "2027-01-01" }).gerar).toBe(0);
  });
});
