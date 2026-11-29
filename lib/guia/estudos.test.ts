import { describe, expect, it } from "vitest";

import { raioXDasRespostas } from "./raio-x";
import { ESTUDOS, etiquetaDaIa, promptDoEstudo } from "./estudos";

describe("estudos", () => {
  const campos = raioXDasRespostas({}, { nicho: "Clínica de estética" });
  it("o prompt traz o estudo e o Raio-X; campo vazio diz não informado", () => {
    const p = promptDoEstudo("persona", campos);
    expect(p).toMatch(/Persona e cliente ideal/);
    expect(p).toMatch(/Clínica de estética/);
    expect(p).toMatch(/\(não informado\)/);
    expect(p).toMatch(/não invente/i);
  });
  it("todo estudo tem prompt próprio", () => {
    const ps = new Set(ESTUDOS.map((e) => promptDoEstudo(e.id, campos)));
    expect(ps.size).toBe(ESTUDOS.length);
  });
  it("a etiqueta diz que é rascunho de IA e a data", () => {
    expect(etiquetaDaIa("2026-11-29T15:00:00Z")).toBe("Rascunho gerado por IA em 29/11/2026");
  });
});
