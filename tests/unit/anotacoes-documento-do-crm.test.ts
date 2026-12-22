/**
 * O que o CRM acrescenta ao documento do editor da Família: os blocos só do CRM (`blocoCrm`) e a
 * leitura das páginas gravadas no formato da Estratégia (antes da troca do motor).
 */
import { describe, expect, it } from "vitest";

import { TIPOS_DO_CRM, blocoDoCrmEmBranco } from "@/lib/anotacoes/blocosDoCrm";
import { textoDoDocumento } from "@/lib/anotacoes/busca";
import { documentoSchema, lerDocumento } from "@/lib/anotacoes/documento";

describe("anotações — blocos só do CRM", () => {
  it("os seis blocos passam inteiros pela leitura e pela gravação", () => {
    const doc = TIPOS_DO_CRM.map((t) => ({
      type: "blocoCrm",
      attrs: { dados: blocoDoCrmEmBranco(t, `b-${t}`) },
    }));
    expect(lerDocumento(doc)).toEqual(doc);
    expect(documentoSchema.parse(doc)).toEqual(doc);
  });

  it("dado que não é de um bloco do CRM sai, sem quebrar a página", () => {
    const lido = lerDocumento([
      { type: "blocoCrm", attrs: { dados: { id: "x", tipo: "ficha" } } },
      { type: "blocoCrm", attrs: { dados: { id: "y", tipo: "separador" } } },
      { type: "blocoCrm" },
      { type: "paragraph", content: [{ type: "text", text: "fica" }] },
    ]);
    expect(lido).toHaveLength(1);
    expect(lido[0]!.type).toBe("paragraph");
  });

  it("a busca acha o texto deles", () => {
    const ficha = { ...blocoDoCrmEmBranco("ficha", "f"), intro: "Padaria do Zé" };
    expect(textoDoDocumento([{ type: "blocoCrm", attrs: { dados: ficha } }])).toContain(
      "Padaria do Zé",
    );
  });
});

describe("anotações — páginas no formato da Estratégia", () => {
  it("texto, título, listas, destaque, tabela e separador viram os nós do editor", () => {
    const lido = lerDocumento([
      { id: "1", tipo: "titulo", nivel: 2, texto: "Pauta" },
      { id: "2", tipo: "texto", texto: "oi **forte**\n\nsegundo" },
      { id: "3", tipo: "lista", estilo: "check", itens: ["a", "b"] },
      { id: "4", tipo: "destaque", tom: "atencao", texto: "Cuidado" },
      { id: "5", tipo: "tabela", colunas: ["A", "B"], linhas: [["1", "2"]] },
      { id: "6", tipo: "separador" },
    ]);
    expect(lido.map((n) => n.type)).toEqual([
      "heading",
      "paragraph",
      "paragraph",
      "taskList",
      "callout",
      "table",
      "horizontalRule",
    ]);
    expect(lido[1]!.content).toEqual([
      { type: "text", text: "oi " },
      { type: "text", text: "forte", marks: [{ type: "bold" }] },
    ]);
  });

  it("blocos do CRM ficam blocos do CRM; o canvas deixa o texto numa lista", () => {
    const lido = lerDocumento([
      blocoDoCrmEmBranco("oferta", "o"),
      {
        id: "c",
        tipo: "canvas",
        nos: [{ id: "n", x: 0, y: 0, forma: "retangulo", cor: "neutra", texto: "Aprovação" }],
        ligacoes: [],
        altura: 360,
      },
    ]);
    expect(lido.map((n) => n.type)).toEqual(["blocoCrm", "bulletList"]);
    expect(textoDoDocumento(lido)).toContain("Aprovação");
  });

  it("blocos lado a lado viram colunas, e o que é inválido some", () => {
    const lido = lerDocumento([
      { id: "a", tipo: "texto", texto: "esq", linha: "L" },
      { id: "b", tipo: "texto", texto: "dir", linha: "L" },
      { id: "x", tipo: "titulo", nivel: 9, texto: "inválido" },
    ]);
    expect(lido).toHaveLength(1);
    expect(lido[0]!.type).toBe("colunas");
    expect(lido[0]!.content).toHaveLength(2);
  });
});
