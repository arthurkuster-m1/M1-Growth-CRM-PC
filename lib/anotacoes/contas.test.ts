import { describe, expect, it } from "vitest";
import { calcularPlanilha, colunaParaIndice, formatarComFormato, formatarNumero, indiceParaColuna, lerNumero, moverSelecao, textoDaCelula } from "@/lib/anotacoes/contas";

const valor = (celulas: string[][], l: number, c: number) => {
  const r = calcularPlanilha(celulas)[l][c];
  return "n" in r ? r.n : "erro" in r ? r.erro : r.t;
};
const conta = (f: string, extra: string[][] = []) => valor([[f], ...extra], 0, 0);

describe("colunas", () => {
  it("converte letras e índices", () => {
    expect(colunaParaIndice("A")).toBe(0);
    expect(colunaParaIndice("AA")).toBe(26);
    expect(indiceParaColuna(0)).toBe("A");
    expect(indiceParaColuna(27)).toBe("AB");
  });
});

describe("lerNumero", () => {
  it("entende o jeito brasileiro de escrever", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("R$ 8.000")).toBe(8000);
    expect(lerNumero("12%")).toBeCloseTo(0.12);
    expect(lerNumero("1234.5")).toBe(1234.5);
    expect(lerNumero("0.5")).toBe(0.5);
    expect(lerNumero("-3")).toBe(-3);
    expect(lerNumero("2,5")).toBe(2.5);
  });
  it("devolve nulo para o que não é número", () => {
    expect(lerNumero("abc")).toBeNull();
    expect(lerNumero("")).toBeNull();
    expect(lerNumero("1,2,3")).toBeNull();
    expect(lerNumero("12abc")).toBeNull();
  });
});

describe("fórmulas", () => {
  it("faz as quatro contas, com precedência e parênteses", () => {
    expect(conta("=1+2*3")).toBe(7);
    expect(conta("=(1+2)*3")).toBe(9);
    expect(conta("=10-4-3")).toBe(3);
    expect(conta("=20/4/5")).toBe(1);
    expect(conta("=2^3^2")).toBe(512);
    expect(conta("=-2+5")).toBe(3);
    expect(conta("=50%")).toBe(0.5);
    expect(conta("=200*10%")).toBe(20);
  });
  it("decimal com vírgula ou ponto, sem erro de ponto flutuante na tela", () => {
    expect(conta("=1,5+1.5")).toBe(3);
    expect(formatarNumero(0.1 + 0.2)).toBe("0,3");
    expect(formatarNumero(1234.5)).toBe("1.234,5");
  });
  it("lê outras células, de qualquer lado", () => {
    const t = [["", "=A2*B2", ""], ["4", "5", ""]];
    expect(valor(t, 0, 1)).toBe(20);
    expect(valor([["3", "=A1+1"]], 0, 1)).toBe(4);
    expect(valor([["=B1*2", "=A1+1"]], 0, 0)).toBe("#CIRC!");
  });
  it("célula vazia vale zero; texto numa conta é erro", () => {
    expect(valor([["=A2+1"], [""]], 0, 0)).toBe(1);
    expect(valor([["=A2+1"], ["oi"]], 0, 0)).toBe("#VALOR!");
  });
  it("funções com intervalo, ignorando texto", () => {
    const t = [["=SOMA(B1:B4)", "10"], ["", "20"], ["", "texto"], ["", "R$ 30"]];
    expect(valor(t, 0, 0)).toBe(60);
    expect(valor([["=MEDIA(B1:B3)", "10"], ["", "20"], ["", "30"]], 0, 0)).toBe(20);
    expect(valor([["=MAX(B1:B3)", "10"], ["", "20"], ["", "30"]], 0, 0)).toBe(30);
    expect(valor([["=MIN(B1:B3;5)", "10"], ["", "20"], ["", "30"]], 0, 0)).toBe(5);
    expect(valor([["=CONT(B1:B3)", "10"], ["", "x"], ["", "30"]], 0, 0)).toBe(2);
    expect(conta("=sum(1;2;3)")).toBe(6);
    expect(conta("=produto(2;3;4)")).toBe(24);
  });
  it("arredonda e tira raiz", () => {
    expect(conta("=ARRED(2,345;2)")).toBe(2.35);
    expect(conta("=ARRED(2,5)")).toBe(3);
    expect(conta("=RAIZ(16)")).toBe(4);
    expect(conta("=RAIZ(-1)")).toBe("#NÚM!");
    expect(conta("=ABS(-7)")).toBe(7);
  });
  it("erros claros e sem quebrar", () => {
    expect(conta("=1/0")).toBe("#DIV/0!");
    expect(conta("=1+")).toBe("#ERRO!");
    expect(conta("=(1+2")).toBe("#ERRO!");
    expect(conta("=FOO(1)")).toBe("#NOME?");
    expect(conta("=ZZ99")).toBe("#REF!");
    expect(conta("=1 $ 2")).toBe("#ERRO!");
    expect(conta("=")).toBe("#ERRO!");
    expect(conta("=MEDIA(B1:B2)", [["", ""]])).toBe("#DIV/0!");
  });
  it("não executa código", () => {
    expect(conta("=constructor.constructor('return 1')()")).toBe("#ERRO!");
    expect(conta("=alert(1)")).toBe("#NOME?");
  });
});

