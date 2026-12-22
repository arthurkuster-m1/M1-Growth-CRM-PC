import { describe, expect, it } from "vitest";
import { blocosParaDocumento } from "@/lib/anotacoes/legado";

const b = (type: string, props: object, content: unknown, children: unknown[] = []) => ({ id: Math.random().toString(36), type, props, content, children });
const t = (text: string, styles: object = {}) => ({ type: "text", text, styles });

describe("anotações — páginas do formato antigo", () => {
  it("agrupa itens seguidos em uma lista só e leva os aninhados para dentro do item", () => {
    const r = blocosParaDocumento([
      b("bulletListItem", {}, [t("a")], [b("bulletListItem", {}, [t("a1")])]),
      b("bulletListItem", {}, [t("b")]),
      b("numberedListItem", {}, [t("um")]),
      b("checkListItem", { checked: true }, [t("feita")]),
      b("checkListItem", { checked: false }, [t("a fazer")]),
    ]);
    expect(r.map((n) => n.type)).toEqual(["bulletList", "orderedList", "taskList"]);
    expect(r[0]!.content).toHaveLength(2);
    expect(r[0]!.content![0]!.content![1]!.type).toBe("bulletList");
    expect(r[2]!.content!.map((i) => i.attrs)).toEqual([{ checked: true }, { checked: false }]);
  });

  it("títulos (1 a 3), citação, código e estilos do texto", () => {
    const r = blocosParaDocumento([
      b("heading", { level: 5 }, [t("Título")]),
      b("quote", {}, [t("frase")]),
      b("codeBlock", {}, [t("let x = 1")]),
      b("paragraph", {}, [t("forte", { bold: true, italic: true }), { type: "link", href: "https://exemplo.com", content: [t("site")] }, { type: "link", href: "javascript:x", content: [t("ruim")] }]),
    ]);
    expect(r[0]).toMatchObject({ type: "heading", attrs: { level: 3 } });
    expect(r[1]!.type).toBe("blockquote");
    expect(r[2]!.content![0]!.text).toBe("let x = 1");
    const linha = r[3]!.content!;
    expect(linha[0]!.marks).toEqual([{ type: "bold" }, { type: "italic" }]);
    expect(linha[1]!.marks).toContainEqual({ type: "link", attrs: { href: "https://exemplo.com" } });
    expect(linha[2]!.marks).toBeUndefined();
  });

  it("toggle leva os filhos para dentro; tabela mantém o cabeçalho", () => {
    const r = blocosParaDocumento([
      b("toggleListItem", {}, [t("Resumo")], [b("paragraph", {}, [t("escondido")])]),
      b("table", {}, { type: "tableContent", headerRows: 1, rows: [{ cells: [[t("Canal")], { content: [t("Meta")] }] }, { cells: [[t("IG")], [t("10")]] }] }),
    ]);
    expect(r[0]).toMatchObject({ type: "details", content: [{ type: "detailsSummary" }, { type: "detailsContent", content: [{ type: "paragraph" }] }] });
    expect(r).toHaveLength(2);
    expect(r[1]!.content![0]!.content!.map((c) => c.type)).toEqual(["tableHeader", "tableHeader"]);
    expect(r[1]!.content![1]!.content!.map((c) => c.type)).toEqual(["tableCell", "tableCell"]);
  });

  it("subpágina vira cartão; blocos visuais viram texto, sem perder nada", () => {
    const r = blocosParaDocumento([
      b("subpagina", { pageId: "p1" }, undefined),
      b("destaque", { tom: "info" }, [t("Atenção")]),
      b("matriz", { dados: JSON.stringify([{ titulo: "Forças", texto: "equipe" }, { titulo: "Fraquezas", texto: "" }]) }, undefined),
      b("fluxo", { dados: "{não é json" }, undefined),
    ]);
    expect(r.map((n) => n.type)).toEqual(["subpagina", "blockquote", "heading", "paragraph", "heading"]);
    expect(r[0]!.attrs).toEqual({ pageId: "p1" });
  });

  it("filho de parágrafo vira linha logo abaixo", () => {
    const r = blocosParaDocumento([b("paragraph", {}, [t("pai")], [b("paragraph", {}, [t("filho")])])]);
    expect(r.map((n) => n.content![0]!.text)).toEqual(["pai", "filho"]);
  });
});
