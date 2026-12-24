import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { resolverAssuntosDosAvisos } from "./inbox-assunto";

vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn() } }));

const ORG = "org-1";
type Linha = Record<string, string | null>;

function leitor(tabelas: Record<string, Linha[]>, quebrada?: string) {
  const consultas: string[] = [];
  const client = {
    from(tabela: string) {
      let linhas = tabelas[tabela] ?? [];
      const filtros: string[] = [];
      consultas.push(tabela);
      const chain = {
        select: () => chain,
        order: () => chain,
        eq: (k: string, v: string) => {
          filtros.push(`${k}=${v}`);
          return chain;
        },
        in: (k: string, ids: string[]) => {
          linhas = linhas.filter((l) => ids.includes(l[k] ?? ""));
          return chain;
        },
        then: (ok: (d: unknown) => unknown) => {
          expect(filtros).toContain(`organization_id=${ORG}`);
          return Promise.resolve(
            tabela === quebrada
              ? { data: null, error: { message: "x" } }
              : { data: linhas, error: null },
          ).then(ok);
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
  return { client, consultas };
}

const aviso = (ref_kind: string | null, ref_id: string | null, extra = {}) => ({
  kind: "handoff",
  ref_kind,
  ref_id,
  destination: { estado: "disponivel" as const, rotulo: "Abrir", href: "/x" },
  ...extra,
});

const BANCO = {
  conversations: [
    { id: "cv1", contact_id: "p1" },
    { id: "cv2", contact_id: "p2" },
  ],
  agent_cases: [{ id: "caso1", conversation_id: "cv1", lead_id: null }],
  contacts: [
    { id: "p1", name: "Maria Souza", display_name: null, phone_number: "+5511988887777" },
    { id: "p2", name: null, display_name: "João", phone_number: null },
  ],
  crm_leads: [
    { id: "l1", title: "Plano anual", contact_id: "p1", pipeline_id: "f1", stage_id: "e1" },
  ],
  crm_pipelines: [{ id: "f1", name: "Vendas" }],
  crm_stages: [{ id: "e1", name: "Proposta" }],
  channel_sessions: [{ id: "w1", display_name: "WhatsApp Recepção", phone_number: null }],
};

describe("resolverAssuntosDosAvisos", () => {
  it("conversa e caso do mesmo lead têm o mesmo assunto, com oportunidade, etapa e ficha", async () => {
    const [conversa, caso] = await resolverAssuntosDosAvisos(leitor(BANCO).client, ORG, [
      aviso("conversation", "cv1"),
      aviso("agent_case", "caso1", { kind: "case_stale" }),
    ]);
    expect(conversa!.assunto).toMatchObject({
      chave: "pessoa:p1",
      tipo: "pessoa",
      nome: "Maria Souza",
      negocio: { titulo: "Plano anual", onde: "Vendas › Proposta" },
      ficha: { href: "/app/leads/l1" },
    });
    expect(conversa!.assunto!.telefone).toContain("98888");
    expect(caso!.assunto!.chave).toBe("pessoa:p1");
  });

  it("contato sem oportunidade leva à ficha do contato", async () => {
    const [i] = await resolverAssuntosDosAvisos(leitor(BANCO).client, ORG, [
      aviso("conversation", "cv2"),
    ]);
    expect(i!.assunto).toMatchObject({
      nome: "João",
      negocio: null,
      ficha: { href: "/app/contacts/p2" },
    });
  });

  it("conexão tem nome próprio e não tem ficha de lead", async () => {
    const [i] = await resolverAssuntosDosAvisos(leitor(BANCO).client, ORG, [
      aviso("channel_session", "w1", { kind: "qr_rescan" }),
    ]);
    expect(i!.assunto).toMatchObject({ tipo: "conexao", nome: "WhatsApp Recepção", ficha: null });
    // "Peça a quem administra…" não é recado para quem já pode abrir.
    expect(i!.orientacao).toBeNull();
  });

  it("destino negado ou sem referência não busca nem revela nome", async () => {
    const l = leitor(BANCO);
    const itens = await resolverAssuntosDosAvisos(l.client, ORG, [
      aviso("conversation", "cv1", { destination: { estado: "indisponivel", orientacao: "" } }),
      aviso(null, null),
    ]);
    expect(itens.map((i) => i.assunto)).toEqual([null, null]);
    expect(l.consultas).toEqual([]);
  });

  it("falha numa leitura não derruba os avisos: eles saem sem o nome", async () => {
    const [i] = await resolverAssuntosDosAvisos(leitor(BANCO, "conversations").client, ORG, [
      aviso("conversation", "cv1"),
    ]);
    expect(i).toMatchObject({ assunto: null, ref_id: "cv1" });
  });
});
