import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/marketing/origem-da-campanha-servidor", () => ({
  primeiraEtapaDoFunil: async () => "primeira",
}));
vi.mock("@/lib/webhooks/qualificacao-da-captacao", () => ({ etapaDeMql: async () => "mql" }));

import { completarLeadDaCaptacao } from "./completar-lead";

const escritas: { tabela: string; patch: Record<string, unknown>; filtros: unknown[][] }[] = [];
let lead: Record<string, unknown> | null;
let contato: Record<string, unknown>;
let recusa: { message: string } | null;

const db = {
  from: (tabela: string) => {
    let escrita: (typeof escritas)[number] | null = null;
    const q: Record<string, unknown> = {
      select: () => q,
      update: (patch: Record<string, unknown>) => {
        escritas.push((escrita = { tabela, patch, filtros: [] }));
        return q;
      },
      eq: (...f: unknown[]) => (escrita?.filtros.push(f), q),
      maybeSingle: async () => ({ data: tabela === "contacts" ? contato : lead, error: null }),
      then: (r: (v: unknown) => void) => r({ error: tabela === "crm_leads" ? recusa : null }),
    };
    return q;
  },
} as unknown as SupabaseClient;

const completar = (qualificado = false, name: string | null = "Bia") =>
  completarLeadDaCaptacao(db, {
    organizationId: "org",
    webhookSourceId: "fonte",
    leadId: "lead",
    mapeado: {
      name,
      phone: "+5511912345678",
      email: "bia@exemplo.test",
      custom_fields: { respostas_Verba: "Tenho" },
      source_metadata: {},
    },
    qualificado,
  });

beforeEach(() => {
  escritas.length = 0;
  recusa = null;
  contato = { name: "+5511912345678", email: null };
  lead = {
    id: "lead",
    title: "+5511912345678",
    status: "open",
    contact_id: "contato",
    pipeline_id: "funil",
    stage_id: "primeira",
    custom_fields: { nota: "da equipe" },
    source_metadata: { webhook_source_id: "fonte", utm_source: "meta" },
  };
});

describe("o formulário que chega em partes", () => {
  it("junta as respostas, dá o nome que faltava e leva o qualificado para MQL", async () => {
    expect(await completar(true)).toBe(true);
    expect(escritas[0]!.patch).toMatchObject({
      title: "Bia",
      stage_id: "mql",
      custom_fields: { nota: "da equipe", respostas_Verba: "Tenho" },
      source_metadata: { utm_source: "meta", qualificado_na_captacao: true },
    });
    expect(escritas.slice(1).map((e) => e.patch)).toEqual([
      { name: "Bia" },
      { email: "bia@exemplo.test" },
    ]);
    for (const e of escritas) expect(e.filtros).toContainEqual(["organization_id", "org"]);
  });

  it("não desfaz o que a equipe já mudou", async () => {
    lead = { ...lead, title: "Bia da clínica", stage_id: "reuniao" };
    contato = { name: "Bia da clínica", email: "certo@exemplo.test" };
    await completar(true);
    expect(escritas[0]!.patch).not.toHaveProperty("title");
    expect(escritas[0]!.patch).not.toHaveProperty("stage_id");
    expect(escritas).toHaveLength(1);
  });

  it("não toca em lead que veio de outra fonte", async () => {
    lead = { ...lead, source_metadata: { webhook_source_id: "outra" } };
    expect(await completar(true)).toBe(true);
    expect(escritas).toHaveLength(0);
  });

  it("banco recusou: avisa, para a página tentar de novo", async () => {
    recusa = { message: "x" };
    expect(await completar()).toBe(false);
  });
});
