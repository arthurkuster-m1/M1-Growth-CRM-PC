import { describe, expect, it } from "vitest";

import { abrirDesenho, fecharDesenho, passosIncompletos } from "@/lib/automation/editor-de-fluxo";
import {
  MODELOS_DE_AUTOMACAO,
  montarModelo,
  precisaDeCanal,
} from "@/lib/automation/modelos-de-automacao";
import { createFollowupFlowSchema } from "@/lib/followup/api-schemas";
import { validateFlowForPublish } from "@/lib/followup/validate-publish";

const CANAL = "11111111-1111-4111-8111-111111111111";

describe("modelos de automação", () => {
  it("têm id único", () => {
    const ids = MODELOS_DE_AUTOMACAO.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(MODELOS_DE_AUTOMACAO.map((m) => [m.id, m] as const))(
    "%s: a rota de criar aceita, liga sem erro e abre igual no editor",
    (_id, m) => {
      const { trigger_config, graph } = montarModelo(m, { canalId: CANAL });
      const corpo = createFollowupFlowSchema.safeParse({
        name: m.titulo,
        surface: "crm_automation",
        trigger_config,
        draft_graph: graph,
      });
      expect(corpo.success ? null : corpo.error.issues).toBeNull();
      const evento = (trigger_config.params as { event_type?: string } | undefined)?.event_type;
      expect(
        validateFlowForPublish(graph, { surface: "crm_automation", eventoDoGatilho: evento }),
      ).toEqual({ ok: true });
      const { desenho, settings } = abrirDesenho(graph);
      expect(passosIncompletos(desenho.nos).size).toBe(0);
      expect(fecharDesenho(desenho, settings)).toEqual(graph);
    },
  );

  it("sem canal conectado, só o passo de WhatsApp fica por preencher", () => {
    const m = MODELOS_DE_AUTOMACAO.find((x) => x.id === "faltou-remarcar-whatsapp")!;
    expect(precisaDeCanal(m)).toBe(true);
    const { desenho } = abrirDesenho(montarModelo(m).graph);
    expect(passosIncompletos(desenho.nos).size).toBe(1);
  });
});
