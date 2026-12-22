import { describe, expect, it } from "vitest";
import { contaVazia, descricaoDaConta, fecharConta, operar, totalDaConta } from "./conta";

describe("conta no campo de valor", () => {
  it("soma e subtrai", () => {
    let c = { ...contaVazia(), atual: 10000 };
    c = operar(c, "+");
    c = { ...c, atual: 5000 };
    c = operar(c, "-");
    c = { ...c, atual: 2000 };
    expect(totalDaConta(c)).toBe(13000);
    expect(descricaoDaConta(c)).toBe("100,00 + 50,00 − 20,00 = 130,00");
    const f = fecharConta(c);
    expect(f).toEqual({ termos: [], atual: 13000, neg: false });
  });
  it("menos no começo é valor negativo", () => {
    const c = { ...operar(contaVazia(), "-"), atual: 500 };
    expect(totalDaConta(c)).toBe(-500);
    expect(descricaoDaConta(c)).toBe("");
  });
  it("sem negativo, o menos no começo é ignorado", () => {
    expect(operar(contaVazia(), "-", false)).toEqual(contaVazia());
  });
  it("troca o operador pendente", () => {
    let c = operar({ ...contaVazia(), atual: 1000 }, "+");
    c = operar(c, "-");
    c = { ...c, atual: 300 };
    expect(totalDaConta(c)).toBe(700);
  });
  it("total negativo fecha como negativo", () => {
    const c = fecharConta({ termos: [1000], atual: 3000, neg: true });
    expect(c).toEqual({ termos: [], atual: 2000, neg: true });
  });
});
