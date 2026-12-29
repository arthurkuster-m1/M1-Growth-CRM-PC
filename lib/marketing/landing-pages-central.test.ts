import { describe, expect, it } from "vitest";

import { ESTILOS, IDS_DOS_ESTILOS } from "./estilos-de-lp";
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
  ehAEstruturaPronta,
  estruturaDoEstilo,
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
      estilo: "",
      detalhes_do_estilo: "",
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
    const estrutura = estruturaDoEstilo("", () => `s${n++}`);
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

describe("os estilos de site", () => {
  const com = (tecnico: Record<string, unknown>) => paginaDaLinha({ ...LINHA, tecnico });
  const prompt = (id: string, p: ReturnType<typeof com>) =>
    MODELOS_DE_PROMPT.find((m) => m.id === id)!.montar(p);

  it("todo estilo está descrito uma vez, e a estrutura dele passa na validação", () => {
    expect(ESTILOS.map((e) => e.id)).toEqual([...IDS_DOS_ESTILOS]);
    let n = 0;
    for (const { id } of ESTILOS) {
      const estrutura = estruturaDoEstilo(id, () => `s${n++}`);
      expect(estrutura.length).toBeGreaterThan(0);
      expect(edicaoDaPaginaSchema.safeParse({ estrutura }).success).toBe(true);
    }
  });

  it("reconhece a estrutura pronta em que ninguém mexeu", () => {
    const pronta = estruturaDoEstilo("typeform", () => "x");
    expect(ehAEstruturaPronta(pronta, "typeform")).toBe(true);
    expect(ehAEstruturaPronta(pronta, "agendamento")).toBe(false);
    pronta[1]!.titulo = "Qual é o seu negócio?";
    expect(ehAEstruturaPronta(pronta, "typeform")).toBe(false);
  });

  it("sem estilo, os prompts não falam de estilo", () => {
    for (const m of MODELOS_DE_PROMPT) expect(m.montar(com({}))).not.toMatch(/estilo da página/i);
  });

  it("o estilo escolhido chega a todos os prompts e muda o de construir", () => {
    const p = com({ estilo: "typeform", detalhes_do_estilo: "Fundo bege" });
    for (const m of MODELOS_DE_PROMPT) {
      expect(m.montar(p)).toContain("Estilo da página: Typeform");
      expect(m.montar(p)).toContain("Detalhes do estilo: Fundo bege");
    }
    expect(prompt("front", p)).toContain("Barra de progresso");
    expect(prompt("front", com({ estilo: "conversa_whatsapp" }))).toContain("digitando");
    expect(prompt("front", com({ estilo: "typeform_agendamento" }))).toContain(
      "a última etapa é a agenda",
    );
    expect(prompt("back", com({ estilo: "agendamento" }))).toContain("horario_escolhido");
    expect(prompt("front", p)).toContain("Viu Forms");
    expect(prompt("back", com({ estilo: "conversa_whatsapp" }))).toContain(
      "Peça SEMPRE o WhatsApp",
    );
  });

  it("no estilo livre vale o que a pessoa descreveu", () => {
    const p = com({ estilo: "outro", detalhes_do_estilo: "Um quiz com nota no fim" });
    expect(prompt("front", p)).toContain("Estilo da página: Um quiz com nota no fim");
  });

  it("um estilo que esta versão não conhece não apaga o resto da ficha", () => {
    const p = com({ estilo: "do_futuro", repositorio: "git/x" });
    expect(p.tecnico.estilo).toBe("");
    expect(p.tecnico.repositorio).toBe("git/x");
  });
});
