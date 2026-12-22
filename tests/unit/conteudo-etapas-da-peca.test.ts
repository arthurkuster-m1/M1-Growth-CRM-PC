// @vitest-environment node
import { describe, expect, it } from "vitest";

import { andamentoDoTexto, excedente, lerEtapas } from "@/lib/conteudo/etapas";
import { edicaoDaPecaSchema } from "@/lib/conteudo/pecas";

describe("andamento das partes da peça", () => {
  it("sem texto é a fazer; com texto é fazendo até o ok à mão", () => {
    expect(andamentoDoTexto(false, true)).toBe("a_fazer");
    expect(andamentoDoTexto(true, undefined)).toBe("fazendo");
    expect(andamentoDoTexto(true, true)).toBe("feito");
  });
  it("conta só o que passou do limite", () => {
    expect(excedente(2200, 2200)).toBe(0);
    expect(excedente(2235, 2200)).toBe(35);
  });
  it("valor estranho no banco vira vazio", () => {
    expect(lerEtapas(null)).toEqual({});
    expect(lerEtapas({ outra: true })).toEqual({});
  });
  it("a edição aceita as marcas e o limite", () => {
    expect(
      edicaoDaPecaSchema.safeParse({ etapas: { roteiro: true }, legenda_limite: 500 }).success,
    ).toBe(true);
    expect(edicaoDaPecaSchema.safeParse({ legenda_limite: 0 }).success).toBe(false);
  });
});
