import { describe, expect, it } from "vitest";

import { NADA_MEDIDO, calcularCaminho, type MedidoNoCrm } from "./caminho";
import {
  alvoDoMes,
  comRascunho,
  contaDaMeta,
  definirOrigem,
  esforcoPara,
  metaOficial,
  mudancasDe,
  porqueDoPrazo,
  temMetaOficial,
  tituloDoPrazo,
  type Rascunho,
} from "./calculadora-do-caminho";
import { perguntaPorId, valorValido, type RespostasDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
const CRM_ZERADO = { contatos: 0, vendas: 0, contatosDeAnuncio: 0, gastoCents: 0 };
const ZERADA: RespostasDaFase0 = { C6: v("vende"), G0a: v(0), G0b: v(0), G0c: v(0) };
/** R$ 15 mil por mês, contrato de 6 meses a R$ 1.500, até 2 clientes novos por mês. */
const ASSESSORIA: RespostasDaFase0 = {
  ...ZERADA,
  K11: v(1_500_000),
  K12: v(2),
  K13: v("mensal"),
  K16: v(6),
  G6: v(150_000),
  K15: v(0),
};
/** A mesma % de MQL em toda fonte e nos que já chegam. */
const mql = (n: number): Rascunho => ({ K19: n, K31: n, K32: n, K33: n, K34: n });
const conta = (r: RespostasDaFase0, mudou: Rascunho = {}, crm: MedidoNoCrm = CRM_ZERADO) => {
  const c = calcularCaminho(comRascunho(r, mudou), crm);
  return { c, r: contaDaMeta(c) };
};

describe("contaDaMeta", () => {
  it("o exemplo do Arthur: 10 ativos em 5 meses, e quem sai no mês 7 é reposto", () => {
    const { c, r } = conta(ASSESSORIA, { ...mql(10), K20: 20 });
    expect(c.plano).toMatchObject({ ativos: 10, porMes: 2, meses: 5 });
    expect(r).toMatchObject({ mqls: 10, contatos: 100 });
    expect(r.meses[6]).toMatchObject({ entram: 2, saem: 2, ativos: 10 });
    expect(r.repor!.clientes).toBeCloseTo(10 / 6);
    expect(r.repor!.contatos).toBe(84);
  });

  it("1.000 contatos com 10% de MQL viram 100 bons", () => {
    const { r } = conta(ASSESSORIA, { K12: null, ...mql(10), K20: 10 });
    expect(r).toMatchObject({ mqls: 100, contatos: 1_000 });
  });

  it("a verba para cobrir só com anúncio, aplicada, chega no prazo do plano", () => {
    const taxas = { ...mql(40), K20: 25, K21: 1_570, K22: 0, K24: 0 };
    const antes = conta(ASSESSORIA, { ...taxas, K9: 0 });
    expect(antes.r.cenarios!.comTudo.meses).toBeNull();
    expect(antes.r.faltam).toBe(8); // MQL: 20 contatos com 40%
    const depois = conta(ASSESSORIA, { ...taxas, K9: antes.r.verbaSoAnuncio! });
    expect(depois.r.faltam).toBe(0);
    expect(depois.r.cenarios!.comVerba.meses).toBe(5);
  });

  it("verba curta: diz em quanto o faturamento para, em vez de prometer um prazo longo", () => {
    // 40 contatos × 1% = 0,4 cliente por mês × 6 meses = 2,4 ativos
    const { r } = conta(ASSESSORIA, { ...mql(10), K20: 10, K21: 2_500, K9: 100_000 });
    expect(r.cenarios!.comVerba).toMatchObject({ contatos: 40, meses: null, teto: 360_000 });
  });

  it("completar com qualquer fonte cobre exatamente o que falta", () => {
    const base = {
      ...mql(50),
      K31: 80,
      K34: 10,
      K20: 20,
      K21: 2_500,
      K9: 20_000,
      K22: 0,
      K23: 0,
      K24: 0,
    };
    const { c, r } = conta(ASSESSORIA, base);
    expect(r.faltam).toBe(4); // 10 MQL menos 8 contatos de anúncio × 80%
    for (const id of ["anuncios", "conhecidos", "conteudo", "fria"] as const) {
      const { mudanca, texto } = esforcoPara(c, id, r.faltam);
      expect(texto).toMatch(/^\+ /);
      expect(conta(ASSESSORIA, { ...base, ...mudanca }).r.faltam, id).toBe(0);
    }
  });

  it("o exemplo do Arthur: 20 de anúncio já qualificados valem mais que 18 abordados a frio", () => {
    const { c, r } = conta(ASSESSORIA, {
      ...{ K31: 100, K34: 10, K20: 10, K21: 5_000, K9: 100_000 },
      ...{ K22: 0, K23: 0, K24: 18 },
    });
    expect(c.origens.map((o) => o.contatos)).toEqual([20, 0, 0, 18]);
    expect(c.origens.map((o) => Math.round(10 * o.mqls) / 10)).toEqual([20, 0, 0, 1.8]);
    expect(r).toMatchObject({ mqls: 20, total: 38, faltam: 0, custo: 100_000 });
    // só com a prospecção, os mesmos 18 contatos não chegam perto
    expect(conta(ASSESSORIA, { K34: 10, K20: 10, K9: 0, K22: 0, K24: 18 }).r.faltam).toBe(19);
  });

  it("escrever os contatos do anúncio muda a verba, e a que já roda fica", () => {
    const crm = { ...NADA_MEDIDO, contatos: 10, gastoCents: 100_000 };
    const { c } = conta(ASSESSORIA, { K21: 2_000 }, crm);
    expect(definirOrigem(c, "anuncios", 30)).toEqual({ K9: 160_000 });
    const { c: depois } = conta(ASSESSORIA, { K21: 2_000, K9: 160_000 }, crm);
    expect(depois.origens[0]!.contatos).toBe(30);
  });

  it("nenhum zero ou exagero quebra a conta", () => {
    const ids = [
      "K11",
      "K12",
      "K16",
      "K18",
      "K19",
      "K20",
      "K21",
      "K9",
      "K10",
      "K15",
      "K22",
      "K24",
      "K31",
      "K34",
      "K37",
    ];
    for (const base of [{ C6: v("ideia") }, ZERADA, ASSESSORIA])
      for (const id of ids)
        for (const n of [0, 1, 100_000_000]) {
          const { c, r } = conta(base, { [id]: n });
          const tudo = JSON.stringify([c, r]) + porqueDoPrazo(c.plano, c.ticketUsado);
          expect(tudo, `${id} ${n}`).not.toMatch(/NaN|Infinity|∞/);
        }
  });
});

describe("a meta oficial", () => {
  const mudou: Rascunho = {
    K11: 1_500_000,
    K12: 5,
    K13: "mensal",
    K16: 6,
    K18: 150_000,
    K19: 10,
    K20: 12.5,
    K9: 200_000,
    K24: 40,
  };
  it("grava o que mudou e fixa o que ninguém tinha combinado, tudo em perguntas que existem", () => {
    const { c } = conta(ZERADA, mudou);
    const valores = metaOficial(ZERADA, mudou, c);
    expect(valores).toEqual({ ...mudou, K21: 2_500, K31: 50, K32: 30, K33: 70, K34: 10 });
    for (const [id, valor] of Object.entries(valores))
      expect(valorValido(perguntaPorId(id)!, valor), id).toBe(true);
  });

  it("salva, é a mesma em todo lugar: Caminho e alvo das Perguntas iniciais", () => {
    const antes = conta(ZERADA, mudou);
    const gravadas = comRascunho(ZERADA, metaOficial(ZERADA, mudou, antes.c));
    expect(temMetaOficial(ZERADA)).toBe(false);
    expect(temMetaOficial(gravadas)).toBe(true);
    const depois = conta(gravadas);
    expect(depois.r).toEqual(antes.r);
    expect(alvoDoMes(gravadas)).toMatchObject({
      vendasNecessarias: 5,
      leadsNecessarios: depois.r.contatos,
    });
    expect(metaOficial(gravadas, {}, depois.c)).toEqual({});
  });

  it("depois de combinada, o que o CRM mede muda o hoje, e não a meta", () => {
    const gravadas = { ...comRascunho(ZERADA, mudou), K17: v("crm") };
    const c = calcularCaminho(gravadas, { ...CRM_ZERADO, avaliados: 100, mqls: 40, contatos: 50 });
    expect(c.numeros.mql).toEqual({ valor: 40, origem: "crm" });
    expect(c.mqlUsada).toBe(10);
  });

  it("voltar ao valor gravado não é mudança; limpar o que existe é", () => {
    expect(mudancasDe(ASSESSORIA, { K12: 2, K16: 6 })).toEqual({});
    expect(mudancasDe(ASSESSORIA, { K12: null, K22: null })).toEqual({ K12: null });
  });
});

describe("o prazo em palavras", () => {
  const texto = (mudou: Rascunho) => {
    const { c } = conta(ASSESSORIA, mudou);
    return `${tituloDoPrazo(c.plano)}. ${porqueDoPrazo(c.plano, c.ticketUsado)}`;
  };
  it("com saída, sem saída, sem fôlego e venda única", () => {
    expect(texto({})).toBe(
      "Você chega em 5 meses. A meta pede 10 clientes ativos, a R$ 1.500 por mês. Como cada um fica 6 meses, depois da meta entram em média 1,7 clientes novos por mês só para repor quem sai.",
    );
    expect(texto({ K16: null })).toMatch(/supõe que ninguém sai/);
    expect(texto({ K12: 1 })).toMatch(
      /não se sustenta.*o máximo é R\$ 9\.000 por mês.*receba 2 por mês ou faça cada um ficar 10 meses/,
    );
    expect(texto({ K13: "unico" })).toMatch(/não cabe.*no máximo R\$ 3\.000/);
  });
});
