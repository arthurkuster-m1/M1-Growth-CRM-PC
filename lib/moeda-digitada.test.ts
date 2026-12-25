import { describe, expect, it } from "vitest";

import { centavosDaMoeda, digitarMoeda, normalizarMoeda, textoDaMoeda } from "./moeda-digitada";

/** Um campo de mentira: aplica cada tecla como o navegador faria ("⌫" apaga). */
function campo(inicial = "", opcoes: { aceitaNegativo?: boolean } = {}) {
  let texto = inicial;
  let cursor = inicial.length;
  let peloPonto = false;
  const eu = {
    cursorEm: (n: number) => ((cursor = n), eu),
    teclar: (teclas: string) => {
      for (const k of teclas) {
        const apaga = k === "⌫";
        if (apaga && cursor === 0) continue;
        const agora = apaga
          ? texto.slice(0, cursor - 1) + texto.slice(cursor)
          : texto.slice(0, cursor) + k + texto.slice(cursor);
        const r = digitarMoeda({
          antes: texto,
          agora,
          cursor: apaga ? cursor - 1 : cursor + 1,
          dado: apaga ? null : k,
          tipo: apaga ? "deleteContentBackward" : "insertText",
          peloPonto,
          ...opcoes,
        });
        peloPonto = r.peloPonto;
        texto = r.texto;
        cursor = r.cursor;
      }
      return eu;
    },
    ver: () => `${texto.slice(0, cursor)}|${texto.slice(cursor)}`.replace(/\u00a0/g, " "),
  };
  return eu;
}

describe("dinheiro enquanto se digita", () => {
  it("escreve os reais e o ,00 vem sozinho", () => {
    expect(campo().teclar("1").ver()).toBe("R$ 1|,00");
    expect(campo().teclar("1000").ver()).toBe("R$ 1.000|,00");
    expect(campo().teclar("1234567").ver()).toBe("R$ 1.234.567|,00");
  });
  it("a vírgula ou o ponto levam aos centavos", () => {
    expect(campo().teclar("12,").ver()).toBe("R$ 12,|00");
    expect(campo().teclar("12,5").ver()).toBe("R$ 12,5|0");
    expect(campo().teclar("12,05").ver()).toBe("R$ 12,05|");
    expect(campo().teclar("1249.90").ver()).toBe("R$ 1.249,90|");
    expect(campo().teclar("12,507").ver()).toBe("R$ 12,50|");
    expect(campo().teclar(",5").ver()).toBe("R$ 0,5|0");
    expect(campo().teclar("0,75").ver()).toBe("R$ 0,75|");
  });
  it("o ponto do milhar também vale: o terceiro número depois dele decide", () => {
    expect(campo().teclar("1.50").ver()).toBe("R$ 1,50|");
    expect(campo().teclar("1.500").ver()).toBe("R$ 1.500|,00");
    expect(campo().teclar("1.500,50").ver()).toBe("R$ 1.500,50|");
    expect(campo().teclar("12.000.000,00").ver()).toBe("R$ 12.000.000,00|");
    expect(campo().teclar("1.000").ver()).toBe("R$ 1.000|,00");
    // Depois de apagar ou de uma vírgula, os centavos são centavos.
    expect(campo().teclar("1,500").ver()).toBe("R$ 1,50|");
  });
  it("apagar tira os centavos digitados e depois os reais, até esvaziar", () => {
    const c = campo().teclar("1000,57");
    expect(c.teclar("⌫").ver()).toBe("R$ 1.000,5|0");
    expect(c.teclar("⌫").ver()).toBe("R$ 1.000|,00");
    expect(c.teclar("⌫").ver()).toBe("R$ 100|,00");
    expect(c.teclar("⌫⌫⌫").ver()).toBe("|");
  });
  it("com o cursor no fim de um valor redondo, mexe nos reais", () => {
    const cheio = textoDaMoeda(100_000);
    expect(campo(cheio).teclar("5").ver()).toBe("R$ 10.005|,00");
    expect(campo(cheio).teclar("⌫").ver()).toBe("R$ 100|,00");
  });
  it("corrige no meio sem perder o lugar", () => {
    // "R$ 1|.000,00" + 5
    expect(campo(textoDaMoeda(100_000)).cursorEm(4).teclar("5").ver()).toBe("R$ 15|.000,00");
    // apagar o ponto do milhar só anda o cursor
    expect(campo(textoDaMoeda(100_000)).cursorEm(5).teclar("⌫").ver()).toBe("R$ 1|.000,00");
    // passar pela vírgula com centavos não perde nada
    expect(campo(textoDaMoeda(1_050)).cursorEm(6).teclar("⌫").ver()).toBe("R$ 10|,50");
  });
  it("letras não entram e valor negativo só onde pode", () => {
    expect(campo().teclar("1a0").ver()).toBe("R$ 10|,00");
    expect(campo().teclar("-50").ver()).toBe("R$ 50|,00");
    expect(campo("", { aceitaNegativo: true }).teclar("-50").ver()).toBe("-R$ 50|,00");
    expect(campo("", { aceitaNegativo: true }).teclar("-⌫").ver()).toBe("|");
  });
  it("entende o que é colado", () => {
    const colar = (agora: string) =>
      digitarMoeda({
        antes: "",
        agora,
        cursor: agora.length,
        tipo: "insertFromPaste",
      }).texto.replace(/\u00a0/g, " ");
    expect(colar("1500")).toBe("R$ 1.500,00");
    expect(colar("R$ 1.234,56")).toBe("R$ 1.234,56");
    expect(colar("249.90")).toBe("R$ 249,90");
    expect(colar("1.234")).toBe("R$ 1.234,00");
    expect(colar("12,5")).toBe("R$ 12,50");
  });
  it("vai e volta com os centavos", () => {
    expect(centavosDaMoeda(textoDaMoeda(123_456))).toBe(123_456);
    expect(centavosDaMoeda(textoDaMoeda(-4_590))).toBe(-4_590);
    expect(centavosDaMoeda("")).toBeNull();
    expect(normalizarMoeda("1500,5")).toBe(textoDaMoeda(150_050));
    expect(textoDaMoeda(1_000, "US$").replace(/\u00a0/g, " ")).toBe("US$ 10,00");
  });
});
