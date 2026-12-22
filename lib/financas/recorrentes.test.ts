import { describe, expect, it } from "vitest";
import { dataDoRecorrente, limiteDosRecorrentes, mesesAGerar } from "./recorrentes";

describe("recorrentes", () => {
  it("vai até 12 meses depois do mês atual (ou do início, se for mais longe)", () => {
    expect(limiteDosRecorrentes("2026-11")).toBe("2027-11");
    expect(limiteDosRecorrentes("2026-12")).toBe("2027-12");
    expect(limiteDosRecorrentes("2026-11", "2027-02")).toBe("2028-02");
    expect(limiteDosRecorrentes("2026-11", "2026-01")).toBe("2027-11");
  });
  it("início em fevereiro de 2027: já cria de fevereiro de 2027 a fevereiro de 2028", () => {
    const m = mesesAGerar({ ativo: true, inicio_mes: "2027-02", gerado_ate: null }, "2026-11");
    expect(m[0]).toBe("2027-02");
    expect(m[m.length - 1]).toBe("2028-02");
    expect(m).toHaveLength(13);
  });
  it("início agora: do mês atual até 12 meses à frente", () => {
    const m = mesesAGerar({ ativo: true, inicio_mes: "2026-11", gerado_ate: null }, "2026-11");
    expect(m[0]).toBe("2026-11");
    expect(m[m.length - 1]).toBe("2027-11");
    expect(m).toHaveLength(13);
  });
  it("depois, só o que falta; virou o mês, cria mais um", () => {
    expect(
      mesesAGerar({ ativo: true, inicio_mes: "2026-11", gerado_ate: "2027-11" }, "2026-11"),
    ).toEqual([]);
    expect(
      mesesAGerar({ ativo: true, inicio_mes: "2026-11", gerado_ate: "2027-11" }, "2026-12"),
    ).toEqual(["2027-12"]);
  });
  it("app fechado por meses: completa os que ficaram para trás", () => {
    expect(
      mesesAGerar({ ativo: true, inicio_mes: "2026-01", gerado_ate: "2026-09" }, "2026-11"),
    ).toHaveLength(14);
  });
  it("pausado não cria", () => {
    expect(
      mesesAGerar({ ativo: false, inicio_mes: "2026-11", gerado_ate: null }, "2026-11"),
    ).toEqual([]);
  });
  it("dia 31 vale o último dia do mês curto", () => {
    expect(dataDoRecorrente("2026-11", 31)).toBe("2026-11-30");
    expect(dataDoRecorrente("2027-02", 30)).toBe("2027-02-28");
    expect(dataDoRecorrente("2026-12", 10)).toBe("2026-12-10");
  });
});
