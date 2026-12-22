import { describe, expect, it } from "vitest";
import { mascaraValor } from "./CelulaTexto";

describe("máscara de valor da tabela em massa", () => {
  it("a vírgula entra sozinha", () => {
    expect(mascaraValor("5")).toBe("0,05");
    expect(mascaraValor("12180")).toBe("121,80");
    expect(mascaraValor("121,805")).toBe("1.218,05");
    expect(mascaraValor("")).toBe("");
  });
  it("negativo e conta", () => {
    expect(mascaraValor("-")).toBe("-");
    expect(mascaraValor("-6178")).toBe("-61,78");
    expect(mascaraValor("=16+105,80")).toBe("=16+105,80");
  });
});
