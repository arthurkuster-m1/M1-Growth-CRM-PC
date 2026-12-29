import { describe, expect, it } from "vitest";

import {
  alvoDoPeriodo,
  metaDoMes,
  pagaTodoMes,
  planoDaMeta,
  prazoEmTexto,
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
    expect(ritmoParaOPrazo(10, 5)).toBe(2);
    expect(ritmoParaOPrazo(10, 3)).toBe(4);
    expect(ritmoParaOPrazo(10, 0)).toBe(10);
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
