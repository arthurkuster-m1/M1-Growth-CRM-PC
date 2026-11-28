import { describe, expect, it } from "vitest";

import { CAMINHO_DA_FASE0, rotaLiberadaNaTrava, travaAtiva } from "./trava";

describe("rotas liberadas na trava", () => {
  it("o Guia (a Fase 0) e as portas essenciais ficam abertas", () => {
    for (const r of [
      "/app/guia",
      "/app/guia/qualquer",
      "/app/settings/profile",
      "/app/settings/security",
      "/app/settings/tenant",
      "/app/team",
      "/app/team/convites",
    ]) {
      expect(rotaLiberadaNaTrava(r), r).toBe(true);
    }
  });

  it("o resto do app fica fechado", () => {
    for (const r of [
      "/app",
      "/app/inicio",
      "/app/inbox",
      "/app/clientes",
      "/app/marketing/estrategia",
      "/app/settings",
    ]) {
      expect(rotaLiberadaNaTrava(r), r).toBe(false);
    }
  });

  it("compara por segmento: parecido não vale", () => {
    expect(rotaLiberadaNaTrava("/app/guias")).toBe(false);
    expect(rotaLiberadaNaTrava("/app/guia-secreto")).toBe(false);
    expect(rotaLiberadaNaTrava("/app/teams")).toBe(false);
  });

  it("ignora a query string", () => {
    expect(rotaLiberadaNaTrava("/app/guia?aba=fase0")).toBe(true);
    expect(rotaLiberadaNaTrava("/app/inbox?x=/app/guia")).toBe(false);
  });

  it("o destino da trava é uma rota liberada (nunca cria laço)", () => {
    expect(rotaLiberadaNaTrava(CAMINHO_DA_FASE0)).toBe(true);
  });
});

describe("quando a trava vale", () => {
  const base = { disponivel: true, exigida: true, liberadoEm: null };
  it("exigida e ainda não liberada", () => {
    expect(travaAtiva(base)).toBe(true);
  });
  it("liberada, não exigida ou sem a migration: não trava", () => {
    expect(travaAtiva({ ...base, liberadoEm: "2026-11-28T12:00:00Z" })).toBe(false);
    expect(travaAtiva({ ...base, exigida: false })).toBe(false);
    expect(travaAtiva({ ...base, disponivel: false })).toBe(false);
  });
  it("sem dado, o app abre", () => {
    expect(travaAtiva(null)).toBe(false);
    expect(travaAtiva(undefined)).toBe(false);
  });
});
