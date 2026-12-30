import { describe, expect, it } from "vitest";

import { direcaoDoAtalho } from "./atalho-de-navegacao";

const tecla = (code: string, extra: object = {}) => ({
  code,
  altKey: true,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...extra,
});

describe("direcaoDoAtalho", () => {
  it("Alt+J avança e Alt+K volta", () => {
    expect(direcaoDoAtalho(tecla("KeyJ"))).toBe(1);
    expect(direcaoDoAtalho(tecla("KeyK"))).toBe(-1);
  });
  it("sem Alt, ou com outra tecla junto (AltGr é Ctrl+Alt), não faz nada", () => {
    expect(direcaoDoAtalho(tecla("KeyJ", { altKey: false }))).toBe(0);
    expect(direcaoDoAtalho(tecla("KeyJ", { ctrlKey: true }))).toBe(0);
    expect(direcaoDoAtalho(tecla("KeyL"))).toBe(0);
  });
});
