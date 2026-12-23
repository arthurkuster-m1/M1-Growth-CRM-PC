import { describe, expect, it } from "vitest";

import { flowGraphSchema, type FlowGraph } from "./graph-schema";
import { TAG_DE_EXEMPLO } from "./tag-de-exemplo";
import { validateFlowForPublish } from "./validate-publish";

function grafo(action: { type: string; config: Record<string, unknown> }): FlowGraph {
  return flowGraphSchema.parse({
    nodes: [
      { id: "n1", type: "trigger", label: "Gatilho", position: { x: 0, y: 0 }, config: {} },
      {
        id: "n2",
        type: "crm_action",
        label: "Ação",
        position: { x: 0, y: 100 },
        config: { action },
      },
      {
        id: "fim",
        type: "end",
        label: "Fim",
        position: { x: 0, y: 200 },
        config: { outcome: "converted" },
      },
    ],
    edges: [
      { id: "e1", source: "n1", target: "n2", condition: { type: "always" } },
      { id: "e2", source: "n2", target: "fim", condition: { type: "always" } },
    ],
  });
}

const TAG = { type: "add_tag", config: { tags: ["vip"] } };
const ATRIBUIR = {
  type: "assign_owner",
  config: { user_id: "11111111-1111-4111-8111-111111111111" },
};

describe("publicar um fluxo com nó crm_action", () => {
  it("passa na superfície de automação de CRM", () => {
    expect(validateFlowForPublish(grafo(TAG), { surface: "crm_automation" })).toEqual({ ok: true });
  });

  it("é recusado no roteiro de atendimento (o motor dele não o executa), e aceito no follow-up", () => {
    expect(validateFlowForPublish(grafo(TAG), { surface: "followup" })).toEqual({ ok: true });
    for (const surface of ["atendimento"] as const) {
      const r = validateFlowForPublish(grafo(TAG), { surface });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.map((e) => e.node_id)).toContain("n2");
    }
  });

  it("recusa a ação que regravaria o lead e reabriria o próprio gatilho", () => {
    const r = validateFlowForPublish(grafo(ATRIBUIR), {
      surface: "crm_automation",
      eventoDoGatilho: "lead.assigned",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors).toEqual([
        expect.objectContaining({ node_id: "n2", code: "acao_fecha_laco" }),
      ]);
    }
  });

  it("a mesma ação é aceita num gatilho em que não há laço", () => {
    expect(
      validateFlowForPublish(grafo(ATRIBUIR), {
        surface: "crm_automation",
        eventoDoGatilho: "message.received",
      }),
    ).toEqual({ ok: true });
  });

  it("sem o evento do gatilho a conferência de laço não roda (nunca adivinha)", () => {
    expect(validateFlowForPublish(grafo(ATRIBUIR), { surface: "crm_automation" })).toEqual({
      ok: true,
    });
  });
});

describe("o que o editor deixa montar mas quebraria ou faria estrago", () => {
  const montar = (meio: { type: string; config: unknown }): FlowGraph =>
    flowGraphSchema.parse({
      nodes: [
        { id: "n1", type: "trigger", label: "Gatilho", position: { x: 0, y: 0 }, config: {} },
        { id: "n2", label: "Passo", position: { x: 0, y: 100 }, ...meio },
        {
          id: "fim",
          type: "end",
          label: "Fim",
          position: { x: 0, y: 200 },
          config: { outcome: "converted" },
        },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2", condition: { type: "always" } },
        { id: "e2", source: "n2", target: "fim", condition: { type: "always" } },
      ],
    });
  const codigos = (g: FlowGraph, evento?: string) => {
    const r = validateFlowForPublish(g, {
      surface: "crm_automation",
      ...(evento ? { eventoDoGatilho: evento } : {}),
    });
    return r.ok ? [] : r.errors.map((e) => e.code);
  };

  it("recusa a espera calculada pela IA: a automação não tem conversa e quebraria no 1º passo", () => {
    const ia = montar({
      type: "wait",
      config: { mode: "smart", min_ms: 600_000, max_ms: 1_200_000 },
    });
    expect(codigos(ia)).toContain("espera_com_ia");
    const fixa = montar({ type: "wait", config: { mode: "fixed", duration_ms: 600_000 } });
    expect(codigos(fixa)).toEqual([]);
  });

  it("recusa mover etapa nos gatilhos que o banco reemite sem marca (laço entre automações)", () => {
    const mover = montar({
      type: "move_lead",
      config: { stage_id: "11111111-1111-4111-8111-111111111111" },
    });
    for (const evento of ["lead.won", "lead.lost", "lead.reopened", "lead.assigned"]) {
      expect(codigos(mover, evento)).toContain("acao_fecha_laco");
    }
    expect(codigos(mover, "lead.tag_added")).not.toContain("acao_fecha_laco");
  });

  it("recusa a tag de exemplo do editor", () => {
    const exemplo = montar({
      type: "crm_action",
      config: { action: { type: "add_tag", config: { tags: [TAG_DE_EXEMPLO] } } },
    });
    expect(codigos(exemplo)).toContain("tag_de_exemplo");
  });
});
