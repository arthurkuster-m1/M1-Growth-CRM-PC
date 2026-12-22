import { describe, expect, it } from "vitest";

import { sanear, type Documento } from "@/lib/anotacoes/documento";

import { escreverDescricao, lerDescricao, textoDaDescricao } from "./descricao";

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const antiga = (b: unknown[]) => JSON.stringify({ v: 1, b });

describe("a descrição gravada", () => {
  it("o documento do editor vai e volta igual", () => {
    const d: Documento = [
      { type: "heading", attrs: { level: 2 }, content: p("Pauta").content },
      p("Oi"),
    ];
    expect(lerDescricao(escreverDescricao(d))).toEqual(d);
    expect(textoDaDescricao(escreverDescricao(d))).toBe("Pauta · Oi");
  });
  it("nada escrito grava null", () => {
    expect(escreverDescricao([])).toBeNull();
    expect(escreverDescricao([{ type: "paragraph" }])).toBeNull();
    expect(lerDescricao(null)).toEqual([]);
    expect(textoDaDescricao(null)).toBe("");
  });
  it("texto puro vira uma linha por parágrafo, com os endereços clicáveis", () => {
    expect(lerDescricao("um\nveja https://x.com/a.")).toEqual([
      p("um"),
      {
        type: "paragraph",
        content: [
          { type: "text", text: "veja " },
          {
            type: "text",
            text: "https://x.com/a",
            marks: [{ type: "link", attrs: { href: "https://x.com/a" } }],
          },
          { type: "text", text: "." },
        ],
      },
    ]);
    expect(textoDaDescricao("um\ndois")).toBe("um\ndois");
  });
  it("JSON quebrado não lança: aparece como texto", () => {
    expect(lerDescricao('{"v":1,"b":[')).toEqual([p('{"v":1,"b":[')]);
    expect(lerDescricao('{"v":2,"d":[')).toHaveLength(1);
  });
});

describe("a descrição do editor antigo", () => {
  it("mantém tipo, marcação e o que está dentro; itens seguidos formam uma lista só", () => {
    const d = lerDescricao(
      antiga([
        { id: "1", tipo: "h1", texto: "Plano" },
        { id: "2", tipo: "todo", texto: "feito", marcado: true },
        {
          id: "3",
          tipo: "todo",
          texto: "falta",
          filhos: [{ id: "4", tipo: "bullet", texto: "dentro" }],
        },
        {
          id: "5",
          tipo: "toggle",
          texto: "Abrir",
          aberto: true,
          filhos: [{ id: "6", tipo: "texto", texto: "x" }],
        },
        { id: "7", tipo: "prompt", texto: "linha 1\nlinha 2" },
        { id: "8", tipo: "invenção", texto: "fica" },
      ]),
    );
    expect(d.map((n) => n.type)).toEqual(["heading", "taskList", "details", "prompt", "paragraph"]);
    expect(d[1]!.content!.map((i) => i.attrs?.checked)).toEqual([true, false]);
    expect(d[1]!.content![1]!.content![1]!.type).toBe("bulletList");
    expect(d[2]!.attrs).toEqual({ open: true });
    expect(
      textoDaDescricao(
        antiga([
          { tipo: "h1", texto: "A" },
          { tipo: "texto", texto: "b" },
        ]),
      ),
    ).toBe("A · b");
    // Nada do que a conversão gera é estranho ao editor.
    expect(JSON.stringify(sanear(d))).toContain("linha 1\\nlinha 2");
    expect(sanear(d).map((n) => n.type)).toEqual(d.map((n) => n.type));
  });
  it("um prompt maior que o bloco de prompt não é cortado", () => {
    const grande = "a".repeat(60_000);
    const [n] = lerDescricao(antiga([{ tipo: "prompt", texto: grande }]));
    expect(n).toEqual({ type: "codeBlock", content: [{ type: "text", text: grande }] });
  });
});
