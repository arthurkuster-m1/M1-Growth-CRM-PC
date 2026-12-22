import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { CORES, ehCor, idsFaltando, novoIdDeBloco } from "./blocos";
import { linkDoBloco } from "./operacoes";

const esquema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "inline*", attrs: { id: { default: null } }, toDOM: () => ["p", 0] },
    bulletList: { group: "block", content: "listItem+", attrs: { id: { default: null } }, toDOM: () => ["ul", 0] },
    listItem: { content: "paragraph+", attrs: { id: { default: null } }, toDOM: () => ["li", 0] },
  },
});
const p = (id: string | null, texto = "x") => esquema.nodes.paragraph.create({ id }, texto ? esquema.text(texto) : undefined);

describe("ids de bloco", () => {
  it("dá id a quem não tem, em qualquer nível", () => {
    const doc = esquema.nodes.doc.create(null, [p(null), esquema.nodes.bulletList.create(null, [esquema.nodes.listItem.create(null, [p(null)])])]);
    expect(idsFaltando(doc)).toHaveLength(4);   // 2 parágrafos + lista + item
  });
  it("não mexe em quem já tem id único", () => {
    const doc = esquema.nodes.doc.create(null, [p("a"), p("b")]);
    expect(idsFaltando(doc)).toEqual([]);
  });
  it("troca o id repetido e mantém o do primeiro", () => {
    const doc = esquema.nodes.doc.create(null, [p("a"), p("a"), p("a")]);
    const trocas = idsFaltando(doc);
    expect(trocas).toHaveLength(2);
    expect(trocas.every((t) => t.id !== "a")).toBe(true);
    expect(new Set(trocas.map((t) => t.id)).size).toBe(2);
  });
  it("gera ids diferentes", () => {
    expect(new Set(Array.from({ length: 500 }, novoIdDeBloco)).size).toBe(500);
  });
  it("200 blocos são verificados rápido", () => {
    const doc = esquema.nodes.doc.create(null, Array.from({ length: 200 }, (_, i) => p(`b${i}`)));
    const t = performance.now();
    for (let i = 0; i < 50; i++) idsFaltando(doc);
    expect((performance.now() - t) / 50).toBeLessThan(5);
  });
});

describe("cores e link", () => {
  it("só aceita cores da paleta", () => {
    expect(CORES.every(ehCor)).toBe(true);
    expect(ehCor("neon")).toBe(false);
    expect(ehCor(null)).toBe(false);
  });
  it("o link do bloco leva a página e o bloco", () => {
    expect(linkDoBloco("pag 1", "b2", "https://x.app")).toBe("https://x.app/app/anotacoes?p=pag%201&b=b2");
  });
});
