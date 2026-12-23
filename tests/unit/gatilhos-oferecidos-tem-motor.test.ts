/**
 * O CATÁLOGO DE GATILHOS NÃO OFERECE O QUE LIGAR RECUSA — E NÃO ESCONDE O QUE O MOTOR TEM.
 *
 * `KINDS_COM_MOTOR`, na rota de publicar, é a lista de gatilhos que têm quem comece a automação. O catálogo
 * (`lib/automation/catalogo-de-gatilhos.ts`) é a única lista que a tela mostra. Oferecer a mais é controle
 * decorativo: a pessoa escolhe, salva, e ligar recusa. Oferecer a menos é capacidade pronta que ninguém alcança.
 *
 * Fraqueza declarada: a lista do publish é lida como TEXTO; por isso o controle positivo.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  GATILHOS,
  configInicialDoGatilho,
  gatilhoDoConfig,
} from "@/lib/automation/catalogo-de-gatilhos";
import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { gatilhoOuve } from "@/lib/followup/gatilho-evento";
import { TRIGGER_EVENTS } from "@/lib/schemas/webhooks";

const PUBLISH = path.join(process.cwd(), "app/api/v1/ai/followup-flows/[id]/publish/route.ts");

function kindsComMotor(): string[] {
  const m = /const KINDS_COM_MOTOR = new Set\(\[([^\]]*)\]\)/.exec(readFileSync(PUBLISH, "utf8"));
  return m ? [...m[1]!.matchAll(/"([a-z_]+)"/g)].map((x) => x[1]!) : [];
}

const kindsOferecidos = () =>
  new Set(
    GATILHOS.map((g) =>
      g.ref.tipo === "evento" ? "event" : g.ref.tipo === "rotina" ? "rotina" : g.ref.kind,
    ),
  );

/** Têm motor, mas o catálogo os oferece como evento do CRM: criar pelos dois jeitos seria ter o mesmo em dobro. */
const SUBSTITUIDOS: Record<string, string> = {
  lead_created: "lead.created",
  stage_change: "lead.stage_changed",
  appointment_no_show: "appointment.no_show",
};

describe("o catálogo de gatilhos e o publish falam da mesma lista", () => {
  it("o parser está vivo", () => {
    expect(kindsComMotor().length).toBeGreaterThan(0);
  });

  it("nenhum gatilho oferecido é recusado ao ligar", () => {
    const motor = new Set(kindsComMotor());
    expect([...kindsOferecidos()].filter((k) => !motor.has(k))).toEqual([]);
  });

  it("nenhum gatilho com motor fica escondido da tela", () => {
    const oferecidos = kindsOferecidos();
    const ids = new Set(GATILHOS.map((g) => g.id));
    const escondidos = kindsComMotor().filter(
      (k) => k !== "manual" && !oferecidos.has(k as never) && !ids.has(SUBSTITUIDOS[k] ?? ""),
    );
    expect(escondidos).toEqual([]);
  });

  it("todo evento do CRM que o motor escuta está no catálogo", () => {
    const ids = new Set(GATILHOS.map((g) => g.id));
    // Quem não está no catálogo só passa se um gatilho oferecido também o ouve (a tag posta na pessoa).
    const ouvido = (e: string) => [...ids].some((id) => gatilhoOuve(id, e));
    expect(TRIGGER_EVENTS.filter((e) => !ouvido(e))).toEqual([]);
  });

  it("todo gatilho nasce com uma configuração que o servidor aceita e que a tela reconhece", () => {
    for (const g of GATILHOS) {
      const config = configInicialDoGatilho(g);
      expect(triggerConfigSchema.safeParse(config).success, g.id).toBe(true);
      expect(gatilhoDoConfig(config)?.titulo).toBe(g.titulo);
    }
  });
});
