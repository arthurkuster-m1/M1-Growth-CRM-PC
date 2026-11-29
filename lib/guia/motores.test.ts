import { describe, expect, it } from "vitest";

import { recomendarMotores } from "./motores";
import type { RespostasDaFase0 } from "./onboarding";

const r = (x: RespostasDaFase0) => recomendarMotores(x);

describe("recomendação de motores", () => {
  it("sem respostas não recomenda nada", () => {
    const rec = r({});
    expect(rec.ranking).toEqual([]);
    expect(rec.principal).toBeNull();
    expect(rec.respostasUsadas).toBe(0);
  });

  it("clínica local, ticket médio, com verba: a busca local e o pago lideram", () => {
    const rec = r({
      C2: { valor: "clinica" },
      C5: { valor: "local" },
      G6: { valor: 150_000 },
      K9: { valor: 500_000 },
    });
    expect(rec.principal).toBe("busca");
    expect(rec.ranking.slice(0, 2).map((x) => x.motor)).toEqual(["busca", "pago"]);
    expect(rec.ranking[0]!.motivos.join(" ")).toMatch(/atende uma região/);
  });

  it("ticket muito alto, mercado pequeno, sem verba: prospecção, não mídia", () => {
    const rec = r({
      G6: { valor: 5_000_000 },
      K9: { valor: 0 },
      D11: { valor: "poucos" },
    });
    expect(["fria", "quente"]).toContain(rec.principal);
    expect(rec.ranking.some((x) => x.motor === "pago")).toBe(false);
    expect(rec.avisos.join(" ")).toMatch(/Sem verba de mídia/);
  });

  it("oferta que ainda não vende tira o pago da frente e avisa", () => {
    const rec = r({
      G6: { valor: 150_000 },
      K9: { valor: 800_000 },
      G0a: { valor: 0 },
      G0b: { valor: 1 },
      G0c: { valor: 0 },
    });
    expect(rec.principal).not.toBe("pago");
    expect(rec.principal).toBe("quente");
    expect(rec.avisos.join(" ")).toMatch(/valide-a em conversas/);
  });

  it("oferta que já vende não gera aviso", () => {
    const rec = r({
      G6: { valor: 150_000 },
      K9: { valor: 800_000 },
      G0a: { valor: 8 },
      G0b: { valor: 9 },
      G0c: { valor: 7 },
    });
    expect(rec.avisos).toEqual([]);
  });

  it("sem histórico de vendas completo, não pune nem avisa (na dúvida, não conclui)", () => {
    const rec = r({ G6: { valor: 150_000 }, K9: { valor: 800_000 }, G0a: { valor: 0 } });
    expect(rec.avisos).toEqual([]);
    expect(rec.principal).toBe("pago");
  });

  it("quem produz conteúdo ganha orgânico; quem não quer, perde", () => {
    const sim = r({ D10: { valor: true } });
    expect(sim.principal).toBe("organico");
    const nao = r({ D10: { valor: false }, K9: { valor: 800_000 } });
    expect(nao.ranking.some((x) => x.motor === "organico")).toBe(false);
  });

  it("infoproduto abre afiliados e e-mail", () => {
    const rec = r({ C2: { valor: "infoproduto" } });
    const motores = rec.ranking.map((x) => x.motor);
    expect(motores).toContain("afiliados");
    expect(motores).toContain("email");
  });

  it("'Não sei' não conta como resposta", () => {
    const rec = r({ K9: { naoSei: true }, D10: { naoSei: true } });
    expect(rec.respostasUsadas).toBe(0);
  });

  it("indicação e recompra reforçam a prospecção quente e a reativação", () => {
    const rec = r({ D2: { valor: ["indicacao"] }, D7: { valor: ["indicacao", "recompra"] } });
    const motores = rec.ranking.map((x) => x.motor);
    expect(motores).toContain("quente");
    expect(motores).toContain("reativacao");
  });

  it("o ranking vem em ordem e o segundo só existe se também pontuou", () => {
    const rec = r({ C5: { valor: "local" }, C2: { valor: "clinica" } });
    for (let i = 1; i < rec.ranking.length; i++)
      expect(rec.ranking[i - 1]!.pontos).toBeGreaterThanOrEqual(rec.ranking[i]!.pontos);
    expect(rec.segundo).toBe(rec.ranking[1]?.motor ?? null);
    expect(r({ D10: { valor: true } }).segundo).not.toBe(r({ D10: { valor: true } }).principal);
  });
});
