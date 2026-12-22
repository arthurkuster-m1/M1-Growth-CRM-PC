import { describe, expect, it } from "vitest";
import { Schema, type Node as NoPM } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { alternarToggles, backspaceSobeParaOTitulo, deleteTrazALinhaDeBaixo, linhaViraToggle } from "./toggle";

const esquema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "text*", toDOM: () => ["p", 0] },
    heading: { group: "block", content: "text*", attrs: { level: { default: 1 } }, toDOM: () => ["h1", 0] },
    details: { group: "block", content: "detailsSummary detailsContent", attrs: { open: { default: false }, nivel: { default: null } }, defining: true, toDOM: () => ["details", 0] },
    detailsSummary: { content: "text*", toDOM: () => ["summary", 0] },
    detailsContent: { content: "block+", toDOM: () => ["div", 0] },
  },
});
const p = (t = "") => esquema.nodes.paragraph.create(null, t ? esquema.text(t) : undefined);
const det = (open: boolean, titulo: string, ...linhas: string[]) => esquema.nodes.details.create({ open }, [esquema.nodes.detailsSummary.create(null, titulo ? esquema.text(titulo) : undefined), esquema.nodes.detailsContent.create(null, linhas.map((l) => p(l)))]);
const doc = (...nos: NoPM[]) => esquema.nodes.doc.create(null, nos);
const resumo = (d: NoPM) => d.content.content.map((n) => (n.type.name === "details" ? { aberto: n.attrs.open, titulo: n.child(0).textContent, dentro: n.child(1).content.content.map((x) => x.textContent) } : n.textContent));
const em = (d: NoPM, pos: number) => EditorState.create({ doc: d, selection: TextSelection.create(d, pos) });
// posições (título "T"): 0 antes do toggle · 2 começo do título · 3 fim do título · 6 começo da 1ª linha de dentro · 10 começo da 2ª linha

describe("toggle: linha vira título", () => {
  it("a linha com texto vira o título e deixa uma linha vazia dentro", () => {
    const s = em(doc(p("meu texto")), 1); const tr = s.tr;
    expect(linhaViraToggle(tr)).toBe(true);
    expect(resumo(tr.doc)).toEqual([{ aberto: true, titulo: "meu texto", dentro: [""] }]);
  });
  it("linha vazia fica de fora (o toggle comum serve)", () => { expect(linhaViraToggle(em(doc(p("")), 1).tr)).toBe(false); });
  it("um título vira toggle do MESMO nível, com o texto no título (e não dentro)", () => {
    for (const level of [1, 2, 3]) {
      const s = em(doc(esquema.nodes.heading.create({ level }, esquema.text("Capítulo"))), 1); const tr = s.tr;
      expect(linhaViraToggle(tr)).toBe(true);
      expect(resumo(tr.doc)).toEqual([{ aberto: true, titulo: "Capítulo", dentro: [""] }]);
      expect(tr.doc.child(0).attrs.nivel).toBe(level);
    }
  });
  it("um título vazio também vira toggle do mesmo nível", () => {
    const tr = em(doc(esquema.nodes.heading.create({ level: 2 })), 1).tr;
    expect(linhaViraToggle(tr)).toBe(true);
    expect(tr.doc.child(0).attrs.nivel).toBe(2);
  });
});

describe("toggle: Backspace e Delete juntam título e primeira linha", () => {
  it("Backspace no começo da primeira linha de dentro sobe para o título", () => {
    const d = doc(det(true, "T", "um", "dois"));
    const tr = backspaceSobeParaOTitulo(em(d, 6));
    expect(tr && resumo(tr.doc)).toEqual([{ aberto: true, titulo: "Tum", dentro: ["dois"] }]);
    expect(tr?.selection.from).toBe(3);   // o cursor fica na emenda
  });
  it("sendo a única linha de dentro, sobra uma linha vazia", () => {
    const tr = backspaceSobeParaOTitulo(em(doc(det(true, "T", "um")), 6));
    expect(tr && resumo(tr.doc)).toEqual([{ aberto: true, titulo: "Tum", dentro: [""] }]);
  });
  it("só age no começo da primeira linha", () => {
    expect(backspaceSobeParaOTitulo(em(doc(det(true, "T", "um", "dois")), 7))).toBeNull();
    expect(backspaceSobeParaOTitulo(em(doc(det(true, "T", "um", "dois")), 10))).toBeNull();
  });
  it("Delete no fim do título traz a primeira linha de baixo", () => {
    const tr = deleteTrazALinhaDeBaixo(em(doc(det(true, "T", "um", "dois")), 3));
    expect(tr && tr !== "nada" && resumo(tr.doc)).toEqual([{ aberto: true, titulo: "Tum", dentro: ["dois"] }]);
  });
  it("Delete não faz nada se o toggle está fechado, no meio do título ou se não há o que subir", () => {
    expect(deleteTrazALinhaDeBaixo(em(doc(det(false, "T", "um")), 3))).toBeNull();
    expect(deleteTrazALinhaDeBaixo(em(doc(det(true, "Ti", "um")), 3))).toBeNull();
    expect(deleteTrazALinhaDeBaixo(em(doc(det(true, "T", "")), 3))).toBe("nada");
  });
});

describe("toggle: Ctrl+Enter", () => {
  it("abre o toggle fechado e fecha o aberto, com o cursor no título", () => {
    const aberto = alternarToggles(em(doc(det(false, "T", "um")), 2));
    expect(aberto && resumo(aberto.doc)).toEqual([{ aberto: true, titulo: "T", dentro: ["um"] }]);
    const fechado = alternarToggles(em(doc(det(true, "T", "um")), 2));
    expect(fechado && resumo(fechado.doc)).toEqual([{ aberto: false, titulo: "T", dentro: ["um"] }]);
  });
  it("fechando com o cursor lá dentro, o cursor vai para o fim do título", () => {
    const tr = alternarToggles(em(doc(det(true, "T", "um")), 7));
    expect(tr?.selection.from).toBe(3);
  });
  it("em massa: abre todos se algum está fechado; fecha todos se todos estão abertos", () => {
    const d = doc(det(false, "A", "x"), det(true, "B", "y"), p("fora"), det(false, "C", "z"));
    const s = EditorState.create({ doc: d, selection: TextSelection.create(d, 1, d.content.size - 1) });
    const abrir = alternarToggles(s);
    expect(abrir && resumo(abrir.doc).filter((x) => typeof x === "object").map((x) => (x as { aberto: boolean }).aberto)).toEqual([true, true, true]);
    const d2 = abrir!.doc, s2 = EditorState.create({ doc: d2, selection: TextSelection.create(d2, 1, d2.content.size - 1) });
    const fechar = alternarToggles(s2);
    expect(fechar && resumo(fechar.doc).filter((x) => typeof x === "object").map((x) => (x as { aberto: boolean }).aberto)).toEqual([false, false, false]);
  });
  it("faixa de blocos do lasso conta como seleção", () => {
    const d = doc(det(false, "A", "x"), det(false, "B", "y"));
    const tr = alternarToggles(em(d, 2), { de: 0, ate: d.content.size });
    expect(tr && resumo(tr.doc).map((x) => (x as { aberto: boolean }).aberto)).toEqual([true, true]);
  });
  it("fora de toggle não faz nada (o Ctrl+Enter segue quebrando a linha)", () => { expect(alternarToggles(em(doc(p("abc")), 2))).toBeNull(); });
});
