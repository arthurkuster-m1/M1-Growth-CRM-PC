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
      expect(texto.replace(/```js[\s\S]*?```/g, "")).not.toMatch(/undefined|null/);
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
    expect(prompt("back", com({ estilo: "agendamento" }))).toContain("lead.agendar");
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

describe("o planejamento da capa e das perguntas", () => {
  const quiz = (mudar: (s: ReturnType<typeof estruturaDoEstilo>) => typeof s = (s) => s) => {
    let n = 0;
    return {
      ...paginaDaLinha({ ...LINHA, tecnico: { estilo: "typeform" } }),
      estrutura: mudar(estruturaDoEstilo("typeform", () => `s${n++}`)),
      recebe_leads: "https://crm.exemplo.test/api/v1/webhooks/in/abc",
    };
  };
  const todos = (p: ReturnType<typeof quiz>) =>
    MODELOS_DE_PROMPT.map((m) => m.montar(p)).join("\n");

  it("o texto exato, a ideia, as opções e quem fica de fora chegam ao prompt", () => {
    const texto = todos(
      quiz((s) => [
        { ...s[0]!, modo: "exato", titulo: "Agenda cheia em 30 dias", para_quem: "Só clínicas" },
        {
          ...novaSecao("pergunta", "p"),
          modo: "ideia",
          titulo: "Quanto fatura",
          resposta: "escolha",
          opcoes: [{ texto: "Mais de 50 mil" }, { texto: "Menos de 5 mil", fora: true }],
        },
      ]),
    );
    expect(texto).toContain("1. Capa: Agenda cheia em 30 dias [texto exato]");
    expect(texto).toContain("Para quem é (linha em itálico): Só clínicas");
    expect(texto).toContain("2. Pergunta: Quanto fatura [ideia]");
    expect(texto).toContain("A) Mais de 50 mil\n");
    expect(texto).toContain("B) Menos de 5 mil (não se encaixa no perfil");
  });

  it("sem capa, nenhum prompt manda fazer uma", () => {
    expect(todos(quiz())).toContain("Capa, nesta ordem");
    const sem = todos(quiz((s) => s.filter((x) => x.tipo !== "capa")));
    expect(sem).toContain("NÃO tem capa");
    expect(sem).not.toMatch(/Capa, nesta ordem|itálico da capa|Avise na capa|Capa curta/);
  });

  it("os campos novos passam na validação, e a estrutura antiga continua valendo", () => {
    const { estrutura } = quiz();
    expect(edicaoDaPaginaSchema.parse({ estrutura }).estrutura).toEqual(estrutura);
    const antiga = [novaSecao("pergunta", "a")];
    expect(paginaDaLinha({ ...LINHA, estrutura: antiga }).estrutura).toEqual(antiga);
  });

  it("os prompts de construir e de ligar levam o endereço do CRM desta página", () => {
    for (const id of ["front", "back"]) {
      const montar = MODELOS_DE_PROMPT.find((m) => m.id === id)!.montar;
      expect(montar(quiz())).toContain('const CRM = "https://crm.exemplo.test/');
      expect(montar({ ...quiz(), recebe_leads: null })).toContain("PARE: esta página ainda não");
    }
  });

  it("página com agenda leva a agenda do CRM; sem agenda, não fala dela", () => {
    const front = MODELOS_DE_PROMPT.find((m) => m.id === "front")!.montar;
    expect(front(quiz())).not.toContain("functions/api/agenda.js");
    const texto = front(quiz((s) => [...s, novaSecao("agenda", "ag")]));
    expect(texto).toContain(
      'const AGENDA = "https://crm.exemplo.test/api/v1/webhooks/in/abc/agenda"',
    );
    expect(texto).toContain("agendamento.html");
  });
});
