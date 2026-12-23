import { describe, expect, it } from "vitest";

import type { Desenho } from "@/lib/automation/editor-de-fluxo";

import {
  doGatilho,
  entradaDo,
  passosAntes,
  semTestesDepoisDe,
  type ItemNaSaida,
} from "./teste-no-editor";

const no = (id: string, type: string) => ({
  id,
  type,
  label: id,
  position: { x: 0, y: 0 },
  config: {},
});
const seta = (source: string, target: string, condition: unknown = { type: "always" }) => ({
  id: `${source}-${target}`,
  source,
  target,
  priority: 0,
  condition,
});
// gatilho → tag → condição → (sim) avisa → fim comum; (não) → espera
const DESENHO = {
  nos: [
    no("g", "trigger"),
    no("tag", "edit_lead_tag"),
    no("cond", "condition"),
    no("sim", "crm_action"),
    no("nao", "wait"),
  ],
  setas: [
    seta("g", "tag"),
    seta("tag", "cond"),
    seta("cond", "sim", { type: "cond_result", value: true }),
    seta("cond", "nao", { type: "cond_result", value: false }),
  ],
} as unknown as Desenho;

const alvo = (id: string) =>
  ({ contact_id: id, lead_id: null, appointment_id: null, foto: { nome: id } }) as never;
const LEADS = doGatilho([alvo("ana"), alvo("bia")]);

describe("a saída de um passo é a entrada do próximo", () => {
  it("sem nada executado, ninguém chega", () => {
    expect(entradaDo(DESENHO, {}, "tag")).toEqual({ itens: [], pulados: [] });
  });

  it("passo do caminho ainda não executado deixa passar, e avisa qual foi", () => {
    const e = entradaDo(DESENHO, { g: LEADS }, "cond");
    expect(e.itens.map((i) => i.contact_id)).toEqual(["ana", "bia"]);
    expect(e.pulados).toEqual(["tag"]);
  });

  it("cada lead segue só pelo caminho que tomou, levando o que os passos produziram", () => {
    const cond: ItemNaSaida[] = LEADS.map((l, i) => ({
      ...l,
      passos: { tag: { tags_novas: "vip" } },
      ramo: { type: "cond_result", value: i === 0 },
    }));
    const sim = entradaDo(DESENHO, { g: LEADS, cond }, "sim").itens;
    expect(sim.map((i) => i.contact_id)).toEqual(["ana"]);
    expect(sim[0]!.passos.tag).toEqual({ tags_novas: "vip" });
    expect(entradaDo(DESENHO, { cond }, "nao").itens.map((i) => i.contact_id)).toEqual(["bia"]);
  });

  it("laço no diagrama não trava", () => {
    const laco = { ...DESENHO, setas: [...DESENHO.setas, seta("nao", "tag")] } as Desenho;
    expect(entradaDo(laco, { g: LEADS }, "nao").itens).toHaveLength(2);
    expect(passosAntes(laco, "cond").sort()).toEqual(["g", "nao", "tag"]);
  });
});

it("mudar um passo apaga o resultado dele e dos seguintes, não o dos anteriores", () => {
  const testes = { g: LEADS, tag: LEADS, cond: LEADS, sim: LEADS };
  expect(Object.keys(semTestesDepoisDe(DESENHO, testes, "cond"))).toEqual(["g", "tag"]);
});
