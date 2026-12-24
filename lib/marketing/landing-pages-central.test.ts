import { describe, expect, it } from "vitest";

import {
  conversaoDaPagina,
  custoPorLead,
  edicaoDaPaginaSchema,
  linkComProtocolo,
  novaPaginaSchema,
  paginaDaLinha,
  resultadoDaLinha,
  SEM_RESULTADO,
} from "./landing-pages-central";
import {
  estruturaDeCaptacao,
  estruturaEmTexto,
  MODELOS_DE_PROMPT,
  novaSecao,
} from "./landing-pages-modelos";

const LINHA = {
  id: "p1",
  name: "Oferta",
  code: "LP-001",
  url: "https://site.com/oferta",
  status: "no_ar",
  position: "1000",
  created_at: "2026-12-01",
};

describe("a ficha da landing page", () => {
  it("lê uma linha vazia sem quebrar e ignora o que não reconhece", () => {
    const p = paginaDaLinha({
      ...LINHA,
      estrutura: [{ lixo: true }],
      prompts: null,
      tecnico: null,
    });
    expect(p.estrutura).toEqual([]);
    expect(p.prompts).toEqual([]);
    expect(p.tecnico).toEqual({
      repositorio: "",
      projeto: "",
      destino_dos_leads: "",
      conferido: [],
    });
    expect(p.position).toBe(1000);
  });

  it("aceita o link colado sem https e recusa o que não é endereço", () => {
    expect(linkComProtocolo(" site.com/a ")).toBe("https://site.com/a");
    expect(linkComProtocolo("http://site.com")).toBe("http://site.com");
    expect(linkComProtocolo("  ")).toBe("");
    expect(novaPaginaSchema.safeParse({ name: "A", url: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(novaPaginaSchema.safeParse({ name: " " }).success).toBe(false);
    expect(edicaoDaPaginaSchema.safeParse({}).success).toBe(false);
  });

  it("não aceita trocar a empresa pelo corpo do pedido", () => {
    expect(edicaoDaPaginaSchema.parse({ name: "B", organization_id: "outra" })).toEqual({
      name: "B",
    });
  });
});

describe("os resultados", () => {
  it("sem anúncio não inventa zero: mostra que não há número", () => {
    const r = resultadoDaLinha({ leads: 3, recebido_cents: 12345, investido: null });
    expect(r.recebido).toBe(123.45);
    expect(r.investido).toBeNull();
    expect(custoPorLead(r)).toBeNull();
    expect(conversaoDaPagina(r)).toBeNull();
  });
  it("calcula conversão e custo por lead", () => {
    const r = { ...SEM_RESULTADO, leads: 5, visitas: 50, investido: 100 };
    expect(conversaoDaPagina(r)).toBe(10);
    expect(custoPorLead(r)).toBe(20);
    expect(custoPorLead({ ...r, leads: 0 })).toBeNull();
  });
});

describe("os modelos", () => {
  it("a estrutura pronta começa no topo e passa na validação", () => {
    let n = 0;
    const estrutura = estruturaDeCaptacao(() => `s${n++}`);
    expect(estrutura[0]!.tipo).toBe("topo");
    expect(new Set(estrutura.map((s) => s.id)).size).toBe(estrutura.length);
    expect(edicaoDaPaginaSchema.safeParse({ estrutura }).success).toBe(true);
  });

  it("os prompts prontos levam o que está na ficha", () => {
    const pagina = paginaDaLinha({
      ...LINHA,
      objetivo: "Donos de clínica",
      estrutura: [{ ...novaSecao("topo", "a"), titulo: "Agenda cheia", texto: "Linha 1\nLinha 2" }],
    });
    for (const m of MODELOS_DE_PROMPT) {
      const texto = m.montar(pagina);
      expect(texto).toContain("Oferta (LP-001)");
      expect(texto).toContain("Donos de clínica");
      expect(texto).not.toMatch(/undefined|null/);
    }
    expect(estruturaEmTexto(pagina.estrutura)).toContain("1. Topo (primeira tela): Agenda cheia");
  });
});
