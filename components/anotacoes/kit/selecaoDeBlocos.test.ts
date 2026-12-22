import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { limitesDaFaixa, posDoFilho, recipienteDe } from "./lote";
import { blocoDaPosicao } from "./selecao";

const esquema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "inline*", toDOM: () => ["p", 0] },
    details: { group: "block", content: "detailsSummary detailsContent", toDOM: () => ["div", 0] },
    detailsSummary: { content: "inline*", toDOM: () => ["summary", 0] },
    detailsContent: { content: "block+", toDOM: () => ["div", 0] },
  },
});
const p = (t: string) => esquema.nodes.paragraph.create(null, esquema.text(t));
const toggle = (titulo: string, ...filhos: ReturnType<typeof p>[]) => esquema.nodes.details.create(null, [esquema.nodes.detailsSummary.create(null, esquema.text(titulo)), esquema.nodes.detailsContent.create(null, filhos)]);
const doc = esquema.nodes.doc.create(null, [toggle("A", p("a1"), p("a2"), p("a3")), p("fora")]);

describe("selecionar blocos dentro de toggles", () => {
  it("o bloco de um cursor dentro do toggle é o bloco de dentro, e no título é o próprio toggle", () => {
    // doc: details(0) > summary(1..) "A"(2) ; content ; a1 ...
    let achado: { pai: number; i: number } | null = null;
    doc.descendants((no, pos) => { if (no.isText && no.text === "a2") achado = blocoDaPosicao(doc.resolve(pos + 1)); });
    expect(achado).toMatchObject({ i: 1 });
    expect((achado as unknown as { pai: number }).pai).toBeGreaterThan(0);
    let titulo: { pai: number; i: number } | null = null;
    doc.descendants((no, pos) => { if (no.isText && no.text === "A") titulo = blocoDaPosicao(doc.resolve(pos + 1)); });
    expect(titulo).toEqual({ pai: 0, i: 0 });
  });
  it("a faixa de dentro do toggle tem só os blocos dele, com as posições certas", () => {
    let pai = 0;
    doc.descendants((no, pos) => { if (no.type.name === "detailsContent") pai = pos + 1; });
    expect(recipienteDe(doc, pai)?.type.name).toBe("detailsContent");
    const l = limitesDaFaixa(doc, 0, 1, pai)!;
    expect(l).toMatchObject({ i0: 0, i1: 1, pai });
    expect(doc.textBetween(l.de, l.ate, " ")).toBe("a1 a2");
    expect(posDoFilho(doc, 2, pai)).toBe(l.ate);
    expect(limitesDaFaixa(doc, 0, 9, pai)!.i1).toBe(2);   // não passa do último de dentro
  });
  it("a faixa da página continua pegando os blocos de primeiro nível", () => {
    const l = limitesDaFaixa(doc, 0, 1)!;
    expect(l).toMatchObject({ i0: 0, i1: 1, pai: 0, de: 0, ate: doc.content.size });
    expect(recipienteDe(doc, 3)).toBeNull();   // dentro do título: não é recipiente de blocos
  });
});
