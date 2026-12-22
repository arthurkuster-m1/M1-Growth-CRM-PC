import { describe, expect, it } from "vitest";

import { lerIdeias, pedidoDeIdeias } from "@/lib/conteudo/importar-ideias";
import { importacaoDeIdeiasSchema } from "@/lib/conteudo/pecas";

const TABELA = `Aqui estão as ideias:

| # | Título | Linha editorial | Formato | Redes | Origem | Prioridade | Descrição |
|---|---|---|---|---|---|---|---|
| 1 | **Cinco erros** no anúncio | provas | Reels | Instagram, TikTok | Agência | Alta | Mostrar a tela |
| 2 | Por dentro da agência | Bastidores | Podcast | - | Não sei | Média | |

Quer mais?`;

describe("lerIdeias", () => {
  it("lê a tabela da IA: opções, apelidos e a linha que já existe com outra grafia", () => {
    const r = lerIdeias(TABELA, ["Provas"]);
    expect(r.linhasNovas).toEqual(["Bastidores"]);
    expect(r.ideias[0]).toMatchObject({
      titulo: "Cinco erros no anúncio",
      linha_editorial: "Provas",
      formato: "video_curto",
      canais: ["instagram", "tiktok"],
      origem: "agencia",
      prioridade: "alta",
      blocos: [{ tipo: "destaque", tom: "anotacao", texto: "Mostrar a tela" }],
    });
  });

  it("o que não reconhece vai para a anotação, em vez de sumir", () => {
    const segunda = lerIdeias(TABELA).ideias[1]!;
    expect(segunda).toMatchObject({ formato: null, canais: [], origem: null, prioridade: "media" });
    expect(segunda.blocos).toMatchObject([{ texto: "Formato: Podcast\nOrigem: Não sei" }]);
  });

  it("lê planilha colada (tabulação) e CSV com aspas e quebra de linha", () => {
    expect(lerIdeias("Ideia\tData\nUma\t05/01/2027\nDuas\t31/02/2027").ideias).toMatchObject([
      { titulo: "Uma", data_prevista: "2027-01-05" },
      { titulo: "Duas", data_prevista: null },
    ]);
    const csv = 'titulo;roteiro;legenda\n"Oi; tudo";"Linha 1\nLinha 2";#tag';
    expect(lerIdeias(csv).ideias).toMatchObject([
      {
        titulo: "Oi; tudo",
        legenda: "#tag",
        blocos: [{ tipo: "texto", texto: "Linha 1\nLinha 2" }],
      },
    ]);
  });

  it("lê uma lista simples, com vírgulas, e tira repetidas e as que já existem", () => {
    const r = lerIdeias(
      "# Ideias\n1. Um, dois e três\n- Já existe\n* um, dois e TRÊS\n\n",
      [],
      ["já existe"],
    );
    expect(r.ideias.map((i) => i.titulo)).toEqual(["Um, dois e três"]);
    expect(r.repetidas).toBe(2);
  });

  it("para no máximo por vez e conta o que ficou; tudo que sai passa na rota", () => {
    const r = lerIdeias(Array.from({ length: 305 }, (_, i) => `Ideia número ${i}`).join("\n"));
    expect([r.ideias.length, r.sobraram]).toEqual([300, 5]);
    expect(importacaoDeIdeiasSchema.safeParse({ ideias: r.ideias }).success).toBe(true);
    expect(lerIdeias("  ").ideias).toEqual([]);
  });

  it("o cabeçalho que o pedido manda a IA usar é lido por aqui", () => {
    const pedido = pedidoDeIdeias({ linhas: [{ nome: "Provas" }], canais: ["instagram"] });
    const cabecalho = pedido.split("\n").find((l) => l.startsWith("| Título"))!;
    const r = lerIdeias(
      `${cabecalho}\n|---|\n| A | Provas | Carrossel | Instagram | Radar | Baixa | B |`,
    );
    expect(r.ideias[0]).toMatchObject({
      formato: "carrossel",
      origem: "radar",
      prioridade: "baixa",
    });
    expect(pedido).not.toContain("LinkedIn");
  });
});

describe("pedido com roteiro e legenda", () => {
  it("a resposta no formato pedido entra com o roteiro e a legenda em várias linhas", () => {
    const pedido = pedidoDeIdeias({
      linhas: [{ nome: "Provas" }],
      canais: ["instagram"],
      comRoteiro: true,
    });
    const cabecalho = pedido.split("\n").find((l) => l.startsWith("| Título"))!;
    const resposta = [
      "```",
      cabecalho,
      "|---|---|---|---|---|---|---|---|---|",
      "| O erro do orçamento | Provas | Vídeo curto | Instagram | Agência | Alta | Câmera fechada | Você perde venda aqui.<br>Olha só. | Salve este vídeo.<br><br>#vendas |",
      "```",
    ].join("\n");
    const [ideia] = lerIdeias(resposta, ["Provas"]).ideias;
    expect(ideia!.legenda).toBe("Salve este vídeo.\n\n#vendas");
    expect(ideia!.blocos).toEqual([
      expect.objectContaining({ tom: "anotacao", texto: "Câmera fechada" }),
      expect.objectContaining({ tipo: "texto", texto: "Você perde venda aqui.\nOlha só." }),
    ]);
  });

  it("sem marcar, o pedido segue só com ideias", () => {
    expect(pedidoDeIdeias({ linhas: [], canais: ["instagram"] })).not.toContain("| Roteiro |");
  });
});
