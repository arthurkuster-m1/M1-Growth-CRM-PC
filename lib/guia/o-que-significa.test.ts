import { describe, expect, it } from "vitest";

import { oQueSignifica } from "./o-que-significa";
import { ACOES_BASE } from "./trilha";

describe("o que cada tarefa significa", () => {
  it("toda ação do catálogo tem uma explicação curta e só dela", () => {
    const textos = ACOES_BASE.map((a) => [a.id, oQueSignifica(a)] as const);
    expect(textos.filter(([, t]) => !t || t.length > 220).map(([id]) => id)).toEqual([]);
    expect(new Set(textos.map(([, t]) => t)).size).toBe(ACOES_BASE.length);
  });

  it("ação criada ou renomeada pela agência não recebe o texto de outra", () => {
    const a = ACOES_BASE[0]!;
    expect(oQueSignifica({ ...a, titulo: "Outra coisa" })).toBeNull();
    expect(oQueSignifica({ ...a, propria: true })).toBeNull();
  });
});
