import { describe, expect, it } from "vitest";

import { amanhaCedo, esperaPeloLimite, lerProtecoes, paraGravar } from "./protecoes";

const LIVRE = { pausadas: null, limitePorLead: null, limiteDaEmpresa: null, modoDeTeste: false };

describe("lerProtecoes", () => {
  it.each([undefined, null, "x", [], {}, { ai_decide: false }])("%j = sem proteção", (v) => {
    expect(lerProtecoes(v)).toEqual(LIVRE);
  });
  it("lixo num campo não derruba os outros", () => {
    expect(
      lerProtecoes({ pausadas: true, limite_por_lead_dia: -2, limite_da_empresa_dia: 100 }),
    ).toEqual({ ...LIVRE, limiteDaEmpresa: 100 });
  });
  it("o que grava é o que lê, e só o que mudou é gravado", () => {
    const tudo = {
      pausadas: { em: "2026-12-24T10:00:00Z", por: "Ana" },
      limitePorLead: 3,
      limiteDaEmpresa: 200,
      modoDeTeste: true,
    };
    expect(lerProtecoes(paraGravar(tudo))).toEqual(tudo);
    expect(paraGravar({ limitePorLead: null })).toEqual({ limite_por_lead_dia: null });
  });
});

describe("limite do dia", () => {
  /** Conta 5 mensagens da empresa e 2 do lead; anota os filtros. */
  function banco() {
    const filtros: Array<[string, unknown]> = [];
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push([c, v]), q),
      neq: () => q,
      gte: (c: string, v: unknown) => (filtros.push([c, v]), q),
      then: (ok: (r: unknown) => unknown) =>
        ok({ count: filtros.some(([c]) => c === "contact_id") ? 2 : 5, error: null }),
    };
    return { db: { from: () => ((filtros.length = 0), q) } as never, filtros };
  }
  const agora = new Date("2026-12-24T23:30:00Z"); // 20h30 em São Paulo
  const estado = { ...LIVRE, fuso: "America/Sao_Paulo" };

  it("sem limite não consulta nada", async () => {
    expect(await esperaPeloLimite({} as never, "o", "c", estado, agora)).toBeNull();
  });
  it("o lead que já recebeu o limite espera a manhã seguinte, no fuso da empresa", async () => {
    const { db } = banco();
    const r = await esperaPeloLimite(db, "o", "c", { ...estado, limitePorLead: 2 }, agora);
    expect(r).toEqual({ ate: "2026-12-25T11:00:00.000Z", motivo: "limite_por_lead" });
  });
  it("conta desde a meia-noite do fuso, só as automáticas e só da empresa", async () => {
    const { db, filtros } = banco();
    expect(await esperaPeloLimite(db, "o", "c", { ...estado, limitePorLead: 3 }, agora)).toBeNull();
    expect(filtros).toContainEqual(["organization_id", "o"]);
    expect(filtros).toContainEqual(["metadata->>automatica", "true"]);
    expect(filtros).toContainEqual(["created_at", "2026-12-24T03:00:00.000Z"]);
  });
  it("aviso para a equipe não gasta o limite do lead, mas entra no da empresa", async () => {
    const lead = { ...estado, limitePorLead: 1 };
    expect(await esperaPeloLimite(banco().db, "o", null, lead, agora)).toBeNull();
    const r = await esperaPeloLimite(banco().db, "o", null, { ...lead, limiteDaEmpresa: 5 }, agora);
    expect(r?.motivo).toBe("limite_da_empresa");
  });
  it("de madrugada, «amanhã cedo» é o dia seguinte e não o mesmo dia", () => {
    expect(amanhaCedo(new Date("2026-12-24T04:00:00Z"), "America/Sao_Paulo").toISOString()).toBe(
      "2026-12-25T11:00:00.000Z",
    );
  });
});