describe("textoDaCelula", () => {
  it("fórmula mostra o valor; o resto fica como digitado", () => {
    const r = calcularPlanilha([["R$ 8.000", "=A1*2"]]);
    expect(textoDaCelula("R$ 8.000", r[0][0])).toBe("R$ 8.000");
    expect(textoDaCelula("=A1*2", r[0][1])).toBe("16.000");
  });
});

describe("formato do número", () => {
  const nbsp = (t: string) => t.replace(/\u00a0/g, " ");
  it("reais, número, inteiro e percentual em pt-BR", () => {
    expect(nbsp(formatarComFormato(1234.5, "reais"))).toBe("R$ 1.234,50");
    expect(nbsp(formatarComFormato(-3, "reais"))).toBe("-R$ 3,00");
    expect(formatarComFormato(1234.567, "numero")).toBe("1.234,57");
    expect(formatarComFormato(2.5, "inteiro")).toBe("3");
    expect(formatarComFormato(0.125, "percentual")).toBe("12,5%");
    expect(formatarComFormato(0.12, "percentual")).toBe("12%");
  });
  it("não mostra -0", () => { expect(nbsp(formatarComFormato(-0.001, "reais"))).toBe("R$ 0,00"); expect(formatarComFormato(-0.4, "inteiro")).toBe("0"); });
  it("vale para número digitado e para fórmula; texto e erro ficam como estão", () => {
    const r = calcularPlanilha([["1500", "=A1*2", "casa", "=1/0", ""]])[0];
    expect(nbsp(textoDaCelula("1500", r[0], "reais"))).toBe("R$ 1.500,00");
    expect(nbsp(textoDaCelula("=A1*2", r[1], "reais"))).toBe("R$ 3.000,00");
    expect(textoDaCelula("casa", r[2], "reais")).toBe("casa");
    expect(textoDaCelula("=1/0", r[3], "reais")).toBe("#DIV/0!");
    expect(textoDaCelula("", r[4], "reais")).toBe("");
    expect(textoDaCelula("1500", r[0])).toBe("1500");   // sem formato: como foi digitado
  });
});

describe("mover a seleção com as setas", () => {
  it("anda uma célula e para na borda", () => {
    expect(moverSelecao(1, 1, "ArrowLeft", 3, 3)).toEqual([1, 0]);
    expect(moverSelecao(1, 1, "ArrowRight", 3, 3)).toEqual([1, 2]);
    expect(moverSelecao(0, 0, "ArrowUp", 3, 3)).toEqual([0, 0]);
    expect(moverSelecao(0, 0, "ArrowLeft", 3, 3)).toEqual([0, 0]);
    expect(moverSelecao(2, 2, "ArrowDown", 3, 3)).toEqual([2, 2]);
    expect(moverSelecao(2, 2, "ArrowRight", 3, 3)).toEqual([2, 2]);
  });
});
