import { describe, expect, it } from "vitest";

import { limparRespostaDaIa, pedidoDeCorrecao } from "./resposta-da-ia";
import { lerTextoDaPagina, TEXTO_DE_EXEMPLO } from "./texto-estruturado";

const ler = (t: string) => {
  let n = 0;
  return lerTextoDaPagina(t, () => `i${n++}`);
};

describe("limparRespostaDaIa", () => {
  it("texto que já está no formato não muda", () => {
    expect(limparRespostaDaIa(TEXTO_DE_EXEMPLO)).toBe(TEXTO_DE_EXEMPLO);
  });

  it("tira o bloco de código e a conversa em volta, mantendo o número das linhas", () => {
    const colado =
      "Aqui está a sua página:\n\n```text\n# Persona\nAna, 34 anos.\n```\nQuer ajustar?";
    const limpo = limparRespostaDaIa(colado);
    expect(limpo.split("\n")[3]).toBe("# Persona");
    const lido = ler(limpo);
    expect(lido.problemas).toEqual([]);
    expect(lido.blocos.map((b) => b.tipo)).toEqual(["titulo", "texto"]);
  });

  it("com página dentro e fora da cerca, nada da página se perde", () => {
    const lido = ler(limparRespostaDaIa("# Um\n\n```\n# Dois\n```\n\n# Três"));
    expect(lido.blocos).toHaveLength(3);
  });

  it("aceita a tabela no jeito do Markdown dentro de ::: tabela", () => {
    const lido = ler(
      limparRespostaDaIa("::: tabela\n| Item | Valor |\n| --- | :---: |\n| Mídia | R$ 100 |\n:::"),
    );
    expect(lido.blocos[0]).toMatchObject({
      colunas: ["Item", "Valor"],
      linhas: [["Mídia", "R$ 100"]],
    });
  });

  it("tabela do nosso formato com a primeira e a última célula vazias fica como está", () => {
    const nosso = "::: tabela\nA | B | C\n | meio | \n:::";
    expect(limparRespostaDaIa(nosso)).toBe(nosso);
  });

  it("título de quarto nível vira o terceiro; bolinha vira item de lista", () => {
    expect(limparRespostaDaIa("#### Sub\n• um")).toBe("### Sub\n- um");
  });
});

it("pedidoDeCorrecao aponta a linha, o trecho e o erro", () => {
  const texto = `# Ok\n- ${"a".repeat(250)}`;
  const pedido = pedidoDeCorrecao(texto, ler(texto).problemas);
  expect(pedido).toContain("Linha 2 («- aaa");
  expect(pedido).toContain("200");
  expect(pedido).toContain("texto INTEIRO");
});
