// De quem é o agendamento: o carimbo do tipo manda, o lead da campanha vem depois, e ninguém conta
// duas vezes.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { tipoDaCampanha } from "@/lib/agenda/campanha-do-tipo";

import { agendamentosDaCampanha, contarAgendamentos } from "./agendamentos-da-campanha";
import { crmDaCampanhaPorDia } from "./crm-por-dia";

type Linha = Record<string, unknown>;

/** Um banco pequeno que APLICA os filtros: sem eles o teste mediria o dublê. */
function banco(tabelas: Record<string, Linha[]>, semColuna = false) {
  return {
    from(tabela: string) {
      const filtros: Array<(l: Linha) => boolean> = [];
      let erro: { code: string; message: string } | null = null;
      const usa = (coluna: string) => {
        if (semColuna && tabela.startsWith("calendar_") && coluna === "demand_campaign_id")
          erro = { code: "42703", message: "coluna não existe" };
      };
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        or: () => q,
        neq: () => q,
        eq: (c: string, v: unknown) => (usa(c), filtros.push((l) => l[c] === v), q),
        in: (c: string, v: unknown[]) => (usa(c), filtros.push((l) => v.includes(l[c])), q),
        not: (c: string) => (usa(c), filtros.push((l) => l[c] != null), q),
        then: (r: (v: unknown) => void) =>
          r(
            erro
              ? { data: null, error: erro }
              : {
                  data: (tabelas[tabela] ?? []).filter((l) => filtros.every((f) => f(l))),
                  error: null,
                },
          ),
      };
      return q;
    },
  } as unknown as SupabaseClient;
}

const ORG = "org";
const ap = (
  id: string,
  campanha: string | null,
  contato = id,
  status = "confirmed",
  org = ORG,
) => ({
  id,
  organization_id: org,
  created_at: "2027-03-01T12:00:00Z",
  starts_at: "2027-03-10T12:00:00Z",
  status,
  event_type_id: "t",
  contact_id: contato,
  owner_user_id: null,
  demand_campaign_id: campanha,
});
const vinculo = (target_id: string, lead_id: string) => ({
  organization_id: ORG,
  target_kind: "appointment",
  target_id,
  lead_id,
});
const TABELAS = {
  calendar_appointments: [
    ap("do-tipo", "A", "ana"), // tipo ligado, de alguém que não é lead da campanha
    ap("dos-dois", "A", "bia", "completed"), // tipo ligado E lead da campanha
    ap("do-lead", null, "caio", "no_show"), // só o lead é da campanha
    ap("de-outra", "B", "dora"), // lead da campanha, mas marcado no tipo da campanha B
    ap("alheio", "A", "x", "confirmed", "outra-empresa"),
  ],
  crm_lead_links: [vinculo("dos-dois", "l1"), vinculo("do-lead", "l2"), vinculo("de-outra", "l3")],
  crm_leads: ["l1", "l2", "l3"].map((id) => ({
    id,
    organization_id: ORG,
    pipeline_id: null,
    demand_campaign_id: "A",
    status: "open",
  })),
  crm_lead_activities: [
    ["dos-dois", "l1", "appointment_scheduled"],
    ["dos-dois", "l1", "appointment_completed"],
    ["do-lead", "l2", "appointment_scheduled"],
    ["de-outra", "l3", "appointment_scheduled"],
  ].map(([source_id, lead_id, type]) => ({
    organization_id: ORG,
    source_id,
    lead_id,
    type,
    payload: null,
    performed_at: "2027-03-01T12:00:00Z",
  })),
};

describe("os agendamentos da campanha", () => {
  it("junta o tipo ligado e os leads dela, sem repetir nem pegar os de outra campanha", async () => {
    const lista = await agendamentosDaCampanha(banco(TABELAS), ORG, "A", ["l1", "l2", "l3"]);
    expect(lista.map((a) => a.id).sort()).toEqual(["do-lead", "do-tipo", "dos-dois"]);
    expect(lista.find((a) => a.id === "dos-dois")).toMatchObject({
      lead_id: "l1",
      pelo_tipo: true,
    });
  });

  it("antes da migration, conta pelos leads (como sempre foi)", async () => {
    const lista = await agendamentosDaCampanha(banco(TABELAS, true), ORG, "A", ["l1", "l2", "l3"]);
    expect(lista.map((a) => a.id).sort()).toEqual(["de-outra", "do-lead", "dos-dois"]);
  });

  it("o dia a dia da campanha bate com a mesma conta", async () => {
    const dias = await crmDaCampanhaPorDia(banco(TABELAS), ORG, "A", null, [], "America/Sao_Paulo");
    const soma = (k: "agendamentos" | "reunioes") =>
      [...dias.values()].reduce((s, d) => s + d[k], 0);
    expect(soma("agendamentos")).toBe(3);
    expect(soma("reunioes")).toBe(1);
  });

  it("conta pessoas, e não só horários", () => {
    const base = { comeca_em: "2027-03-10T12:00:00Z" } as const;
    expect(
      contarAgendamentos(
        [
          { ...base, id: "1", contato_id: "ana", situacao: "cancelled" },
          { ...base, id: "2", contato_id: "ana", situacao: "confirmed" },
          { ...base, id: "3", contato_id: "bia", situacao: "completed" },
        ],
        new Date("2027-03-01T00:00:00Z"),
      ),
    ).toEqual({
      agendamentos: 3,
      pessoas: 2,
      realizados: 1,
      faltas: 0,
      cancelados: 1,
      por_vir: 1,
    });
  });
});

describe("o tipo que a marcação sugere", () => {
  const tipos = [{ id: "a" }, { id: "evento" }, { id: "b" }];
  const ligados = new Map([
    ["evento", "C"],
    ["b", "C"],
  ]);
  it("é o ligado à campanha do lead; sem ligação, nenhum", () => {
    expect(tipoDaCampanha(tipos, ligados, "C")?.id).toBe("evento");
    expect(tipoDaCampanha(tipos, ligados, "outra")).toBeNull();
    expect(tipoDaCampanha(tipos, ligados, null)).toBeNull();
  });
});
