import { describe, expect, it } from "vitest";

import { ehEmBreve } from "./em-breve";

describe("áreas marcadas Em breve", () => {
  it("Automações e Agente de IA já saíram", () => {
    expect(ehEmBreve("/app/automacoes")).toBe(false);
    expect(ehEmBreve("/app/ai")).toBe(false);
  });
  it("o resto não", () => {
    expect(ehEmBreve("/app/inbox")).toBe(false);
    expect(ehEmBreve("/app/financas")).toBe(false);
    expect(ehEmBreve("/app/ai/inbox")).toBe(false);
    expect(ehEmBreve("/app/tarefas?x=1")).toBe(false);
  });
});
