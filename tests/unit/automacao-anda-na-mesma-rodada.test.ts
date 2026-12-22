/**
 * Uma AUTOMAÇÃO (fluxo sem contato) anda os passos na MESMA rodada do relógio. O relógio roda de minuto em
 * minuto: um passo por rodada fazia "tag → mensagem → tarefa" levar uns 5 minutos. Follow-up (com contato)
 * continua um passo por rodada — o ritmo dele é o do relógio, e nada aqui pode mudá-lo.
 */
import { describe, expect, it } from "vitest";

import { runFollowupTick, type AdminClient, type TickDeps } from "@/lib/followup/engine";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import type { EnrollmentRow } from "@/lib/followup/node-handlers";

const AGORA = new Date("2026-12-22T12:00:00.000Z");

function inscricao(extra: Partial<EnrollmentRow> = {}): EnrollmentRow {
  return {
    id: "e1",
    organization_id: "org",
    pointer_id: "p1",
    version_id: "v1",
    contact_id: null,
    subject_kind: "lead",
    subject_id: "44444444-4444-4444-8444-444444444444",
    conversation_id: null,
    current_node_id: "n1",
    status: "active",
    next_eval_at: AGORA.toISOString(),
    claimed_until: AGORA.toISOString(),
    attempts: 0,
    max_attempts: 3,
    last_error: null,
    steps_taken: 0,
    outcome: null,
    cancel_reason: null,
    started_at: AGORA.toISOString(),
    completed_at: null,
    updated_at: AGORA.toISOString(),
    ...extra,
  };
}

function grafo(passos: Array<{ type: string; config: unknown }>) {
  const nos = [
    { id: "n1", type: "trigger", config: {} },
    ...passos.map((p, i) => ({ id: `p${i}`, ...p })),
    { id: "fim", type: "end", config: { outcome: "custom", note: "ok" } },
  ];
  return flowGraphSchema.parse({
    nodes: nos.map((n, i) => ({ ...n, label: n.id, position: { x: 0, y: i * 100 } })),
    edges: nos.slice(0, -1).map((n, i) => ({
      id: `a${i}`,
      source: n.id,
      target: nos[i + 1]!.id,
      condition: { type: "always" },
    })),
  });
}

const TAG = { type: "edit_lead_tag", config: { tags: ["x"] } };

function cenario(g: ReturnType<typeof grafo>, linha: EnrollmentRow) {
  const patches: Array<Record<string, unknown>> = [];
  const tags: unknown[] = [];
  let entregue = false;
  const db: AdminClient = {
    async claimDueEnrollments() {
      if (entregue) return [];
      entregue = true;
      return [linha];
    },
    async loadFlowGraph() {
      return g;
    },
    async loadLeadFacts() {
      return { lead_stage: null, tags: [] };
    },
    async loadEnrollmentEvents() {
      return [];
    },
    async insertEnrollmentEvent() {
      return { inserted: true };
    },
    async updateEnrollment(_id, _org, patch) {
      patches.push(patch as Record<string, unknown>);
    },
    async editarTagDoLead(item) {
      tags.push(item);
    },
    async loadLastInboundBody() {
      return null;
    },
    async loadFlowPointerName() {
      return null;
    },
    async insertDeadInboxItem() {},
    async persistirRespostaFollowup() {},
  };
  const deps: TickDeps = { db, clock: () => AGORA, enqueueJob: async () => {} };
  return { deps, patches, tags };
}

describe("automação anda os passos na mesma rodada", () => {
  it("gatilho → 3 ações → fim termina numa rodada só, com a trava mantida até o último passo", async () => {
    const c = cenario(grafo([TAG, TAG, TAG]), inscricao());

    await runFollowupTick(c.deps);

    expect(c.tags).toHaveLength(3);
    expect(c.patches.at(-1)).toMatchObject({ status: "completed", claimed_until: null });
    // Enquanto seguia, a linha continuou travada para outro relógio não a pegar no meio.
    for (const p of c.patches.slice(0, -1)) expect(p.claimed_until).not.toBeNull();
    expect(c.patches.map((p) => p.steps_taken)).toEqual([1, 2, 3, 4, 5]);
  });

  it("para na espera: o que vem depois só roda quando o tempo passar", async () => {
    const espera = { type: "wait", config: { mode: "fixed", duration_ms: 600_000 } };
    const c = cenario(grafo([TAG, espera, TAG]), inscricao());

    await runFollowupTick(c.deps);

    expect(c.tags).toHaveLength(1);
    expect(c.patches.at(-1)).toMatchObject({ claimed_until: null });
    expect(c.patches.at(-1)).not.toHaveProperty("completed_at");
  });

  it("tem teto de passos por rodada, e no último solta a trava para o próximo relógio retomar", async () => {
    const c = cenario(grafo(Array.from({ length: 30 }, () => TAG)), inscricao());

    await runFollowupTick(c.deps);

    expect(c.patches).toHaveLength(20);
    expect(c.patches.at(-1)).toMatchObject({ status: "active", claimed_until: null });
  });

  it("follow-up com contato continua andando UM passo por rodada", async () => {
    const c = cenario(
      grafo([TAG, TAG]),
      inscricao({
        contact_id: "22222222-2222-4222-8222-222222222222",
        subject_kind: null,
        subject_id: null,
      }),
    );

    await runFollowupTick(c.deps);

    expect(c.patches).toHaveLength(1);
    expect(c.patches[0]).toMatchObject({ claimed_until: null });
  });
});
