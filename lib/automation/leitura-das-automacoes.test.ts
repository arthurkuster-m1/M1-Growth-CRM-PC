import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { linhaDoTempo, listarAutomacoes } from "./leitura-das-automacoes";
import { MODELOS_DE_AUTOMACAO, montarModelo } from "./modelos-de-automacao";

const NOS = new Map([
  ["g", { titulo: "Começou", icone: "Play" }],
  ["t", { titulo: "Marcar", icone: "Tag" }],
  ["w", { titulo: "Esperar", icone: "Clock" }],
]);
const ev = (node_id: string, event_type: string, payload: Record<string, unknown> = {}) => ({
  enrollment_id: "e",
  node_id,
  event_type,
  payload,
  created_at: "2026-12-01T10:00:00Z",
});

describe("linhaDoTempo", () => {
  it("um passo por item: a espera que terminou vira feita, e não aparece duas vezes", () => {
    const r = linhaDoTempo(
      [
        ev("g", "enrolled_by_event"),
        ev("g", "node_advanced"),
        ev("w", "wait_started"),
        ev("w", "wait_started"),
        ev("w", "node_advanced"),
      ],
      NOS,
    );
    expect(r.map((p) => [p.noId, p.resultado])).toEqual([
      ["g", "ok"],
      ["w", "ok"],
    ]);
  });

  it("a ação que não saiu diz por quê", () => {
    const r = linhaDoTempo(
      [
        ev("t", "node_advanced"),
        ev("t", "crm_action_result", { status: "failed", error: "missing_config" }),
      ],
      NOS,
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ resultado: "falhou" });
    expect(r[0]!.explicacao).toBeTruthy();
  });

  it("a explicação que a própria ação escreveu chega à tela", () => {
    const r = linhaDoTempo(
      [
        ev("t", "node_advanced"),
        ev("t", "crm_action_result", {
          status: "skipped",
          detail: {
            reason: "sem_atribuicao",
            explicacao: "O lead não veio de um anúncio da Meta.",
          },
        }),
      ],
      NOS,
    );
    expect(r[0]).toMatchObject({
      resultado: "pulou",
      explicacao: "O lead não veio de um anúncio da Meta.",
    });
  });
});

/** Um banco de mentira que só devolve linhas da organização pedida. */
function banco(tabelas: Record<string, Array<Record<string, unknown>>>) {
  return {
    from: (tabela: string) => {
      let linhas = tabelas[tabela] ?? [];
      let filtrouOrg = false;
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        gte: () => q,
        eq: (c: string, v: unknown) => {
          if (c === "organization_id") filtrouOrg = true;
          linhas = linhas.filter((l) => l[c] === v);
          return q;
        },
        in: (c: string, vs: unknown[]) => {
          linhas = linhas.filter((l) => l[c] === undefined || vs.includes(l[c]));
          return q;
        },
        then: (ok: (r: unknown) => unknown) => {
          if (!filtrouOrg) throw new Error(`${tabela} lida sem filtrar a organização`);
          return Promise.resolve({ data: linhas, error: null }).then(ok);
        },
      };
      return q;
    },
  } as unknown as SupabaseClient;
}

describe("listarAutomacoes", () => {
  const { graph, trigger_config } = montarModelo(MODELOS_DE_AUTOMACAO[0]!, {
    canalId: "11111111-1111-4111-8111-111111111111",
  });
  const fluxo = {
    id: "f1",
    organization_id: "org",
    name: "Boas-vindas",
    status: "active",
    surface: "crm_automation",
    trigger_config,
    draft_graph: graph,
    active_version_id: null,
    updated_at: "2026-12-01T00:00:00Z",
  };
  const regra = {
    id: "r1",
    organization_id: "org",
    name: "Antiga",
    is_active: false,
    trigger_event: "lead.tag_added",
    conditions: [{ field: "event.added_tags", op: "contains", value: "vip" }],
    actions: [{ type: "add_tag", config: { tags: ["x"] } }],
    trigger_config: null,
    migrated_to_pointer_id: null,
    updated_at: "2026-12-01T00:00:00Z",
  };

  it("junta diagramas e antigas, conta as falhas e não mostra a convertida em dobro", async () => {
    const r = await listarAutomacoes(
      banco({
        followup_flow_pointers: [fluxo, { ...fluxo, id: "f2", organization_id: "outra" }],
        automation_rules: [regra, { ...regra, id: "r2", migrated_to_pointer_id: "f1" }],
        followup_enrollments: [
          {
            organization_id: "org",
            pointer_id: "f1",
            status: "completed",
            started_at: "2026-12-01T00:00:00Z",
          },
          {
            organization_id: "org",
            pointer_id: "f1",
            status: "dead",
            started_at: "2026-11-30T00:00:00Z",
          },
        ],
      }),
      "org",
    );
    expect(r.map((l) => [l.id, l.origem, l.estado])).toEqual([
      ["f1", "fluxo", "ligada"],
      ["r1", "regra", "desligada"],
    ]);
    expect(r[0]).toMatchObject({ execucoes30d: 2, falhas30d: 1, gatilho: { categoria: "crm" } });
    expect(r[0]!.passos.length).toBeGreaterThan(1);
    expect(r[1]!.gatilho?.categoria).toBe("tags");
    expect(r[1]!.detalhe).toContain("vip");
  });
});
