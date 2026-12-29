import { describe, expect, it } from "vitest";

import { itensDoRascunho, marcaDoGuia, semanasNecessarias } from "./cronograma-rascunho";
import type { ContextoDaTrilha } from "./trilha-calculos";

const ctx: ContextoDaTrilha = {
  tipo: "completa",
  motores: ["pago"],
  fechamento: ["reuniao"],
  temTime: true,
};

describe("rascunho do cronograma", () => {
  const itens = itensDoRascunho(ctx);

  it("tem barras das fases 1 e 2, com semana de início e fim coerentes", () => {
    expect(itens.length).toBeGreaterThan(10);
    expect(itens.some((i) => i.fase === "Estruturação")).toBe(true);
    expect(itens.some((i) => i.fase === "Aquisição")).toBe(true);
    for (const i of itens) {
      expect(i.semanaInicio).toBeGreaterThanOrEqual(1);
      expect(i.semanaFim).toBeGreaterThanOrEqual(i.semanaInicio);
    }
  });

  it("a Fase 2 começa depois da Fase 1", () => {
    const f1 = itens.filter((i) => i.fase === "Estruturação");
    const f2 = itens.filter((i) => i.fase === "Aquisição");
    const fimF1 = Math.max(...f1.map((i) => i.semanaFim));
    expect(Math.min(...f2.map((i) => i.semanaInicio))).toBeGreaterThan(fimF1);
  });

  it("a ação do dia 8 a 11 (processo de vendas) cai na semana 2", () => {
    expect(itens.find((i) => i.acaoId === "F1.VE.01")).toMatchObject({
      semanaInicio: 2,
      semanaFim: 2,
    });
  });

  it("não duplica ação e cada barra leva a marca do Guia nas notas", () => {
    expect(new Set(itens.map((i) => i.acaoId)).size).toBe(itens.length);
    for (const i of itens) expect(i.notas).toContain(marcaDoGuia(i.acaoId));
  });

  it("o que o app já leu como feito (página publicada) não entra no rascunho", () => {
    const sem = itensDoRascunho(ctx, new Set(), new Set(["P10"]));
    expect(sem.some((i) => i.acaoId === "F1.ON.03")).toBe(false);
    expect(itens.some((i) => i.acaoId === "F1.ON.03")).toBe(true);
  });

  it("marcar à mão uma ação lida do app não a tira do rascunho", () => {
    expect(itensDoRascunho(ctx, new Set(["F1.ON.03"])).some((i) => i.acaoId === "F1.ON.03")).toBe(
      true,
    );
  });

  it("rotinas e 'quando houver demanda' não viram barra; semanas necessárias é o fim da última", () => {
    expect(itens.some((i) => i.acaoId === "F2.VE.01")).toBe(false);
    expect(semanasNecessarias(itens)).toBe(Math.max(...itens.map((i) => i.semanaFim)));
    expect(semanasNecessarias([])).toBe(0);
  });

  it("a trilha rápida gera menos barras", () => {
    expect(itensDoRascunho({ ...ctx, tipo: "rapida" }).length).toBeLessThan(itens.length);
  });
});
