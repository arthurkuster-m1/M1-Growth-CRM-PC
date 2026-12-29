import { describe, expect, it } from "vitest";

import { cronogramaDaFase, cronogramaEmMarkdown } from "./cronograma";
import { acoesQueValem, type ContextoDaTrilha } from "./trilha-calculos";

const ctx: ContextoDaTrilha = {
  tipo: "completa",
  motores: ["pago"],
  fechamento: ["reuniao"],
  temTime: true,
};

describe("cronograma por semana", () => {
  const c = cronogramaDaFase(1, ctx, "2026-12-01");

  it("as semanas vêm em ordem, de 7 em 7 dias a partir do início", () => {
    expect(c.semanas[0]).toMatchObject({ numero: 1, de: "2026-12-01", ate: "2026-12-07" });
    const nums = c.semanas.map((s) => s.numero);
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    if (c.semanas[1]) expect(c.semanas[1].de).toBe("2026-12-08");
  });

  it("toda ação com janela cai numa semana, e nenhuma some ou duplica", () => {
    const comJanela = acoesQueValem(1, ctx).filter((x) => "dias" in x.prazo);
    const nasSemanas = c.semanas.flatMap((s) => s.itens.map((i) => i.acaoId));
    expect(nasSemanas.sort()).toEqual(comJanela.map((x) => x.id).sort());
  });

  it("a ação cai na semana em que a janela começa; o prazo é o último dia da janela", () => {
    const vendas = c.semanas
      .flatMap((s) => s.itens.map((i) => ({ ...i, semana: s.numero })))
      .find((i) => i.acaoId === "F1.VE.01")!;
    expect(vendas.semana).toBe(2); // dias 8 a 11
    expect(vendas.prazo).toBe("2026-12-11");
  });

  it("o que se repete fica em rotinas, com o ritmo, e a fase 2 tem rotinas", () => {
    const f2 = cronogramaDaFase(2, ctx, "2026-12-01");
    expect(f2.recorrentes.some((r) => r.acaoId === "F2.VE.01" && r.ritmo === "semanal")).toBe(true);
  });

  it("ação pronta aparece marcada", () => {
    // F1.ON.03 é lida do app (página publicada): só o passo P10 detectado a marca
    const c2 = cronogramaDaFase(1, ctx, "2026-12-01", new Set(), new Set(["P10"]));
    const item = c2.semanas.flatMap((s) => s.itens).find((i) => i.acaoId === "F1.ON.03")!;
    expect(item.feita).toBe(true);
    // marcar à mão uma ação lida do app não vale
    const c3 = cronogramaDaFase(1, ctx, "2026-12-01", new Set(["F1.ON.03"]));
    expect(c3.semanas.flatMap((s) => s.itens).find((i) => i.acaoId === "F1.ON.03")!.feita).toBe(
      false,
    );
  });

  it("o Markdown traz as semanas, as datas e o quem", () => {
    const md = cronogramaEmMarkdown(c);
    expect(md).toMatch(/### Semana 1 \(01\/12 a 07\/12\)/);
    expect(md).toMatch(/— (agência|cliente|agência e cliente) — até/);
  });

  it("a trilha rápida tem menos itens que a completa", () => {
    const n = (x: typeof c) => x.semanas.reduce((t, s) => t + s.itens.length, 0);
    expect(n(cronogramaDaFase(1, { ...ctx, tipo: "rapida" }, "2026-12-01"))).toBeLessThan(n(c));
  });
});
