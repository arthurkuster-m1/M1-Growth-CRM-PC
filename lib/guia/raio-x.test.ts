import { describe, expect, it } from "vitest";

import { CAMPOS_DO_RAIO_X, raioXDasRespostas, raioXEmMarkdown, raioXTemDados } from "./raio-x";
import type { RespostasDaFase0 } from "./onboarding";

const campo = (r: ReturnType<typeof raioXDasRespostas>, chave: string) =>
  r.find((c) => c.chave === chave)!;

describe("Raio-X do cliente", () => {
  it("tem os 13 campos do roteiro do Arthur, sem repetir", () => {
    expect(CAMPOS_DO_RAIO_X).toHaveLength(13);
    expect(new Set(CAMPOS_DO_RAIO_X.map((c) => c.chave)).size).toBe(13);
  });

  it("sem respostas, tudo vazio e o markdown diz 'não informado'", () => {
    const r = raioXDasRespostas({});
    expect(raioXTemDados(r)).toBe(false);
    expect(r.every((c) => c.origem === "vazio")).toBe(true);
    expect(raioXEmMarkdown(r)).toContain("**Nicho de atuação:** _(não informado)_");
  });

  it("monta os campos das respostas, com o rótulo da opção e dinheiro em reais", () => {
    const respostas: RespostasDaFase0 = {
      C2: { valor: "clinica" },
      G3: { valor: "Clareamento a laser" },
      G6: { valor: 150_000 },
      K2: { valor: 12_000_000 },
      K11: { valor: 6_000_000 },
      K9: { valor: 300_000 },
      I6: { valor: "Medo de passar vergonha ao sorrir" },
      E5: { valor: ["resposta", "noshow"] },
      E5b: { valor: "O time demora horas para responder." },
    };
    const r = raioXDasRespostas(respostas);
    expect(campo(r, "nicho").valor).toBe("Clínica ou saúde");
    expect(campo(r, "produto").valor).toBe("Clareamento a laser");
    expect(campo(r, "ticket").valor).toMatch(/1\.500,00/);
    expect(campo(r, "faturamento").valor).toMatch(
      /10\.000,00 por mês \(média dos últimos 12 meses\)/,
    );
    expect(campo(r, "meta").valor).toMatch(/60\.000,00/);
    expect(campo(r, "verba").valor).toMatch(/3\.000,00 por mês/);
    expect(campo(r, "dor").valor).toBe("Medo de passar vergonha ao sorrir");
    expect(campo(r, "gargalo").valor).toBe(
      "Demora para responder, Faltas (no-show)\nO time demora horas para responder.",
    );
    expect(campo(r, "nicho").origem).toBe("respostas");
  });

  it("o produto cai para outras respostas quando o carro-chefe não foi dito", () => {
    expect(campo(raioXDasRespostas({ G2: { valor: "Consulta" } }), "produto").valor).toBe(
      "Consulta",
    );
    expect(campo(raioXDasRespostas({ G1: { valor: "Consulta e limpeza" } }), "produto").valor).toBe(
      "Consulta e limpeza",
    );
  });

  it("a oferta junta promessa, garantia e vitórias rápidas só do que foi respondido", () => {
    const r = raioXDasRespostas({
      G11: { valor: "Sorriso em 2 semanas" },
      H6: { valor: "Satisfação ou dinheiro de volta" },
    });
    expect(campo(r, "oferta").valor).toBe(
      "Promessa: Sorriso em 2 semanas\nGarantia: Satisfação ou dinheiro de volta",
    );
  });

  it("o texto editado à mão vale mais e vira origem 'manual'; o automático continua guardado", () => {
    const r = raioXDasRespostas(
      { C2: { valor: "clinica" } },
      { nicho: "  Odontologia estética  " },
    );
    const c = campo(r, "nicho");
    expect(c.valor).toBe("Odontologia estética");
    expect(c.manual).toBe("Odontologia estética");
    expect(c.automatico).toBe("Clínica ou saúde");
    expect(c.origem).toBe("manual");
  });

  it("edição vazia ou só espaço não conta: volta ao automático", () => {
    const c = campo(raioXDasRespostas({ C2: { valor: "loja" } }, { nicho: "   " }), "nicho");
    expect(c.origem).toBe("respostas");
    expect(c.valor).toBe("Loja");
  });

  it("'Não sei' não entra no Raio-X", () => {
    expect(raioXTemDados(raioXDasRespostas({ I6: { naoSei: true } }))).toBe(false);
  });

  it("campo de várias linhas vira lista recuada no markdown", () => {
    const md = raioXEmMarkdown(
      raioXDasRespostas({ G11: { valor: "Promessa X" }, H6: { valor: "Garantia Y" } }),
    );
    expect(md).toContain("- **Oferta irrecusável:** Promessa: Promessa X\n  Garantia: Garantia Y");
  });

  it("nunca pede nem guarda dado pessoal de lead", () => {
    const md = raioXEmMarkdown(raioXDasRespostas({}));
    expect(md).not.toMatch(/telefone|e-mail|senha/i);
  });
});
