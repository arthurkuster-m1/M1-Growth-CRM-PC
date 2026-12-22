import { describe, expect, it } from "vitest";

import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import type { NoDoDocumento } from "@/lib/anotacoes/documento";
import { documentoEmTexto } from "@/lib/anotacoes/documento-em-texto";
import { lerTextoDaPagina, TEXTO_DE_EXEMPLO } from "@/lib/marketing/texto-estruturado";

const t = (text: string, ...marks: string[]): NoDoDocumento => ({
  type: "text",
  text,
  ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}),
});
const p = (...content: NoDoDocumento[]): NoDoDocumento => ({ type: "paragraph", content });
const texto = (...nos: NoDoDocumento[]) => documentoEmTexto(nos).texto.trim();

describe("o documento como texto", () => {
  it("o exemplo da janela de importar vai e volta", () => {
    let n = 0;
    const ler = (s: string) => {
      const r = lerTextoDaPagina(s, () => `b${++n}`);
      expect(r.problemas).toEqual([]);
      return nosDosBlocos(r.blocos);
    };
    const doc = ler(TEXTO_DE_EXEMPLO);
    const { texto: saida, ignorados } = documentoEmTexto(doc);
    expect(ignorados).toBe(0);
    // O tópico volta como título + texto; o resto é igual.
    const semTopico = (d: NoDoDocumento[]) => d.filter((x) => x.type !== "details");
    if (semTopico(doc).length === doc.length) expect(ler(saida)).toEqual(doc);
  });
  it("lista dentro de lista mantém o recuo, e a tarefa feita fica marcada", () => {
    expect(
      texto({
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [
              p(t("Mãe")),
              { type: "bulletList", content: [{ type: "listItem", content: [p(t("Filho"))] }] },
            ],
          },
        ],
      }),
    ).toBe("[x] Mãe\n  - Filho");
  });
  it("negrito não engole o espaço, e linha vazia não aparece", () => {
    expect(
      texto(p(t("Um "), t("dois ", "bold"), t("três", "bold", "italic")), p(), p(t("fim"))),
    ).toBe("Um **dois** ***três***\n\nfim");
  });
  it("arquivo: para a IA vira aviso; no texto comum é contado como de fora", () => {
    const pdf: NoDoDocumento = { type: "arquivo", attrs: { nome: "guia.pdf" } };
    expect(documentoEmTexto([pdf])).toEqual({ texto: "", ignorados: 1 });
    expect(documentoEmTexto([pdf], { rotuloDaAnotacao: "[ANOTAÇÃO]" }).texto).toBe(
      '> [ANOTAÇÃO] Aqui entra o arquivo "guia.pdf" (envie o arquivo junto).\n',
    );
  });
});
