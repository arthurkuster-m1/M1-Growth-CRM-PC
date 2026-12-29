import { describe, expect, it } from "vitest";

import { calcularCaminho, NADA_MEDIDO } from "./caminho";
import {
  cenariosDoCaminho,
  paraOPlano,
  resultadoDoCenario,
  type Cenario,
} from "./calculadora-do-caminho";
import { perguntaPorId, valorValido, type RespostasDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
const CRM_ZERADO = { contatos: 0, vendas: 0, contatosDeAnuncio: 0, gastoCents: 0 };
const cenario: Cenario = {
  contatos: 60,
  verba: 100_000,
  custo: 2_500,
  conversao: 20,
  ticket: 50_000,
  meta: 1_500_000,
};
const ZERADA: RespostasDaFase0 = { C6: v("vende"), G0a: v(0), G0b: v(0), G0c: v(0) };

describe("resultadoDoCenario", () => {
  it("contatos × conversão × ticket, somando o que a verba compra", () => {
    expect(resultadoDoCenario(cenario)).toEqual({
      contatosDeAnuncio: 40,
      contatos: 100,
      vendas: 20,
      receitaCents: 1_000_000,
      custoPorVenda: 12_500,
      pctDaMeta: 67,
      paraAMeta: { contatos: 50, verba: 225_000 },
    });
  });

  it("a verba sugerida para a meta, aplicada, bate a meta", () => {
    for (const conversao of [3, 7.5, 10, 29]) {
      const c = { ...cenario, conversao };
      const { paraAMeta } = resultadoDoCenario(c);
      const r = resultadoDoCenario({ ...c, verba: paraAMeta!.verba });
      expect(r.pctDaMeta).toBeGreaterThanOrEqual(100);
      expect(r.paraAMeta).toBeNull();
    }
  });

  it("nenhum zero, vazio ou exagero quebra a conta", () => {
    for (const campo of ["contatos", "verba", "custo", "conversao", "ticket", "meta"] as const)
      for (const n of [0, -5, NaN, Infinity]) {
        const r = resultadoDoCenario({ ...cenario, [campo]: n });
        expect(JSON.stringify(Object.values(r).filter((x) => x !== null))).not.toMatch(/null/);
      }
  });
});

describe("cenariosDoCaminho", () => {
  const abrir = (r: RespostasDaFase0, crm = CRM_ZERADO) =>
    cenariosDoCaminho(calcularCaminho(r, crm));

  it("empresa zerada nunca abre em R$ 0", () => {
    const metas = { G6: v(50_000), K5: v(3_000_000) };
    const casos: RespostasDaFase0[] = [
      { C6: v("ideia") },
      { C6: v("ideia"), ...metas },
      ZERADA,
      { ...ZERADA, ...metas },
      { ...ZERADA, ...metas, K6: v(0) },
      { ...ZERADA, K6: v(0), K10: v(0), K9: v(0), K7: v(0) },
      { ...ZERADA, K10: v(100), ...metas },
      { K2: v(0) },
    ];
    for (const r of casos) {
      const { inicial, lista } = abrir(r);
      expect(resultadoDoCenario(inicial).receitaCents, JSON.stringify(r)).toBeGreaterThan(0);
      expect(lista.map((x) => x.id)).not.toContain("hoje");
      expect(JSON.stringify(lista)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("sem venda e com meta, abre no que bate a meta; sem meta, num exemplo", () => {
    const com = abrir({ C6: v("ideia"), G6: v(50_000), K5: v(3_000_000) });
    expect(com.lista.map((x) => x.id)).toEqual(["meta"]);
    expect(resultadoDoCenario(com.inicial).pctDaMeta).toBe(100);
    expect(abrir({ C6: v("ideia") }).lista.map((x) => x.id)).toEqual(["exemplo"]);
  });

  it("quem já vende parte de hoje, do plano ou da meta, e hoje dá as vendas de hoje", () => {
    const r = { ...ZERADA, G0a: v(12), G0b: v(12), G0c: v(12), G6: v(50_000), K5: v(9_000_000) };
    const { lista } = abrir({ ...r, K6: v(20), K9: v(100_000) });
    expect(lista.map((x) => x.id)).toEqual(["hoje", "plano", "meta"]);
    expect(resultadoDoCenario(lista[0]!.valores).vendas).toBe(12);
    // contatos e conversão que não batem com as vendas: vale a venda contada
    const torto = abrir({ ...r, K6: v(20), K10: v(300) });
    expect(resultadoDoCenario(torto.lista[0]!.valores).vendas).toBeCloseTo(12, 0);
  });

  it("a verba que já está rodando não conta como nova", () => {
    const r = { ...ZERADA, G0a: v(12), G0b: v(12), G0c: v(12), G6: v(50_000), K5: v(9_000_000) };
    const { lista } = abrir({ ...r, K9: v(100_000) }, { ...NADA_MEDIDO, gastoCents: 60_000 });
    expect(lista.find((x) => x.id === "plano")!.valores.verba).toBe(40_000);
  });
});

describe("paraOPlano", () => {
  it("leva como hipótese só o que a empresa não informou, com valores que o banco aceita", () => {
    const c = calcularCaminho({ ...ZERADA, K9: v(100_000) }, CRM_ZERADO);
    const { valores, textos } = paraOPlano(c, { ...cenario, conversao: 12.5 });
    expect(valores).toEqual({ X7: 50_000, X8: 1_500_000, X3: 12.5 });
    expect(textos).toHaveLength(3);
    for (const [id, valor] of Object.entries(valores))
      expect(valorValido(perguntaPorId(id)!, valor), id).toBe(true);
    // depois de gravado, o plano usa os números e não há mais o que levar
    const depois = calcularCaminho(
      {
        ...ZERADA,
        K9: v(100_000),
        ...Object.fromEntries(Object.entries(valores).map(([id, valor]) => [id, v(valor)])),
      },
      CRM_ZERADO,
    );
    expect(depois.alvo).toBe(30);
    expect(paraOPlano(depois, { ...cenario, conversao: 12.5 }).valores).toEqual({});
  });

  it("nunca passa por cima do número informado pela empresa", () => {
    const c = calcularCaminho({
      ...ZERADA,
      G0a: v(12),
      G0b: v(12),
      G0c: v(12),
      G6: v(70_000),
      K5: v(9_000_000),
      K6: v(20),
      K7: v(1_000),
      K9: v(100_000),
    });
    expect(paraOPlano(c, cenario).valores).toEqual({});
    expect(paraOPlano(c, { ...cenario, verba: 200_000 }).valores).toEqual({ K9: 200_000 });
  });
});
