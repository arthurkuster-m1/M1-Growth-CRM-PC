import { describe, expect, it } from "vitest";

import { ajustarCartoes, cartoesDoDocumento, lerDocumento, MAXIMO_DE_BLOCOS_NA_RAIZ, mesmoDocumento, semLinhasVaziasNoFim, type Documento } from "@/lib/anotacoes/documento";

const texto = (t: string) => ({ type: "text", text: t });
const paragrafo = (t = ""): Documento[number] => (t ? { type: "paragraph", content: [texto(t)] } : { type: "paragraph" });
const cartao = (pageId: string): Documento[number] => ({ type: "subpagina", attrs: { pageId } });

describe("anotações — documento do editor", () => {
  it("lê só nós válidos; o formato muito antigo da Estratégia some em vez de quebrar", () => {
    const lido = lerDocumento([paragrafo("a"), { tipo: "texto", texto: "oi" }, 5, null]);
    expect(lido).toEqual([paragrafo("a")]);
    expect(lerDocumento("lixo")).toEqual([]);
    expect(lerDocumento(null)).toEqual([]);
  });

  it("abre o que o editor não conhece (fica o texto) e tira marca e link perigosos", () => {
    const lido = lerDocumento([
      { type: "caixaEstranha", content: [paragrafo("dentro")] },
      { type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "cor" }, { type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "bold" }] }] },
      { type: "heading", attrs: { level: 6 }, content: [texto("t")] },
    ]);
    expect(lido[0]).toEqual(paragrafo("dentro"));
    expect(lido[1]!.content![0]!.marks).toEqual([{ type: "bold" }]);
    expect(lido[2]!.attrs).toEqual({ level: 3 });
  });

  it("converte uma página gravada no formato antigo (blocos do BlockNote)", () => {
    const lido = lerDocumento([{ id: "a", type: "paragraph", props: {}, content: [{ type: "text", text: "oi", styles: { bold: true } }], children: [] }]);
    expect(lido).toEqual([{ type: "paragraph", content: [{ type: "text", text: "oi", marks: [{ type: "bold" }] }] }]);
  });

  it("corta o que passa do teto de blocos na raiz", () => {
    const muitos = Array.from({ length: MAXIMO_DE_BLOCOS_NA_RAIZ + 10 }, (_, i) => paragrafo(`${i}`));
    expect(lerDocumento(muitos)).toHaveLength(MAXIMO_DE_BLOCOS_NA_RAIZ);
  });

  it("lista as subpáginas citadas na ordem do texto, também dentro de outros blocos", () => {
    const doc: Documento = [cartao("p2"), { type: "blockquote", content: [cartao("p1")] }, cartao("p3")];
    expect(cartoesDoDocumento(doc)).toEqual(["p2", "p1", "p3"]);
  });

  it("ajusta os cartões à árvore: tira o que não é mais filha, o repetido, e acrescenta o que falta", () => {
    const doc: Documento = [cartao("p1"), paragrafo("t"), cartao("p1"), cartao("fora")];
    const ajustado = ajustarCartoes(doc, ["p1", "p2"]);
    expect(cartoesDoDocumento(ajustado)).toEqual(["p1", "p2"]);
    expect(ajustado).toContainEqual(paragrafo("t"));
    expect(ajustado[ajustado.length - 1]).toEqual(cartao("p2")); // o cartão novo vai para o fim
  });

  it("sem filhas, não deixa cartão nenhum; bloco que só tinha o cartão não fica vazio", () => {
    expect(cartoesDoDocumento(ajustarCartoes([cartao("a")], []))).toEqual([]);
    expect(ajustarCartoes([{ type: "blockquote", content: [cartao("a")] }], [])).toEqual([{ type: "blockquote", content: [{ type: "paragraph" }] }]);
  });

  describe("galeria", () => {
    it("o editor reconhece a galeria (não a abre como tipo desconhecido) e os cartões dentro dela contam como subpáginas", () => {
      const doc: Documento = [cartao("p1"), { type: "galeria", content: [cartao("p2"), cartao("p3")] }];
      expect(lerDocumento(doc)).toEqual(doc);
      expect(cartoesDoDocumento(doc)).toEqual(["p1", "p2", "p3"]);
    });

    it("a cor escolhida do card (capa) sobrevive a abrir e a ajustar o documento", () => {
      const doc: Documento = [{ type: "galeria", content: [{ type: "subpagina", attrs: { pageId: "p1", capa: "rosa" } }] }];
      expect(lerDocumento(doc)).toEqual(doc);
      expect(ajustarCartoes(doc, ["p1"])).toEqual(doc);
    });

    it("tira da galeria o cartão que não é mais filha, sem encher a galeria de parágrafo", () => {
      const ajustado = ajustarCartoes([{ type: "galeria", content: [cartao("p1"), cartao("fora")] }], ["p1"]);
      expect(ajustado).toEqual([{ type: "galeria", content: [cartao("p1")] }]);
      expect(ajustarCartoes([{ type: "galeria", content: [cartao("fora")] }], [])).toEqual([{ type: "galeria", content: [] }]);
    });

    it("a filha que ainda não tem cartão vai para o fim da página, fora da galeria", () => {
      const ajustado = ajustarCartoes([{ type: "galeria", content: [cartao("p1")] }], ["p1", "p2"]);
      expect(ajustado).toEqual([{ type: "galeria", content: [cartao("p1")] }, cartao("p2")]);
    });
  });
});

describe("botão de texto", () => {
  const botao = (href: unknown, cor?: string) => ({ type: "botao", attrs: { href, ...(cor ? { cor } : {}) } });
  const linha = (...marks: { type: string; attrs?: Record<string, unknown> }[]): Documento => [{ type: "paragraph", content: [{ type: "text", text: "Abrir", marks }] }];
  it("o editor reconhece a marca (com link e cor) e a guarda como está", () => {
    expect(lerDocumento(linha(botao("https://exemplo.com", "azul")))).toEqual(linha(botao("https://exemplo.com", "azul")));
  });
  it("marca com endereço perigoso é descartada (o texto fica)", () => {
    expect(lerDocumento(linha(botao("javascript:alert(1)")))).toEqual([{ type: "paragraph", content: [{ type: "text", text: "Abrir" }] }]);
    expect(lerDocumento(linha(botao(undefined)))).toEqual([{ type: "paragraph", content: [{ type: "text", text: "Abrir" }] }]);
  });
});

describe("comparar documentos", () => {
  const p = (t?: string) => (t ? { type: "paragraph", content: [texto(t)] } : { type: "paragraph" });
  it("linhas vazias no fim não contam como mudança", () => {
    expect(semLinhasVaziasNoFim([p("a"), p(), p()])).toEqual([p("a")]);
    expect(mesmoDocumento([p("a")], [p("a"), p()])).toBe(true);
    expect(mesmoDocumento([p("a"), p()], [p("a")])).toBe(true);
  });
  it("mas linha vazia no meio, ou texto diferente, conta", () => {
    expect(mesmoDocumento([p("a"), p(), p("b")], [p("a"), p("b")])).toBe(false);
    expect(mesmoDocumento([p("a")], [p("b")])).toBe(false);
    expect(mesmoDocumento([], [p()])).toBe(true);
  });
});

describe("cor do texto", () => {
  it("a marca de cor do trecho é mantida ao ler", () => {
    const doc = lerDocumento([{ type: "paragraph", content: [{ type: "text", text: "oi", marks: [{ type: "corDoTexto", attrs: { cor: "azul", fundo: null } }] }] }]);
    expect(doc[0]?.content?.[0]?.marks?.[0]?.type).toBe("corDoTexto");
  });
});
