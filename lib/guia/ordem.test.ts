import { describe, expect, it } from "vitest";

import { naOrdem } from "./ordem";

const ids = (l: Array<{ id: string }>) => l.map((x) => x.id).join("");
const lista = ["a", "b", "c"].map((id) => ({ id }));

describe("naOrdem", () => {
  it("sem ordem guardada, segue o catálogo", () => {
    expect(ids(naOrdem(lista, undefined))).toBe("abc");
    expect(ids(naOrdem(lista, {}))).toBe("abc");
  });
  it("segue a ordem guardada", () => {
    expect(ids(naOrdem(lista, { c: 0, a: 1, b: 2 }))).toBe("cab");
  });
  it("não mexe na lista recebida", () => {
    naOrdem(lista, { c: 0, a: 1, b: 2 });
    expect(ids(lista)).toBe("abc");
  });
});
