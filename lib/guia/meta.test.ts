import { describe, expect, it } from "vitest";

import {
  alvoDoPeriodo,
  mesAMes,
  metaDoMes,
  pagaTodoMes,
  planoDaMeta,
  prazoEmTexto,
  ritmoDaMeta,
  ritmoParaOPrazo,
} from "./meta";
import type { RespostasDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
/** O exemplo do Arthur: quer R$ 15 mil por mês, ticket de R$ 1.500, cliente que paga todo mês. */
const base = { meta: 1_500_000, ticket: 150_000, hoje: 0, capacidade: 2, mensal: true };

describe("planoDaMeta, cliente que paga todo mês", () => {
  it("2 clientes por mês chegam em 5 meses; 5 por mês, em 2; sem limite, em 1", () => {
    expect(planoDaMeta(base)).toMatchObject({ clientes: 10, porMes: 2, meses: 5 });
    expect(planoDaMeta({ ...base, capacidade: 5 })).toMatchObject({ porMes: 5, meses: 2 });
    expect(planoDaMeta({ ...base, capacidade: 1_500 })).toMatchObject({ porMes: 10, meses: 1 });
    expect(planoDaMeta({ ...base, capacidade: null })).toMatchObject({ porMes: 10, meses: 1 });
  });

  it("o que já entra por mês encurta o prazo; meta batida é zero", () => {
    expect(planoDaMeta({ ...base, hoje: 900_000 })).toMatchObject({ clientes: 4, meses: 2 });
    expect(planoDaMeta({ ...base, hoje: 1_500_000 })).toMatchObject({ clientes: 0, meses: 0 });
  });

  it("do prazo para o ritmo", () => {
    expect(ritmoParaOPrazo(base, 5)).toBe(2);
    expect(ritmoParaOPrazo(base, 3)).toBe(4);
    expect(ritmoParaOPrazo(base, 0)).toBe(10);
  });
});

describe("o cliente que paga todo mês também sai", () => {
  const seis = { ...base, fica: 6 };
  it("2 por mês ficando 6 meses: chega em 5 e, no mês 7, repõe os 2 que saem", () => {
    const p = planoDaMeta(seis)!;
    expect(p).toMatchObject({ ativos: 10, porMes: 2, meses: 5, teto: null });
    expect(p.repor).toBeCloseTo(10 / 6);
    const meses = mesAMes(seis);
    expect(meses.map((m) => m.entram)).toEqual([2, 2, 2, 2, 2, 0, 2, 2, 2, 2, 2, 0]);
    expect(meses.map((m) => m.saem)).toEqual([0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 0]);
    expect(meses.map((m) => m.ativos)).toEqual([2, 4, 6, 8, 10, 10, 10, 10, 10, 10, 10, 10]);
  });
  it("1 por mês ficando 6 para em 6 clientes: não promete prazo", () => {
    expect(planoDaMeta({ ...seis, capacidade: 1 })).toMatchObject({ meses: null, teto: 900_000 });
    expect(mesAMes({ ...seis, capacidade: 1 }).at(-1)!.ativos).toBe(6);
    expect(prazoEmTexto(planoDaMeta({ ...seis, capacidade: 1 }))).toMatch(/precisa de 10 ativos/);
  });
  it("quem já paga hoje também sai, aos poucos, e a conta conta com isso", () => {
    const comBase = { ...seis, hoje: 600_000 };
    // 4 de hoje saem ao longo de 6 meses: sem saída, seriam 3 meses
    expect(planoDaMeta({ ...comBase, fica: null })!.meses).toBe(3);
    expect(planoDaMeta(comBase)!.meses).toBe(5);
    expect(mesAMes(comBase).at(-1)!.ativos).toBe(10);
  });
  it("já bateu a meta, mas o ritmo não repõe quem sai", () => {
    const p = planoDaMeta({ ...seis, hoje: 1_500_000, capacidade: 1 })!;
    expect(p).toMatchObject({ meses: 0, teto: 900_000 });
  });
  it("o prazo pedido nunca dá um ritmo que não se sustenta", () => {
    expect(ritmoParaOPrazo(seis, 20)).toBe(2);
    expect(ritmoParaOPrazo(seis, 2)).toBe(5);
    for (const fica of [1, 3, 6, 12])
      for (const hoje of [0, 400_000])
        for (const meses of [1, 2, 5, 9]) {
          const e = { ...base, fica, hoje };
          const p = planoDaMeta({ ...e, capacidade: ritmoParaOPrazo(e, meses) })!;
          expect(p.meses, `${fica} ${hoje} ${meses}`).not.toBeNull();
          expect(p.meses!).toBeLessThanOrEqual(meses);
        }
  });
  it("o plano e o mês a mês contam a mesma história", () => {
    for (const fica of [null, 2, 6, 11])
      for (const hoje of [0, 350_000, 900_000])
        for (const capacidade of [null, 1, 2, 3, 7]) {
          const e = { ...base, fica, hoje, capacidade };
          const p = planoDaMeta(e)!;
          const chegou = mesAMes(e, 40).findIndex((m) => m.faturamento >= e.meta - 0.5) + 1;
          if (p.teto === null) expect(p.meses, JSON.stringify(e)).toBe(chegou);
        }
  });
  it("com um ritmo quebrado (o que a verba traz) também funciona", () => {
    expect(ritmoDaMeta(seis, 0.8)).toEqual({ meses: null, teto: 720_000 });
    expect(ritmoDaMeta({ ...seis, fica: null }, 0.8)).toEqual({ meses: 13, teto: null });
    expect(ritmoDaMeta(seis, 0)).toEqual({ meses: null, teto: 0 });
  });
});

describe("planoDaMeta, cliente que paga uma vez", () => {
  it("não promete prazo quando a capacidade não alcança a meta: diz o teto", () => {
    const p = planoDaMeta({ ...base, mensal: false })!;
    expect(p).toMatchObject({ clientes: 10, porMes: 2, meses: null, teto: 300_000 });
    expect(prazoEmTexto(p)).toMatch(/não cabe com 2 clientes novos/);
  });
  it("cabendo, a meta é de todo mês", () => {
    expect(planoDaMeta({ ...base, mensal: false, capacidade: 10 })).toMatchObject({
      meses: 1,
      teto: null,
    });
  });
});

it("sem meta ou sem ticket não há plano, e nada quebra", () => {
  expect(planoDaMeta({ ...base, meta: null })).toBeNull();
  expect(planoDaMeta({ ...base, ticket: 0 })).toBeNull();
  expect(planoDaMeta({ ...base, capacidade: 0, hoje: NaN })).toMatchObject({ meses: 1 });
});

describe("de onde vêm a meta e a forma de pagar", () => {
  it("a meta por mês vence a antiga de 90 dias, que vale dividida por 3", () => {
    expect(metaDoMes({ K5: v(4_500_000) })).toEqual({ valor: 1_500_000, de: "antiga" });
    expect(metaDoMes({ K5: v(4_500_000), X8: v(1), K11: v(2_000_000) })).toEqual({
      valor: 2_000_000,
      de: "resposta",
    });
    expect(metaDoMes({ X8: v(800_000) }).de).toBe("suposta");
  });
  it("paga todo mês: a resposta, depois a cobrança do carro-chefe, depois a recorrência", () => {
    const chefe = (cobranca: string) => ({
      P1: v([{ nome: "A", cobranca, precoCents: 1, margem: null, vendasMes: null, chefe: true }]),
    });
    expect(pagaTodoMes(chefe("mensal"))).toBe(true);
    expect(pagaTodoMes({ ...chefe("mensal"), K13: v("unico") })).toBe(false);
    expect(pagaTodoMes({ ...chefe("unico"), D7: v(["recorrencia"]) })).toBe(false);
    expect(pagaTodoMes({ D7: v(["recorrencia"]) })).toBe(true);
    expect(pagaTodoMes({})).toBe(false);
  });
});

describe("o alvo do mês (com o CAC certo)", () => {
  const r: RespostasDaFase0 = {
    K11: v(10_000_000), // R$ 100 mil por mês
    G6: v(200_000), // ticket R$ 2 mil
    K6: v(5), // 5% dos contatos viram venda
    K7: v(2_000), // R$ 20 por contato
  };
  it("CAC = custo ÷ conversão, não vezes: R$ 20 com 5% dá R$ 400", () => {
    expect(alvoDoPeriodo(r).cacCents).toBe(40_000);
  });
  it("meta ÷ ticket = vendas; ÷ conversão = contatos; × custo = investimento", () => {
    expect(alvoDoPeriodo(r)).toMatchObject({
      vendasNecessarias: 50,
      leadsNecessarios: 1_000,
      investimentoNecessarioCents: 2_000_000,
    });
  });
  it("a capacidade segura o alvo do mês", () => {
    const a = alvoDoPeriodo({ ...r, K12: v(10), K13: v("mensal") });
    expect(a).toMatchObject({ vendasNecessarias: 10, leadsNecessarios: 200 });
  });
  it("dado faltando ou conversão zero deixa nulo só o que depende dele", () => {
    expect(alvoDoPeriodo({ K11: r.K11!, G6: r.G6! })).toEqual({
      cacCents: null,
      vendasNecessarias: 50,
      leadsNecessarios: null,
      investimentoNecessarioCents: null,
    });
    expect(alvoDoPeriodo({ ...r, K6: v(0) }).cacCents).toBeNull();
  });
});
