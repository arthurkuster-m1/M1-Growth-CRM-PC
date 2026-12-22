import { describe, expect, it } from "vitest";

import { documentoEmTexto } from "@/lib/anotacoes/documento-em-texto";
import { arquivoDaPeca, nomeDoArquivo } from "@/lib/conteudo/arquivo-para-ia";
import { copiaParaOCliente, pecaDaLinha, pecaParaOCliente } from "@/lib/conteudo/pecas";
import { lerTextoDaPagina } from "@/lib/marketing/texto-estruturado";

const PECA = pecaDaLinha({
  id: "p",
  numero: 14,
  titulo: "Cinco erros: que fazem você perder dinheiro todos os meses",
  status: "aprovado",
  formato: "video_curto",
  canais: ["instagram"],
  linha_editorial: "Provas",
  data_prevista: "2027-01-05",
  producao: "video_3d",
  instrucoes: "30 segundos",
  legenda: "Salve este post #dica",
  blocos: [
    { id: "a", tipo: "texto", texto: "Você perde dinheiro." },
    { id: "b", tipo: "destaque", tom: "anotacao", texto: "Moeda caindo\nem câmera lenta" },
    { id: "c", tipo: "texto", texto: "E nem percebe." },
  ],
  criativos: [{ id: "v", tipo: "video", url: "https://drive.google.com/x" }],
});

describe("o arquivo da peça", () => {
  const md = arquivoDaPeca(PECA, { gancho: "O gancho", instrucoesPadrao: "Sem emojis" });
  const secao = (nome: string) => md.split(`## ${nome}`)[1]!.split("\n## ")[0]!;

  it("separa o roteiro da legenda, e marca a anotação no trecho dela", () => {
    expect(secao("Roteiro").trim()).toBe(
      "Você perde dinheiro.\n\n> [ANOTAÇÃO] Moeda caindo\n> em câmera lenta\n\nE nem percebe.",
    );
    expect(secao("Legenda")).toContain("Salve este post #dica");
    expect(secao("Roteiro")).not.toContain("#dica");
  });
  it("leva o pedido certo, as instruções, o gancho e o vídeo de referência", () => {
    expect(md).toMatch(/^# VC-0014 · Cinco erros/);
    expect(secao("O que fazer")).toContain("3D");
    for (const t of ["30 segundos", "Sem emojis", "O gancho", "05/01/2027", "drive.google.com/x"]) {
      expect(md).toContain(t);
    }
  });
  it("o nome do arquivo começa pelo ID", () => {
    expect(nomeDoArquivo(PECA)).toBe("VC-0014-cinco-erros-que-fazem-voce-perder-dinhei.md");
  });
});

describe("anotações e instruções são só da agência", () => {
  it("não vão na cópia enviada nem na peça que o cliente abre", () => {
    for (const vista of [copiaParaOCliente(PECA), pecaParaOCliente(PECA)]) {
      const texto = JSON.stringify(vista);
      expect(texto).not.toContain("Moeda caindo");
      expect(texto).not.toContain("30 segundos");
      expect(texto).toContain("Salve este post");
    }
  });
  it("some também a que está dentro de uma coluna, sem quebrar a coluna", () => {
    const anotacao = {
      type: "callout",
      attrs: { icone: "🔥", interna: true },
      content: [{ type: "paragraph", content: [{ type: "text", text: "SEGREDO" }] }],
    };
    const fala = { type: "paragraph", content: [{ type: "text", text: "Oi" }] };
    const peca = pecaDaLinha({
      id: "p",
      titulo: "t",
      status: "em_revisao",
      blocos: [
        {
          type: "colunas",
          content: [
            { type: "coluna", content: [anotacao] },
            { type: "coluna", content: [fala, anotacao] },
          ],
        },
      ],
    });
    expect(JSON.stringify(peca.blocos)).toContain("SEGREDO");
    expect(pecaParaOCliente(peca).blocos).toEqual([
      {
        type: "colunas",
        content: [
          { type: "coluna", content: [{ type: "paragraph" }] },
          { type: "coluna", content: [fala] },
        ],
      },
    ]);
  });
  it("a anotação sobrevive a copiar e importar o texto", () => {
    const { texto } = documentoEmTexto(PECA.blocos);
    expect(lerTextoDaPagina(texto, () => "x").blocos[1]).toMatchObject({ tom: "anotacao" });
    expect(lerTextoDaPagina("> anotação: oi", () => "x").blocos[0]).toMatchObject({
      tom: "anotacao",
      texto: "oi",
    });
  });
});
