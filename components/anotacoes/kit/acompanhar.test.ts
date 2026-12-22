import { describe, expect, it } from "vitest";
import { rolagemNecessaria } from "./acompanhar";

describe("rolagemNecessaria", () => {
  const vis = { topo: 0, fundo: 400 };
  it("cursor confortável: não rola", () => expect(rolagemNecessaria({ topo: 200, fundo: 222 }, vis, 56)).toBe(0));
  it("cursor perto do teclado: rola para baixo até sobrar a folga", () => expect(rolagemNecessaria({ topo: 360, fundo: 382 }, vis, 56)).toBe(38));
  it("cursor escondido embaixo: rola mais", () => expect(rolagemNecessaria({ topo: 500, fundo: 522 }, vis, 56)).toBe(178));
  it("cursor acima da área visível: rola para cima", () => expect(rolagemNecessaria({ topo: -40, fundo: -18 }, vis, 56)).toBe(-68));
});
