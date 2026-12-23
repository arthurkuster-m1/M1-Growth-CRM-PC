import { describe, expect, it } from "vitest";

import {
  avisoDoGatilho,
  condicaoSugerida,
  erroDoGatilho,
  gravarGatilhoDeEvento,
  lerGatilhoDeEvento,
} from "./gatilho-do-fluxo";

const FUNIL = "11111111-1111-4111-8111-111111111111";
const ETAPA = "33333333-3333-4333-8333-333333333333";
const evento = (event_type: string, extra: object = {}) => ({
  kind: "event",
  params: { event_type, conditions: [], ...extra },
});

describe("gatilho do fluxo", () => {
  it("abrir e gravar de novo não perde nada, nem o que a tela não mostra", () => {
    const original = evento("lead.stage_stale", {
      config: { dias: 5, pipeline_id: FUNIL, stage_id: ETAPA, proteger_pela_agenda: true },
    });
    expect(gravarGatilhoDeEvento(lerGatilhoDeEvento(original)!)).toEqual(original);
  });

  it("sem gatilho escolhido não liga", () => {
    expect(erroDoGatilho({ kind: "manual" })).toContain("Escolha");
    expect(erroDoGatilho({})).toContain("Escolha");
  });

  it("condição sem valor impede de ligar: ignorá-la faria a automação valer para todo mundo", () => {
    const g = evento("lead.stage_changed", { conditions: condicaoSugerida("lead.stage_changed") });
    expect(erroDoGatilho(g)).toContain("condição sem valor");
  });

  it("tempo inválido e data do funil incompleta impedem de ligar", () => {
    expect(erroDoGatilho(evento("lead.stage_stale", { config: { dias: 0 } }))).not.toBeNull();
    expect(
      erroDoGatilho(
        evento("lead.silent_for", { config: { dias: 0, unidade: "dias", direcao: "do_cliente" } }),
      ),
    ).not.toBeNull();
    expect(erroDoGatilho(evento("lead.date_field_due", { config: { dias: 7 } }))).not.toBeNull();
    expect(
      erroDoGatilho(
        evento("lead.date_field_due", {
          config: { pipeline_id: FUNIL, campo: "proxima_vacina", dias: -30 },
        }),
      ),
    ).toBeNull();
  });

  it("avisa quando vale para qualquer etapa, tag ou mensagem", () => {
    expect(avisoDoGatilho(evento("lead.stage_changed"))).toContain("etapa");
    expect(avisoDoGatilho(evento("contact.tag_added"))).toContain("tag");
    expect(avisoDoGatilho(evento("message.received"))).toContain("mensagem");
    expect(avisoDoGatilho(evento("lead.won"))).toBeNull();
    expect(
      avisoDoGatilho(
        evento("lead.stage_changed", {
          conditions: [{ field: "event.to_stage_id", op: "eq", value: ETAPA }],
        }),
      ),
    ).toBeNull();
  });
});
