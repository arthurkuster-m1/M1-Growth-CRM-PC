import { describe, expect, it } from "vitest";
import { LARGURA_MAXIMA, LARGURA_MINIMA, lerLarguras, limitarLargura } from "./larguras";

describe("larguras das colunas", () => {
  it("limita entre o mínimo e o máximo", () => {
    expect(limitarLargura(10)).toBe(LARGURA_MINIMA);
    expect(limitarLargura(5000)).toBe(LARGURA_MAXIMA);
    expect(limitarLargura(150.4)).toBe(150);
  });
  it("lê o que foi guardado e completa com o padrão; lixo é ignorado", () => {
    const padroes = { nome: 220, total: 150 };
    expect(lerLarguras(JSON.stringify({ nome: 300, total: "x", outra: 9 }), padroes)).toEqual({
      nome: 300,
      total: 150,
    });
    expect(lerLarguras("não é json", padroes)).toEqual(padroes);
    expect(lerLarguras(null, padroes)).toEqual(padroes);
    expect(lerLarguras(JSON.stringify({ nome: 5 }), padroes).nome).toBe(LARGURA_MINIMA);
  });
});
