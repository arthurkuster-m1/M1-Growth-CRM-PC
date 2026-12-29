import { describe, expect, it } from "vitest";

import { limparResposta, perguntaPorId } from "./onboarding";
import {
  limparPlano,
  novaEtapa,
  novaTarefa,
  planoDasRespostas,
  planoDoRascunho,
  type EtapaNoRascunho,
} from "./plano-editado";

describe("limparPlano", () => {
  it("tira o vazio e o repetido; plano sem mudança nenhuma não é plano", () => {
    expect(limparPlano({})).toBeNull();
    expect(limparPlano({ foco: { titulo: "  " }, ordem: [], etapas: { fase: {} } })).toBeNull();
    expect(limparPlano({ ordem: ["fase", "fase"], tiradas: ["F1.ON.01", "F1.ON.01"] })).toEqual({
      ordem: ["fase"],
      tiradas: ["F1.ON.01"],
    });
  });
  it("recusa o que não tem a forma do plano", () => {
    for (const x of [null, "x", { ordem: ["<b>"] }, { foco: { id: "outro" } }, { tiradas: ["x"] }])
      expect(limparPlano(x)).toBeNull();
    expect(
      limparPlano({ minhas: [{ id: "F2.CA.01", etapa: "fase", titulo: "Trocar a do app" }] }),
    ).toBeNull();
  });
  it("a etapa da pessoa precisa de nome, e a tarefa de uma etapa que não existe some", () => {
    expect(
      limparPlano({
        etapas: { "meu-1": { porque: "sem nome" }, "meu-2": { titulo: "Evento" } },
        minhas: [
          { id: "F2.EU.01", etapa: "meu-1", titulo: "a" },
          { id: "F2.EU.02", etapa: "meu-2", titulo: "b" },
        ],
      }),
    ).toEqual({
      etapas: { "meu-2": { titulo: "Evento" } },
      minhas: [{ id: "F2.EU.02", etapa: "meu-2", titulo: "b" }],
    });
  });
  it("é o que a gravação das respostas guarda, sem campo estranho", () => {
    const p = perguntaPorId("K38")!;
    expect(limparResposta(p, { valor: { ordem: ["fase"], outro: 1 } })).toEqual({
      valor: { ordem: ["fase"] },
    });
    expect(limparResposta(p, { valor: {} })).toBeNull();
  });
});

describe("planoDasRespostas", () => {
  it("a escolha antiga do foco da semana continua valendo, até haver uma ordem", () => {
    expect(planoDasRespostas({ K30: { valor: "conhecidos" } })).toEqual({ ordem: ["conhecidos"] });
    expect(
      planoDasRespostas({ K30: { valor: "conhecidos" }, K38: { valor: { ordem: ["fase"] } } }),
    ).toEqual({ ordem: ["fase"] });
    expect(planoDasRespostas({})).toEqual({});
  });
});

describe("ids novos", () => {
  it("não repetem os usados, nem os que já viraram tarefa", () => {
    expect(novaTarefa([])).toBe("F2.EU.01");
    expect(novaTarefa(["F2.EU.01", "F2.EU.03", "F1.ON.02"])).toBe("F2.EU.02");
    expect(novaEtapa(["onboarding", "meu-1"])).toBe("meu-2");
  });
});

describe("planoDoRascunho", () => {
  const etapa = (id: string, m: Partial<EtapaNoRascunho> = {}): EtapaNoRascunho => ({
    id,
    titulo: id,
    porque: "p",
    tituloDoApp: id,
    porqueDoApp: "p",
    fora: false,
    tarefas: [],
    ...m,
  });
  const app = ["onboarding", "estudos"];
  it("salvar sem mudar nada não guarda nada, e o foco editado fica", () => {
    const e = [etapa("onboarding"), etapa("estudos")];
    expect(planoDoRascunho({}, e, app)).toBeNull();
    expect(planoDoRascunho({ foco: { titulo: "X" } }, e, app)).toEqual({ foco: { titulo: "X" } });
  });
  it("o que está guardado de uma etapa que hoje não aparece não se perde", () => {
    const antes = { etapas: { parado: { titulo: "Chamar todos" } }, tiradas: ["F2.CA.10"] };
    expect(planoDoRascunho(antes, [etapa("estudos"), etapa("onboarding")], app)).toEqual({
      ordem: ["estudos", "onboarding"],
      ...antes,
    });
  });
});
