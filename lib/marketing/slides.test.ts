import { describe, expect, it } from "vitest";

import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import type { NoDoDocumento } from "@/lib/anotacoes/documento";
import { blocoEmBranco } from "@/lib/marketing/blocos";

import { CABE_NO_SLIDE, slidesDaPagina } from "./slides";

const t = (level: number, text: string): NoDoDocumento => ({
  type: "heading",
  attrs: { level },
  content: [{ type: "text", text }],
});
const p = (text = "x"): NoDoDocumento => ({ type: "paragraph", content: [{ type: "text", text }] });
const bloco = (nome: string): NoDoDocumento => ({
  type: "callout",
  attrs: { nome },
  content: [p()],
});
const vazia: NoDoDocumento = { type: "paragraph" };
const nos = (d: NoDoDocumento[]) => slidesDaPagina(d).map((s) => s.nos);

describe("slidesDaPagina", () => {
  it("sem nada escrito: só a capa", () => {
    expect(slidesDaPagina([]).map((s) => s.tipo)).toEqual(["capa"]);
    expect(nos([vazia, vazia])).toEqual([[]]);
  });
  it("título de nível 1 e 2 abre slide e leva o que vem depois; o de nível 3 fica dentro", () => {
    expect(nos([t(1, "Persona"), p(), t(2, "Dores"), t(3, "Uma"), p(), t(1, "Fim")])).toEqual([
      [],
      [t(1, "Persona"), p()],
      [t(2, "Dores"), t(3, "Uma"), p()],
      [t(1, "Fim")],
    ]);
  });
  it("o que vem antes do primeiro título forma um slide", () => {
    expect(nos([p("a"), t(1, "Depois")])).toEqual([[], [p("a")], [t(1, "Depois")]]);
  });
  it("slide cheio continua no seguinte", () => {
    const muitos = Array.from({ length: CABE_NO_SLIDE + 2 }, (_, i) => bloco(`b${i}`));
    expect(nos([t(1, "Longo"), ...muitos]).map((n) => n.length)).toEqual([0, CABE_NO_SLIDE + 1, 2]);
  });
  it("parágrafo pesa pelo tamanho: vários curtos cabem juntos, os longos se repartem", () => {
    expect(nos(Array.from({ length: 8 }, () => p())).length).toBe(2);
    expect(nos(Array.from({ length: 4 }, () => p("a".repeat(900)))).length).toBe(5);
  });
  it("o subtítulo nunca fica sozinho no fim do slide", () => {
    const quase = Array.from({ length: CABE_NO_SLIDE - 1 }, (_, i) => bloco(`b${i}`));
    const s = nos([...quase, t(3, "Sub"), bloco("grudado")]);
    expect(s).toEqual([[], quase, [t(3, "Sub"), bloco("grudado")]]);
  });
  it("o divisor quebra o slide; ele, o índice e as linhas vazias não aparecem", () => {
    expect(nos([p("a"), { type: "horizontalRule" }, { type: "indice" }, vazia, p("b")])).toEqual([
      [],
      [p("a")],
      [p("b")],
    ]);
  });
  it("oferta, tabela e calculadora ficam sozinhas, mesmo dentro de uma coluna", () => {
    const [oferta, tabela, calculadora] = nosDosBlocos([
      blocoEmBranco("oferta", "o"),
      blocoEmBranco("tabela", "t"),
      blocoEmBranco("calculadora", "c"),
    ]) as [NoDoDocumento, NoDoDocumento, NoDoDocumento];
    const colunas = {
      type: "colunas",
      content: [
        { type: "coluna", content: [calculadora] },
        { type: "coluna", content: [p()] },
      ],
    };
    expect(nos([t(1, "Oferta"), oferta, p("depois"), tabela, colunas])).toEqual([
      [],
      [t(1, "Oferta"), oferta],
      [p("depois")],
      [tabela],
      [colunas],
    ]);
  });
});
