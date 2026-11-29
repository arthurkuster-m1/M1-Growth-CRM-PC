import { describe, expect, it } from "vitest";

import { blocosSchema } from "@/lib/marketing/blocos";
import { lerChaveDePagina } from "@/lib/marketing/modulos";

import { blocosDoMotor, chaveDaPaginaDoMotor, tituloDaPaginaDoMotor } from "./pagina-do-motor";
import { MOTORES } from "./trilha";

describe("página do motor na Estratégia", () => {
  it("todo motor tem uma chave de subpágina válida de Geração de demanda", () => {
    for (const m of MOTORES) {
      const chave = chaveDaPaginaDoMotor(m.id);
      expect(lerChaveDePagina(chave), chave).toEqual({
        modulo: "estrategia-de-marketing",
        tipo: "estrategia",
      });
    }
  });

  it("as chaves não se repetem", () => {
    const chaves = MOTORES.map((m) => chaveDaPaginaDoMotor(m.id));
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("o título leva o nome do motor", () => {
    expect(tituloDaPaginaDoMotor("pago")).toBe("Estratégia: Tráfego pago");
  });

  it("os blocos são válidos, trazem meta, verba e janela, e começam avisando que é rascunho", () => {
    const b = blocosDoMotor("pago", {
      meta: "20 leads em 30 dias",
      verbaTesteCents: 150000,
      janelaDias: 30,
    });
    expect(() => blocosSchema.parse(b)).not.toThrow();
    expect(b[0]).toMatchObject({ tipo: "destaque", tom: "atencao" });
    const texto = JSON.stringify(b);
    expect(texto).toMatch(/20 leads em 30 dias/);
    expect(texto).toMatch(/1\.500,00/);
    expect(texto).toMatch(/30 dias/);
    expect(texto).toMatch(/Ações deste motor/);
  });

  it("sem verba, diz que é a definir", () => {
    const b = blocosDoMotor("fria", { meta: "x", verbaTesteCents: null, janelaDias: 14 });
    expect(JSON.stringify(b)).toMatch(/a definir/);
  });
});
