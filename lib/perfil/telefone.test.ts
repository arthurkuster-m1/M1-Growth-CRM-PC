import { describe, expect, it } from "vitest";

import { formatarTelefone } from "./telefone";

describe("formatarTelefone", () => {
  it("monta a máscara aos poucos", () => {
    expect(formatarTelefone("")).toBe("");
    expect(formatarTelefone("1")).toBe("(1");
    expect(formatarTelefone("119")).toBe("(11) 9");
    expect(formatarTelefone("1198765")).toBe("(11) 9876-5");
    expect(formatarTelefone("11987654321")).toBe("(11) 98765-4321");
    expect(formatarTelefone("1134567890")).toBe("(11) 3456-7890");
  });
  it("ignora letras e passa do limite sem quebrar", () => {
    expect(formatarTelefone("(11) 98765-4321 99")).toBe("(11) 98765-4321");
    expect(formatarTelefone("ab11cd")).toBe("(11");
  });
  it("número de fora (com +) só é limpo", () => {
    expect(formatarTelefone("+351 912 345 678")).toBe("+351 912 345 678");
    expect(formatarTelefone("+55abc 11")).toBe("+55 11");
  });
});
