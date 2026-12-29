import { describe, expect, it } from "vitest";

import { calcularCaminho, NADA_MEDIDO } from "./caminho";
import {
  paraSalvar,
  resultadoDaConta,
  simulacaoDo,
  type Simulacao,
} from "./calculadora-do-caminho";
import { perguntaPorId, valorValido, type RespostasDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
const CRM_ZERADO = { contatos: 0, vendas: 0, contatosDeAnuncio: 0, gastoCents: 0 };
const ZERADA: RespostasDaFase0 = { C6: v("vende"), G0a: v(0), G0b: v(0), G0c: v(0) };
/** R$ 15 mil por mês, ticket R$ 1.500 todo mês, até 2 clientes novos. */
const ASSESSORIA: RespostasDaFase0 = {
  ...ZERADA,
  K11: v(1_500_000),
  K12: v(2),
  K13: v("mensal"),
  G6: v(150_000),
  K15: v(0),
};
const conta = (r: RespostasDaFase0, mudou: Partial<Simulacao> = {}, crm = CRM_ZERADO) => {
  const c = calcularCaminho(r, crm);
  return { c, s: simulacaoDo(c, mudou), r: resultadoDaConta(c, simulacaoDo(c, mudou)) };
};

describe("resultadoDaConta", () => {
  it("o exemplo do Arthur: 2 por mês, 5 meses, e a escada mês a mês", () => {
    const { r } = conta(ASSESSORIA, { mql: 10, fechamento: 20 });
    expect(r.plano).toMatchObject({ porMes: 2, meses: 5 });
    expect(r).toMatchObject({ mqls: 10, contatos: 100, faltamContatos: 100 });
    expect(r.subida).toEqual([300_000, 600_000, 900_000, 1_200_000, 1_500_000]);
  });

  it("1.000 contatos com 10% de MQL viram 100 bons; mudar o MQL muda quantos contatos precisa", () => {
    const { r } = conta(ASSESSORIA, { mql: 10, fechamento: 10, capacidade: null });
    expect(r).toMatchObject({ mqls: 100, contatos: 1_000 });
    expect(r.plano!.meses).toBe(1);
    expect(conta(ASSESSORIA, { mql: 50, fechamento: 10, capacidade: null }).r.contatos).toBe(200);
  });

  it("a verba que falta, aplicada, chega no prazo do plano", () => {
    const mudou = { mql: 40, fechamento: 25, custo: 1_570 };
    const { r } = conta(ASSESSORIA, mudou);
    const com = conta(ASSESSORIA, { ...mudou, verba: r.verbaParaFaltar! }).r;
    expect(com.comAVerba!.meses).toBe(r.plano!.meses);
    expect(conta(ASSESSORIA, { ...mudou, verba: 0 }).r.comAVerba!.meses).toBeNull();
  });

  it("a verba que já roda não traz contato novo", () => {
    const c = calcularCaminho(
      { ...ASSESSORIA, K9: v(100_000) },
      { ...NADA_MEDIDO, gastoCents: 100_000 },
    );
    expect(resultadoDaConta(c, simulacaoDo(c)).comAVerba!.contatosDeAnuncio).toBe(0);
  });

  it("nenhum zero, vazio ou exagero quebra a conta", () => {
    for (const base of [{ C6: v("ideia") }, ZERADA, ASSESSORIA])
      for (const campo of ["meta", "capacidade", "ticket", "mql", "fechamento", "custo", "verba"])
        for (const n of [0, -5, NaN, Infinity]) {
          const { r } = conta(base, { [campo]: n });
          expect(JSON.stringify(r), `${campo} ${n}`).not.toMatch(/NaN|Infinity/);
          for (const x of [r.contatos, r.mqls, r.verbaParaFaltar, r.comAVerba?.clientes])
            if (x !== null && x !== undefined) expect(Number.isFinite(x)).toBe(true);
        }
  });

  it("abre com os mesmos números do plano: uma meta só", () => {
    const { c, s, r } = conta(ASSESSORIA);
    expect(s.meta).toBe(c.numeros.metaMes.valor);
    expect(r.contatos).toBe(c.contatosNecessarios);
    expect(r.plano).toEqual(c.plano);
  });
});

describe("a conversão que a empresa mediu", () => {
  const mede = { ...ASSESSORIA, G0a: v(1), G0b: v(1), G0c: v(1), K6: v(20) };
  it("mudar o MQL reparte a conversão, sem mudar quantos contatos precisa", () => {
    const [todos, metade] = [conta(mede), conta(mede, { mql: 50 })];
    expect(metade.s.fechamento).toBe(40);
    expect(metade.r.contatos).toBe(todos.r.contatos);
  });
});

describe("paraSalvar", () => {
  it("sem mexer em nada, não há o que salvar", () => {
    expect(paraSalvar(calcularCaminho(ASSESSORIA), {})).toEqual({
      valores: {},
      textos: [],
      soSimula: [],
    });
  });

  it("decisões gravam na pergunta; suposições, na hipótese; e o plano passa a usar tudo", () => {
    const mudou: Partial<Simulacao> = {
      meta: 1_500_000,
      capacidade: 5,
      mensal: true,
      ticket: 150_000,
      mql: 10,
      fechamento: 12.5,
      custo: 1_000,
      verba: 200_000,
    };
    const { valores, soSimula } = paraSalvar(calcularCaminho(ZERADA, CRM_ZERADO), mudou);
    expect(valores).toEqual({
      K11: 1_500_000,
      K12: 5,
      K13: "mensal",
      K9: 200_000,
      X7: 150_000,
      X9: 10,
      X3: 12.5,
      X4: 1_000,
    });
    expect(soSimula).toEqual([]);
    for (const [id, valor] of Object.entries(valores))
      expect(valorValido(perguntaPorId(id)!, valor), id).toBe(true);
    const depois = calcularCaminho(
      { ...ZERADA, ...Object.fromEntries(Object.entries(valores).map(([k, x]) => [k, v(x)])) },
      CRM_ZERADO,
    );
    expect(depois.plano).toMatchObject({ porMes: 5, meses: 2 });
    expect(depois.contatosNecessarios).toBe(400);
    expect(paraSalvar(depois, mudou).valores).toEqual({});
  });

  it("nunca troca o que a empresa mediu: fica só na simulação", () => {
    const c = calcularCaminho({
      ...ASSESSORIA,
      G0a: v(1),
      G0b: v(1),
      G0c: v(1),
      K6: v(20),
      K7: v(1_000),
      K14: v(50),
    });
    const x = paraSalvar(c, { ticket: 200_000, mql: 60, fechamento: 90, custo: 500 });
    expect(x.valores).toEqual({});
    expect(x.soSimula).toHaveLength(4);
  });

  it("a meta antiga de 90 dias pede confirmação, e tirar o limite limpa a resposta", () => {
    const { K11: _, ...antiga } = { ...ASSESSORIA, K5: v(4_500_000) };
    expect(paraSalvar(calcularCaminho(antiga), {}).valores).toEqual({ K11: 1_500_000 });
    expect(paraSalvar(calcularCaminho(ASSESSORIA), { capacidade: null }).valores).toEqual({
      K12: null,
    });
  });
});
