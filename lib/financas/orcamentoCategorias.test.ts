import { describe, expect, it } from "vitest";
import {
  chaveOrc,
  dividirNoAno,
  mediasDos12Meses,
  orcamentoDoMes,
  orcamentoLivre,
  previsaoDoAno,
  ultimos12Meses,
} from "./orcamentoCategorias";
import type { ItemHistorico } from "./historico";

const item = (mes: string, categoriaId: string, valor: number): ItemHistorico => ({
  id: `${mes}${categoriaId}${valor}`,
  mes,
  tipo: "saida",
  valor,
  previsto: false,
  categoriaId,
});

describe("orçamento por categoria", () => {
  it("só existe onde foi definido", () => {
    const o = { [chaveOrc("v", "2027-01")]: 50000 };
    expect(orcamentoDoMes(o, "v", "2027-01")).toBe(50000);
    expect(orcamentoDoMes(o, "v", "2027-02")).toBeNull();
    expect(orcamentoDoMes(o, null, "2027-01")).toBeNull();
  });
  it("os últimos 12 meses fechados", () => {
    expect(ultimos12Meses("2027-01")).toEqual({ de: "2026-01", ate: "2027-01" });
    expect(ultimos12Meses("2026-12")).toEqual({ de: "2025-12", ate: "2026-12" });
  });
  it("média = soma dos 12 meses fechados ÷ 12 (fora da janela não conta)", () => {
    const m = mediasDos12Meses(
      [
        item("2026-03", "v", 120000),
        item("2026-11", "v", 120000),
        item("2025-12", "v", 999999),
        item("2027-01", "v", 999999),
        item("2026-05", "a", 6000),
      ],
      "2027-01",
    );
    expect(m.get("v")).toBe(20000);
    expect(m.get("a")).toBe(500);
  });
  it("previsão do ano: orçamento onde existe, média onde não; meses passados valem o gasto real", () => {
    const orcamentos = { [chaveOrc("v", "2027-01")]: 50000, [chaveOrc("v", "2027-02")]: 60000 };
    const medias = new Map([
      ["v", 20000],
      ["a", 1000],
    ]);
    const gastoDoMes = Array(12).fill(0);
    const p = previsaoDoAno({
      ano: 2027,
      mesAtual: "2027-01",
      categorias: ["v", "a"],
      orcamentos,
      medias,
      gastoDoMes,
    });
    expect(p.porMes[0]).toBe(51000); // v: orçamento 500 + a: média 10
    expect(p.porMes[1]).toBe(61000);
    expect(p.porMes[2]).toBe(21000); // sem orçamento: só médias
    expect(p.total).toBe(51000 + 61000 + 21000 * 10);
    expect(p.deOrcamento).toBe(110000);
    const passado = previsaoDoAno({
      ano: 2026,
      mesAtual: "2026-06",
      categorias: ["v"],
      orcamentos: {},
      medias: new Map([["v", 20000]]),
      gastoDoMes: Array(12).fill(5000),
    });
    expect(passado.porMes[0]).toBe(5000); // mês fechado: o real
    expect(passado.porMes[6]).toBe(20000); // mês futuro: média
  });
  it("mês atual: vale o maior entre a previsão e o que já está lançado", () => {
    const g = Array(12).fill(0);
    g[0] = 90000;
    const p = previsaoDoAno({
      ano: 2027,
      mesAtual: "2027-01",
      categorias: ["v"],
      orcamentos: { [chaveOrc("v", "2027-01")]: 50000 },
      medias: new Map(),
      gastoDoMes: g,
    });
    expect(p.porMes[0]).toBe(90000);
  });
  it("orçamento livre: só entram as categorias que têm orçamento", () => {
    const o = { [chaveOrc("v", "2027-01")]: 50000, [chaveOrc("a", "2027-01")]: 20000 };
    expect(
      orcamentoLivre(o, "2027-01", [
        { categoriaId: "v", total: 30000 },
        { categoriaId: "x", total: 99999 },
      ]),
    ).toEqual({ total: 50000, gasto: 30000, livre: 20000 });
    expect(
      orcamentoLivre(o, "2027-01", [
        { categoriaId: "v", total: 70000 },
        { categoriaId: "a", total: 5000 },
      ]),
    ).toEqual({ total: 70000, gasto: 75000, livre: -5000 });
    expect(orcamentoLivre(o, "2027-01", [{ categoriaId: "x", total: 1 }])).toBeNull();
  });
});

describe("orçamento do ano", () => {
  it("divide por 12 e a soma fecha", () => {
    expect(dividirNoAno(120000)).toEqual(Array(12).fill(10000));
    const p = dividirNoAno(100000);
    expect(p.reduce((a, b) => a + b, 0)).toBe(100000);
    expect(p[0]).toBe(8334);
    expect(p[11]).toBe(8333);
  });
});

import { redistribuirAnual } from "./orcamentoCategorias";
describe("redistribuirAnual", () => {
  it("3.000 no ano, janeiro 2.000: o resto vai para os outros 11 meses", () => {
    const base = Array(12).fill(250);
    const r = redistribuirAnual(base, 300000, [], 0, 200000);
    expect(r.valores[0]).toBe(200000);
    expect(r.valores.reduce((a, b) => a + b, 0)).toBe(300000);
    expect(r.fixos).toEqual([0]);
  });
  it("meses já ajustados à mão ficam como estão", () => {
    const r1 = redistribuirAnual(Array(12).fill(25000), 300000, [], 0, 200000);
    const r2 = redistribuirAnual(r1.valores, 300000, r1.fixos, 1, 10000);
    expect(r2.valores[0]).toBe(200000);
    expect(r2.valores[1]).toBe(10000);
    expect(r2.valores.reduce((a, b) => a + b, 0)).toBe(300000);
  });
  it("todos ajustados: o total vira a soma", () => {
    const r = redistribuirAnual(
      Array(12).fill(100),
      1200,
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      11,
      500,
    );
    expect(r.total).toBe(1100 + 500);
  });
});
