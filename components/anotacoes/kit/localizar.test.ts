import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { acharNoDocumento } from "./localizar";

const esquema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    hardBreak: { group: "inline", inline: true, selectable: false, toDOM: () => ["br"] },
    paragraph: { group: "block", content: "inline*", toDOM: () => ["p", 0] },
  },
  marks: { bold: { toDOM: () => ["b", 0] } },
});
const p = (...filhos: (string | { b: string })[]) => esquema.nodes.paragraph.create(null, filhos.map((f) => (typeof f === "string" ? esquema.text(f) : esquema.text(f.b, [esquema.marks.bold.create()]))));
const doc = (...ps: ReturnType<typeof p>[]) => esquema.nodes.doc.create(null, ps);
const trechos = (d: ReturnType<typeof doc>, termo: string, o = {}) => acharNoDocumento(d, termo, { maiusculas: false, palavraInteira: false, ...o }).map((a) => d.textBetween(a.de, a.ate));

describe("localizar", () => {
  it("acha todas as ocorrências, sem diferenciar maiúsculas por padrão", () => {
    const d = doc(p("Casa casa CASA"), p("outra casa"));
    expect(trechos(d, "casa")).toEqual(["Casa", "casa", "CASA", "casa"]);
  });
  it("pode diferenciar maiúsculas e minúsculas", () => { expect(trechos(doc(p("Casa casa CASA")), "casa", { maiusculas: true })).toEqual(["casa"]); });
  it("palavra inteira não pega pedaço de outra palavra", () => {
    expect(trechos(doc(p("casa casaco casas a casa.")), "casa", { palavraInteira: true })).toEqual(["casa", "casa"]);
  });
  it("trata o termo como texto, não como expressão", () => { expect(trechos(doc(p("a.b a+b axb")), "a.b")).toEqual(["a.b"]); expect(trechos(doc(p("1+1=2")), "1+1")).toEqual(["1+1"]); });
  it("acha através de trechos com formatação diferente", () => {
    const d = doc(p("an", { b: "te" }, "nas"));
    const [a] = acharNoDocumento(d, "antenas");
    expect(d.textBetween(a.de, a.ate)).toBe("antenas");
  });
  it("não atravessa parágrafos nem quebras de linha", () => {
    expect(acharNoDocumento(doc(p("ca"), p("sa")), "casa")).toEqual([]);
    const d = esquema.nodes.doc.create(null, [esquema.nodes.paragraph.create(null, [esquema.text("ca"), esquema.nodes.hardBreak.create(), esquema.text("sa")])]);
    expect(acharNoDocumento(d, "casa")).toEqual([]);
  });
  it("termo vazio não acha nada e acentos contam como letras", () => {
    expect(acharNoDocumento(doc(p("texto")), "")).toEqual([]);
    expect(trechos(doc(p("ação e Ação")), "ação")).toEqual(["ação", "Ação"]);
    expect(trechos(doc(p("coração")), "ação", { palavraInteira: true })).toEqual([]);
  });
});
