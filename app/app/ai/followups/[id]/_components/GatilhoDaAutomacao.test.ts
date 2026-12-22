import { describe, expect, it } from "vitest";

import { avisoDoGatilho, ler, montarGatilho, trocarEvento } from "./GatilhoDaAutomacao";

const base = ler({}).forma;
const PIPELINE = "11111111-1111-4111-8111-111111111111";
const ETAPA = "33333333-3333-4333-8333-333333333333";

/** Grava, relê e grava de novo: o que a tela faz quando a pessoa abre uma automação e só salva. */
const reSalvar = (config: Record<string, unknown>) => montarGatilho(ler(config).forma);

describe("montarGatilho", () => {
  it("evento simples vira gatilho 'event' sem parâmetros de tempo", () => {
    expect(montarGatilho({ ...base, evento: "lead.won" })).toEqual({
      ok: true,
      config: { kind: "event", params: { event_type: "lead.won", conditions: [] } },
    });
  });

  it("condição sem valor BLOQUEIA o salvar — descartá-la faria a automação valer para todo mundo", () => {
    const r = montarGatilho({
      ...base,
      evento: "lead.stage_changed",
      condicoes: [{ field: "event.to_stage_id", op: "eq", value: "" }],
    });
    expect(r).toMatchObject({ ok: false, erro: "Preencha ou remova a condição sem valor." });
  });

  it("a etapa de destino é gravada como condição", () => {
    const r = montarGatilho({
      ...base,
      evento: "lead.stage_changed",
      condicoes: [{ field: "event.to_stage_id", op: "eq", value: ETAPA }],
    });
    expect(r.ok && r.config).toMatchObject({
      params: { conditions: [{ field: "event.to_stage_id", op: "eq", value: ETAPA }] },
    });
  });

  it("silêncio e etapa parada levam o tempo para params.config", () => {
    const s = montarGatilho({
      ...base,
      evento: "lead.silent_for",
      dias: 2,
      unidade: "horas",
      direcao: "da_equipe",
    });
    expect(s.ok && s.config).toMatchObject({
      params: { config: { dias: 2, unidade: "horas", direcao: "da_equipe" } },
    });
    const p = montarGatilho({ ...base, evento: "lead.stage_stale", dias: 7 });
    expect(p.ok && p.config).toMatchObject({ params: { config: { dias: 7 } } });
  });

  it("tempo inválido NÃO grava", () => {
    expect(montarGatilho({ ...base, evento: "lead.silent_for", dias: 0 })).toMatchObject({
      ok: false,
    });
    expect(montarGatilho({ ...base, evento: "lead.stage_stale", dias: -1 })).toMatchObject({
      ok: false,
    });
  });

  it("data do funil: exige funil e campo, e aceita dias negativos (depois da data)", () => {
    expect(montarGatilho({ ...base, evento: "lead.date_field_due", dias: 7 })).toMatchObject({
      ok: false,
    });
    const r = montarGatilho({
      ...base,
      evento: "lead.date_field_due",
      funil: PIPELINE,
      campo: "proxima_vacina",
      dias: -30,
    });
    expect(r.ok && r.config).toMatchObject({
      params: { config: { pipeline_id: PIPELINE, campo: "proxima_vacina", dias: -30 } },
    });
  });

  it("salvar uma automação migrada NÃO apaga funil, etapa nem a proteção pela agenda", () => {
    const original = {
      kind: "event",
      params: {
        event_type: "lead.stage_stale",
        conditions: [],
        config: { dias: 5, pipeline_id: PIPELINE, stage_id: ETAPA, proteger_pela_agenda: true },
      },
    };
    const r = reSalvar(original);
    expect(r.ok && r.config).toMatchObject({ params: { config: original.params.config } });
  });

  it("trocando de evento, os parâmetros do anterior não vão junto", () => {
    const f = ler({
      kind: "event",
      params: {
        event_type: "lead.stage_stale",
        conditions: [],
        config: { dias: 5, stage_id: ETAPA },
      },
    }).forma;
    const r = montarGatilho({ ...trocarEvento(f, "lead.silent_for"), dias: 2 });
    expect(r.ok && (r.config as { params: { config: object } }).params.config).not.toHaveProperty(
      "stage_id",
    );
  });
});

describe("trocarEvento", () => {
  it("tira a condição que o novo evento não conhece e mantém a que conhece", () => {
    const f = trocarEvento(
      {
        ...base,
        evento: "lead.stage_changed",
        condicoes: [
          { field: "event.to_stage_id", op: "eq", value: ETAPA },
          { field: "lead.tags", op: "contains", value: "vip" },
        ],
      },
      "lead.won",
    );
    expect(f.condicoes.map((c) => c.field)).toEqual(["lead.tags"]);
  });
});

describe("avisoDoGatilho", () => {
  it("avisa quando 'mudar de etapa' ou 'ganhar tag' valem para qualquer uma", () => {
    expect(avisoDoGatilho({ ...base, evento: "lead.stage_changed" })).toContain("Etapa de destino");
    expect(avisoDoGatilho({ ...base, evento: "lead.tag_added" })).toContain("Tag adicionada");
    expect(
      avisoDoGatilho({
        ...base,
        evento: "lead.stage_changed",
        condicoes: [{ field: "event.to_stage_id", op: "eq", value: ETAPA }],
      }),
    ).toBeNull();
    expect(avisoDoGatilho({ ...base, evento: "lead.won" })).toBeNull();
  });
});
