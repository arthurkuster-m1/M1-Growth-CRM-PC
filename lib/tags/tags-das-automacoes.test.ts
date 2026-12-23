import { expect, it } from "vitest";

import { tagsDasAutomacoes } from "./tags-das-automacoes";

it("a tag criada no editor passa a existir no cadastro: a do gatilho, a dos passos e a das condições", () => {
  expect(
    tagsDasAutomacoes({
      trigger_config: {
        kind: "event",
        params: {
          conditions: [
            { field: "lead.tags", op: "contains", value: "VIP", values: ["VIP", "retorno"] },
            { field: "lead.tags", op: "neq", value: "bloqueado" },
            { field: "lead.source", op: "eq", value: "google" },
          ],
        },
      },
      draft_graph: {
        nodes: [
          { type: "edit_lead_tag", config: { tags: ["quente"] } },
          {
            type: "crm_action",
            config: { action: { type: "add_tag", config: { tags: ["pós"] } } },
          },
          { type: "condition", config: { checks: [{ field: "tag", op: "eq", value: "cliente" }] } },
        ],
      },
    }).sort(),
  ).toEqual(["cliente", "pós", "quente", "retorno", "vip"]);
  expect(tagsDasAutomacoes({ trigger_config: null, draft_graph: "lixo" })).toEqual([]);
});
