import { describe, expect, it } from "vitest";

import { validateFlowForPublish } from "@/lib/followup/validate-publish";
import type { FlowGraph } from "@/lib/followup/graph-schema";
import {
  abrirDesenho,
  comConfig,
  fecharDesenho,
  inserirPasso,
  ligar,
  organizar,
  passosIncompletos,
  removerPasso,
  saidasVisiveis,
  type Desenho,
} from "./editor-de-fluxo";

const sempre = { type: "always" as const };
const tag = (id: string, t = "vip") => ({
  id,
  type: "crm_action" as const,
  label: id,
  config: { action: { type: "add_tag", config: { tags: [t] } } },
});
const condicao = {
  id: "c",
  type: "condition" as const,
  label: "c",
  config: { combinator: "and", checks: [{ field: "tag", op: "contains", value: "vip" }] },
};
const vazio = (): Desenho => abrirDesenho(null).desenho;
const alvos = (d: Desenho) => d.setas.map((e) => `${e.source}>${e.target}`).sort();

describe("editor de fluxo", () => {
  it("o fim não aparece no desenho e volta ao salvar", () => {
    const d = inserirPasso(vazio(), { origem: "gatilho", condition: sempre }, tag("a"));
    const g = fecharDesenho(d, undefined);
    expect(g.nodes.filter((n) => n.type === "end")).toHaveLength(1);
    expect(validateFlowForPublish(g, { surface: "crm_automation" })).toEqual({ ok: true });
    expect(abrirDesenho(g).desenho).toEqual(d);
  });

  it("um fim com significado (convertido) continua no desenho", () => {
    const g: FlowGraph = {
      nodes: [
        { id: "g", type: "trigger", label: "G", position: { x: 0, y: 0 }, config: {} },
        {
          id: "f",
          type: "end",
          label: "F",
          position: { x: 250, y: 0 },
          config: { outcome: "converted" },
        },
      ],
      edges: [{ id: "e", source: "g", target: "f", priority: 0, condition: sempre }],
    };
    expect(abrirDesenho(g).desenho.nos.map((n) => n.id)).toEqual(["g", "f"]);
  });

  it("passo inserido no meio emenda os dois lados; removido, também", () => {
    let d = inserirPasso(vazio(), { origem: "gatilho", condition: sempre }, tag("a"));
    d = inserirPasso(d, { origem: "gatilho", condition: sempre }, tag("b"));
    expect(alvos(d)).toEqual(["b>a", "gatilho>b"]);
    expect(d.nos.map((n) => [n.id, n.position.x])).toEqual([
      ["gatilho", 0],
      ["a", 500],
      ["b", 250],
    ]);
    d = removerPasso(d, "b");
    expect(alvos(d)).toEqual(["gatilho>a"]);
  });

  it("a condição mostra Sim e Não, e a saída de escape vai sozinha para o fim", () => {
    let d = inserirPasso(vazio(), { origem: "gatilho", condition: sempre }, condicao);
    const saidas = saidasVisiveis(d.nos[1] as never);
    expect(saidas.map((s) => s.label)).toEqual(["Sim", "Não"]);
    d = inserirPasso(d, { origem: "c", condition: saidas[0]!.condition }, tag("sim"));
    d = inserirPasso(d, { origem: "c", condition: saidas[1]!.condition }, tag("nao"));
    const y = (id: string) => d.nos.find((n) => n.id === id)!.position.y;
    expect(y("sim")).toBeLessThan(y("nao"));
    expect(
      validateFlowForPublish(fecharDesenho(d, undefined), { surface: "crm_automation" }),
    ).toEqual({ ok: true });
  });

  it("mudar as saídas de um passo solta a seta da saída que sumiu", () => {
    let d = inserirPasso(vazio(), { origem: "gatilho", condition: sempre }, condicao);
    d = inserirPasso(
      d,
      { origem: "c", condition: { type: "cond_result", value: true } },
      tag("sim"),
    );
    d = comConfig(d, "c", {
      combinator: "and",
      branching: "per_check",
      checks: [{ id: "r1", field: "tag", op: "contains", value: "vip" }],
    });
    expect(alvos(d)).toEqual(["gatilho>c"]);
  });

  it("ligar troca o destino da saída e nunca volta para o gatilho", () => {
    let d = inserirPasso(vazio(), { origem: "gatilho", condition: sempre }, tag("a"));
    expect(ligar(d, { origem: "a", condition: sempre }, "gatilho")).toBe(d);
    d = { ...d, nos: [...d.nos, { ...tag("b"), position: { x: 0, y: 400 } }] };
    expect(alvos(ligar(d, { origem: "gatilho", condition: sempre }, "b"))).toEqual(["gatilho>b"]);
  });

  it("organizar não trava em laço", () => {
    const nos = ["a", "b"].map((id) => ({ id, position: { x: 0, y: 0 } }));
    const p = organizar(nos, [
      { source: "a", target: "b" },
      { source: "b", target: "a" },
    ]);
    expect(p.size).toBe(2);
  });

  it("aponta o passo que falta preencher", () => {
    const faltas = passosIncompletos([
      tag("ok"),
      {
        ...condicao,
        id: "sem-valor",
        config: { combinator: "and", checks: [{ field: "tag", op: "contains", value: "" }] },
      },
      {
        id: "sem-tag",
        type: "crm_action",
        label: "x",
        config: { action: { type: "add_tag", config: { tags: [] } } },
      },
    ]);
    expect([...faltas.keys()]).toEqual(["sem-valor", "sem-tag"]);
  });
});
