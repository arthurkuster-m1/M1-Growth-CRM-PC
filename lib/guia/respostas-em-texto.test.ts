import { describe, expect, it } from "vitest";

import type { RespostasDaFase0 } from "./onboarding";
import { perfilDasRespostas } from "./perfil";
import { respostasEmMarkdown } from "./respostas-em-texto";

const produto = {
  nome: "Consulta",
  cobranca: "unico",
  precoCents: 15_000,
  margem: 62.5,
  vendasMes: 40,
  chefe: true,
};

describe("respostas em texto, para o Dossiê", () => {
  it("vazio quando ninguém respondeu", () => {
    expect(respostasEmMarkdown({})).toBe("");
  });

  it("leva produto com margem, canais que faltam, o que levantar e as respostas antigas", () => {
    const md = respostasEmMarkdown({
      A2: { valor: "11 99999-0000" },
      A3: { naoTem: "quer" },
      A4d: { naoTem: "nao" },
      P1: { valor: [produto] },
      E4: { naoSei: true },
      F1: { valor: "Equipe antiga" },
    }).replace(/\u00a0/g, " ");
    expect(md).toContain("Consulta (carro-chefe): R$ 150,00 · margem 62,5% · 40 vendas por mês");
    expect(md).toContain("**Não tem e quer ter (oportunidade):** Site");
    expect(md).toContain("**Não tem e não é interesse (não recomende):** TikTok");
    expect(md).toContain("(levantar):** O que já tentaram e deu errado?");
    expect(md).toContain("Equipe antiga");
    expect(md).not.toContain("99999");
  });
});

describe("o Perfil saído das respostas", () => {
  const respostas: RespostasDaFase0 = {
    C2: { valor: "advocacia" },
    D1: { valor: ["reuniao", "presencial", "whatsapp"] },
    P1: { valor: [produto] },
    A3: { naoTem: "nao" },
    A4a: { valor: "@aurora" },
  };

  it("sem nicho não há perfil", () => {
    expect(perfilDasRespostas({}, null)).toBeNull();
  });

  it("preenche nicho, modelos, ticket e canais", () => {
    expect(perfilDasRespostas(respostas, null)).toMatchObject({
      nicho: "servico",
      modelos: ["agendamento", "whatsapp"],
      ticketMedioCents: 15_000,
      siteUrl: null,
      instagramUrl: "https://www.instagram.com/aurora",
    });
  });

  it("o que as respostas não dizem fica como estava", () => {
    const atual = {
      ...perfilDasRespostas(respostas, null)!,
      objetivo: "mais_vendas" as const,
      googleNegocioUrl: "https://g.page/x",
    };
    expect(perfilDasRespostas(respostas, atual)).toMatchObject({
      objetivo: "mais_vendas",
      googleNegocioUrl: "https://g.page/x",
    });
  });
});
