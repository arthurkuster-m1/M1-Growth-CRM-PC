import { describe, expect, it } from "vitest";

import { textoDoDocumento } from "@/lib/anotacoes/busca";

import { blocosDoModelo, lerModeloDoTipo, padraoDoModelo } from "./modelos-de-atendimento";

const tipos = (doc: { type: string }[]) => doc.map((n) => n.type);

describe("documento com que a página do compromisso abre", () => {
  it("reunião de vendas: cada passo do roteiro vira título + dica + espaço para escrever", () => {
    const doc = blocosDoModelo(padraoDoModelo("vendas"));
    const titulos = doc.filter((n) => n.type === "heading").map((n) => n.content?.[0]?.text);
    expect(titulos).toContain("Abertura");
    expect(titulos).toContain("Fechamento");
    expect(tipos(doc).slice(0, 3)).toEqual(["heading", "paragraph", "paragraph"]);
    expect(doc[1]!.content).toBeTruthy();
    expect(doc[2]!.content).toBeUndefined();
  });

  it("atendimento simples: só o espaço de anotações", () => {
    expect(tipos(blocosDoModelo(padraoDoModelo("padrao")))).toEqual(["heading", "paragraph"]);
  });

  it("o modelo gravado vale no lugar do gerado, também no formato antigo", () => {
    for (const bloco of [
      { id: "x", tipo: "texto", texto: "meu modelo" },
      { type: "paragraph", content: [{ type: "text", text: "meu modelo" }] },
    ]) {
      const cfg = lerModeloDoTipo(
        { modelo: "vendas", blocos_do_modelo: [bloco] },
        { nome: "Reunião" },
      );
      expect(textoDoDocumento(blocosDoModelo(cfg))).toBe("meu modelo");
    }
  });

  it("modelo gravado que não se entende é ignorado (cai no gerado)", () => {
    const cfg = lerModeloDoTipo(
      { modelo: "padrao", blocos_do_modelo: [{ tipo: "nada" }] },
      { nome: "x" },
    );
    expect(cfg.blocos_do_modelo).toBeUndefined();
  });
});
