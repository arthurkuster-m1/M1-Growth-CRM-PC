/** «Pausar todas», limite do dia e modo de teste dentro do motor de diagramas. */
import { describe, expect, it } from "vitest";

import { runFollowupTick, type AdminClient, type FollowupJobRequest } from "@/lib/followup/engine";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import type { EnrollmentEventRef, EnrollmentRow } from "@/lib/followup/node-handlers";

const AGORA = new Date("2026-12-24T12:00:00.000Z");
const CONTATO = "22222222-2222-4222-8222-222222222222";

const GRAFO = flowGraphSchema.parse({
  nodes: [
    { id: "n1", type: "trigger", label: "g", position: { x: 0, y: 0 }, config: {} },
    {
      id: "a1",
      type: "action",
      label: "envio",
      position: { x: 0, y: 1 },
      config: { mode: "text", body: "Olá!" },
    },
    {
      id: "fim",
      type: "end",
      label: "fim",
      position: { x: 0, y: 2 },
      config: { outcome: "converted" },
    },
  ],
  edges: [
    { id: "e1", source: "n1", target: "a1", condition: { type: "always" } },
    { id: "e2", source: "a1", target: "fim", condition: { type: "always" } },
  ],
});

function cenario(extra: Partial<AdminClient>) {
  let linha = {
    id: "e1",
    organization_id: "org",
    pointer_id: "p1",
    version_id: "v1",
    contact_id: CONTATO,
    conversation_id: null,
    current_node_id: "a1",
    status: "active",
    next_eval_at: AGORA.toISOString(),
    claimed_until: null,
    attempts: 0,
    max_attempts: 3,
    last_error: null,
    steps_taken: 1,
    outcome: null,
    cancel_reason: null,
    started_at: AGORA.toISOString(),
    completed_at: null,
    updated_at: AGORA.toISOString(),
  } as EnrollmentRow;
  const eventos: EnrollmentEventRef[] = [];
  const jobs: FollowupJobRequest[] = [];
  const db: AdminClient = {
    claimDueEnrollments: async () => [linha],
    loadFlowGraph: async () => GRAFO,
    loadLeadFacts: async () => ({ lead_stage: null, tags: [] }),
    loadEnrollmentEvents: async () => [...eventos],
    insertEnrollmentEvent: async (e) => {
      if (eventos.some((x) => x.idempotency_key === e.idempotency_key)) return { inserted: false };
      eventos.push(e as unknown as EnrollmentEventRef);
      return { inserted: true };
    },
    updateEnrollment: async (_i, _o, patch) => {
      linha = { ...linha, ...patch } as EnrollmentRow;
    },
    loadLastInboundBody: async () => null,
    loadFlowPointerName: async () => null,
    insertDeadInboxItem: async () => {},
    persistirRespostaFollowup: async () => {},
    ...extra,
  };
  return {
    rodar: () =>
      runFollowupTick({
        db,
        clock: () => AGORA,
        enqueueJob: async (j) => {
          jobs.push(j);
        },
      }),
    eventos,
    jobs,
    linha: () => linha,
  };
}

describe("proteções no motor de diagramas", () => {
  it("pausado: ninguém anda nem envia; ao retomar, a mensagem que esperava sai uma vez", async () => {
    let pausado = true;
    const c = cenario({ automacoesPausadas: async () => pausado });
    await c.rodar();
    await c.rodar();
    expect(c.jobs).toHaveLength(0);
    expect(c.linha()).toMatchObject({ current_node_id: "a1", status: "active", steps_taken: 1 });
    expect(Date.parse(c.linha().next_eval_at!)).toBeGreaterThan(AGORA.getTime());
    // O histórico diz o motivo uma vez, e não a cada conferida.
    expect(c.eventos).toHaveLength(1);

    pausado = false;
    await c.rodar();
    expect(c.jobs).toHaveLength(1);
    expect(c.jobs[0]!.payload.fixed_body).toBe("Olá!");
  });

  it("no limite do dia a mensagem espera, sem ser dada como feita", async () => {
    const ate = "2026-12-25T11:00:00.000Z";
    const c = cenario({
      protecaoDaMensagem: async () => ({ tipo: "esperar", ate, motivo: "limite_por_lead" }),
    });
    await c.rodar();
    expect(c.jobs).toHaveLength(0);
    expect(c.linha()).toMatchObject({ current_node_id: "a1", next_eval_at: ate, steps_taken: 1 });
    expect(c.eventos[0]).toMatchObject({ payload: { motivo: "limite_por_lead" } });
  });

  it("modo de teste: o fluxo segue, nada vai para a fila e o texto fica no histórico", async () => {
    const c = cenario({ protecaoDaMensagem: async () => ({ tipo: "simular" }) });
    await c.rodar();
    expect(c.jobs).toHaveLength(0);
    expect(c.linha()).toMatchObject({ current_node_id: "fim" });
    expect(c.eventos.find((e) => e.event_type === "crm_action_result")?.payload).toMatchObject({
      status: "skipped",
      detail: { reason: "modo_de_teste", texto: "Olá!" },
    });
  });
});
