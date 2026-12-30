import { describe, expect, it } from "vitest";

import { LICOES } from "./metodos";
import {
  CLIENTES,
  clientePorId,
  instrucoesDaAvaliacao,
  instrucoesDoCliente,
  lerAvaliacao,
  lerFalaDoCliente,
  pedidoDaSimulacaoSchema,
  type Fala,
} from "./simulacao";

const cenario = { cliente: "so-o-preco", oferta: null, produto: "Plano mensal", objecoes: [] };
const conversa = (minhas: number, terminaNo: Fala["de"] = "vendedor"): Fala[] => {
  const falas: Fala[] = [{ de: "cliente", texto: "Oi" }];
  for (let i = 0; i < minhas; i++)
    falas.push({ de: "vendedor", texto: `Pergunta ${i}` }, { de: "cliente", texto: "Sei" });
  return terminaNo === "vendedor" ? falas.slice(0, -1) : falas;
};
const vale = (x: object) => pedidoDaSimulacaoSchema.safeParse({ cenario, ...x }).success;

describe("o pedido", () => {
  it("só passa conversa inteira, na ordem e dentro do limite", () => {
    expect(vale({ acao: "responder", conversa: conversa(1) })).toBe(true);
    expect(vale({ acao: "responder", conversa: conversa(12) })).toBe(true);
    expect(vale({ acao: "responder", conversa: conversa(13) })).toBe(false);
    expect(vale({ acao: "responder", conversa: conversa(1, "cliente") })).toBe(false);
    expect(vale({ acao: "responder", conversa: conversa(2).slice(1) })).toBe(false);
    const longa = conversa(1);
    longa[1] = { de: "vendedor", texto: "a".repeat(701) };
    expect(vale({ acao: "responder", conversa: longa })).toBe(false);
  });
  it("avaliar pede três falas do vendedor, e o que se vende é obrigatório", () => {
    expect(vale({ acao: "avaliar", conversa: conversa(2, "cliente") })).toBe(false);
    expect(vale({ acao: "avaliar", conversa: conversa(3, "cliente") })).toBe(true);
    expect(
      vale({ acao: "responder", conversa: conversa(1), cenario: { ...cenario, produto: "" } }),
    ).toBe(false);
  });
});

describe("a fala do cliente", () => {
  it("a marca de fim sai do texto e só vale depois da terceira fala", () => {
    expect(lerFalaDoCliente("Fechado, amanhã às 10h! [FIM: fechou]", 4)).toEqual({
      texto: "Fechado, amanhã às 10h!",
      fim: "fechou",
    });
    expect(lerFalaDoCliente("Deixa. [fim: DESISTIU]", 1)).toEqual({ texto: "Deixa.", fim: null });
  });
  it("tira o rótulo e as aspas, e não devolve balão vazio no fim", () => {
    expect(lerFalaDoCliente('Cliente: "Quanto custa?"', 1).texto).toBe("Quanto custa?");
    expect(lerFalaDoCliente("[FIM: fechou]", 3).texto).toBe("Combinado!");
    expect(lerFalaDoCliente("  ", 3)).toEqual({ texto: "", fim: null });
  });
});

describe("as instruções", () => {
  const objecao = {
    objecao: "Está caro",
    significado: "Não viu o valor",
    resposta: "Caro comparado com o quê?",
    pergunta: "",
  };
  it("o cliente sabe o nome do produto e a dúvida, mas não a resposta aprovada nem os detalhes", () => {
    const t = instrucoesDoCliente(
      clientePorId("so-o-preco"),
      { nome: "Plano <b>X</b>", detalhes: "Preço: R$ 500" },
      [objecao],
    );
    expect(t).toContain("Está caro");
    expect(t).toContain("Plano  b X /b ");
    expect(t).not.toContain("Caro comparado");
    expect(t).not.toContain("R$ 500");
  });
  it("quem avalia vê a resposta aprovada, os detalhes e todas as lições", () => {
    const t = instrucoesDaAvaliacao(
      clientePorId("desconfiado"),
      { nome: "Plano", detalhes: "Preço: R$ 500" },
      [objecao],
    );
    expect(t).toContain("Caro comparado");
    expect(t).toContain("R$ 500");
    for (const l of LICOES) expect(t).toContain(l.id);
  });
  it("cada cliente tem id próprio", () => {
    expect(new Set(CLIENTES.map((c) => c.id)).size).toBe(CLIENTES.length);
  });
});

describe("a avaliação", () => {
  const falas: Fala[] = [
    { de: "cliente", texto: "Quanto custa?" },
    { de: "vendedor", texto: "Me conta o que você procura, assim te digo certo." },
  ];
  const base = {
    nota: "quase",
    resumo: "Você perguntou antes de falar o preço.",
    bom: [{ fala: "me conta o que você procura", porque: "Abriu a conversa." }],
    melhorar: [{ fala: "Isso eu nunca disse", porque: "Faltou.", melhor: "Que tal quinta?" }],
    licao: LICOES[0]!.id,
  };
  it("lê o JSON mesmo com texto em volta, e apaga o trecho que o vendedor não disse", () => {
    const a = lerAvaliacao("Aqui está:\n```json\n" + JSON.stringify(base) + "\n```", falas)!;
    expect(a.nota).toBe("quase");
    expect(a.bom[0]!.fala).toBe("me conta o que você procura");
    expect(a.melhorar[0]).toEqual({ fala: "", porque: "Faltou.", melhor: "Que tal quinta?" });
    expect(a.licao).toBe(LICOES[0]!.id);
  });
  it("lição inventada some; nota inventada ou texto solto não vira avaliação", () => {
    expect(lerAvaliacao(JSON.stringify({ ...base, licao: "xx" }), falas)!.licao).toBeNull();
    expect(lerAvaliacao(JSON.stringify({ ...base, nota: "dez" }), falas)).toBeNull();
    expect(lerAvaliacao("Você foi ótimo!", falas)).toBeNull();
  });
});
