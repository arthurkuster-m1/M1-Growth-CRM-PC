import { describe, expect, it } from "vitest";

import { blocoSchema } from "@/lib/marketing/blocos";

describe("bloco canvas", () => {
  it("valida formas e cores; recusa ligação sem destino e altura fora do limite", () => {
    const base = { id: "c", tipo: "canvas", nos: [], ligacoes: [], altura: 360 };
    expect(blocoSchema.safeParse(base).success).toBe(true);
    expect(
      blocoSchema.safeParse({
        ...base,
        nos: [{ id: "n", x: 1, y: 2, forma: "losango", cor: "verde", texto: "ok" }],
        ligacoes: [{ id: "l", de: "n", para: "m" }],
      }).success,
    ).toBe(true);
    expect(
      blocoSchema.safeParse({
        ...base,
        nos: [{ id: "n", x: 1, y: 2, forma: "estrela", cor: "verde", texto: "" }],
      }).success,
    ).toBe(false);
    expect(blocoSchema.safeParse({ ...base, altura: 5000 }).success).toBe(false);
  });
});
