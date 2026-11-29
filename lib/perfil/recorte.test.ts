import { describe, expect, it } from "vitest";

import {
  comZoom,
  escalaBase,
  limitar,
  quadradoDeOrigem,
  ZOOM_MAXIMO,
  type Enquadramento,
} from "./recorte";

const LADO = 280;
const CENTRO: Enquadramento = { x: 0, y: 0, zoom: 1 };

describe("enquadramento da foto", () => {
  it("foto paisagem em zoom 1 e no centro: recorta o quadrado do meio", () => {
    const q = quadradoDeOrigem(CENTRO, 4000, 2000, LADO);
    expect(q.sLado).toBeCloseTo(2000);
    expect(q.sy).toBeCloseTo(0);
    expect(q.sx).toBeCloseTo(1000);
  });

  it("não deixa arrastar para além da borda (sem fundo vazio)", () => {
    const e = limitar({ x: 9999, y: 9999, zoom: 1 }, 4000, 2000, LADO);
    // paisagem em zoom 1: sobra só na horizontal
    expect(e.y).toBe(0);
    const folga = (4000 * escalaBase(4000, 2000, LADO) - LADO) / 2;
    expect(e.x).toBeCloseTo(folga);
    const q = quadradoDeOrigem(e, 4000, 2000, LADO);
    expect(q.sx).toBeGreaterThanOrEqual(-1e-6);
    expect(q.sx + q.sLado).toBeLessThanOrEqual(4000 + 1e-6);
  });

  it("zoom maior recorta uma área menor, e o limite do zoom vale", () => {
    const um = quadradoDeOrigem(CENTRO, 1000, 1000, LADO);
    const dois = quadradoDeOrigem({ x: 0, y: 0, zoom: 2 }, 1000, 1000, LADO);
    expect(dois.sLado).toBeCloseTo(um.sLado / 2);
    expect(limitar({ x: 0, y: 0, zoom: 50 }, 1000, 1000, LADO).zoom).toBe(ZOOM_MAXIMO);
    expect(limitar({ x: 0, y: 0, zoom: 0.1 }, 1000, 1000, LADO).zoom).toBe(1);
  });

  it("mudar o zoom mantém o ponto do centro: dar zoom e tirar volta ao mesmo lugar", () => {
    const antes = limitar({ x: 40, y: -30, zoom: 2 }, 1000, 1000, LADO);
    const ida = comZoom(antes, 3, 1000, 1000, LADO);
    const volta = comZoom(ida, 2, 1000, 1000, LADO);
    expect(volta.x).toBeCloseTo(antes.x);
    expect(volta.y).toBeCloseTo(antes.y);
  });

  it("o quadrado de origem sempre cabe dentro da foto, em qualquer arrasto", () => {
    for (const zoom of [1, 1.7, 4]) {
      for (const x of [-1e4, 0, 1e4]) {
        for (const y of [-1e4, 0, 1e4]) {
          const e = limitar({ x, y, zoom }, 3000, 4000, LADO);
          const q = quadradoDeOrigem(e, 3000, 4000, LADO);
          expect(q.sx).toBeGreaterThanOrEqual(-1e-6);
          expect(q.sy).toBeGreaterThanOrEqual(-1e-6);
          expect(q.sx + q.sLado).toBeLessThanOrEqual(3000 + 1e-6);
          expect(q.sy + q.sLado).toBeLessThanOrEqual(4000 + 1e-6);
        }
      }
    }
  });
});
