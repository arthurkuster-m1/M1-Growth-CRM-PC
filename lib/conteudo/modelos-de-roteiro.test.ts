import { describe, expect, it } from "vitest";

import { emBranco, lerDocumento, semAnotacoes } from "@/lib/anotacoes/documento";

import {
  edicaoDoModeloSchema,
  etapasDoModelo,
  modeloDaLinha,
  modeloEmBranco,
  MODELOS_PRONTOS,
  novoModeloSchema,
  soAsEtapas,
} from "./modelos-de-roteiro";

const fala = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

describe("modelos de roteiro", () => {
  it("são cinco prontos, com nomes e ids diferentes, e o editor os lê sem perder nada", () => {
    expect(MODELOS_PRONTOS).toHaveLength(5);
    expect(new Set(MODELOS_PRONTOS.map((m) => m.id)).size).toBe(5);
    for (const m of MODELOS_PRONTOS) {
      expect(lerDocumento(m.blocos)).toEqual(m.blocos);
      expect(etapasDoModelo(m.blocos).length).toBeGreaterThanOrEqual(4);
    }
  });
  it("sem nada escrito, o cliente receberia uma peça vazia; o que se escreve chega limpo", () => {
    for (const { blocos } of MODELOS_PRONTOS) expect(emBranco(semAnotacoes(blocos))).toBe(true);
    const aida = MODELOS_PRONTOS.find((m) => m.nome === "AIDA")!.blocos;
    const escrito = aida.map((n, i) => (n.type === "paragraph" ? fala(`fala ${i}`) : n));
    expect(semAnotacoes(escrito)).toEqual([1, 3, 5, 7].map((i) => fala(`fala ${i}`)));
  });
  it("mostra só o nome de cada etapa, sem o tempo", () => {
    const aida = MODELOS_PRONTOS.find((m) => m.nome === "AIDA")!;
    expect(etapasDoModelo(aida.blocos)).toEqual(["Atenção", "Interesse", "Desejo", "Ação"]);
    expect(etapasDoModelo(modeloEmBranco())).toEqual(["Começo", "Meio", "Fim"]);
  });
  it("guardar só as etapas tira as falas e deixa uma linha para cada uma", () => {
    const [anotacao] = modeloEmBranco();
    const titulo = { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "A" }] };
    expect(soAsEtapas([anotacao!, fala("um"), fala("dois"), titulo, fala("três")])).toEqual([
      anotacao,
      { type: "paragraph" },
      titulo,
      { type: "paragraph" },
    ]);
  });
  it("de outra empresa, vem sem os arquivos dela; da própria, inteiro", () => {
    const foto = {
      type: "imagem",
      attrs: { path: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa-foto.png", url: "", legenda: "" },
    };
    const linha = { id: "m", nome: "Meu", descricao: "", blocos: [fala("oi"), foto] };
    expect(modeloDaLinha(linha).blocos.map((n) => n.type)).toEqual(["paragraph", "imagem"]);
    const deFora = modeloDaLinha(linha, "Padaria");
    expect(deFora.blocos.map((n) => n.type)).toEqual(["paragraph"]);
    expect(deFora).toMatchObject({ empresa: "Padaria", descricao: null });
  });
  it("exige nome, e recusa campo desconhecido (a empresa nunca vem do pedido)", () => {
    expect(novoModeloSchema.parse({ nome: " Meu ", blocos: [] })).toEqual({
      nome: "Meu",
      descricao: null,
      blocos: [],
    });
    expect(novoModeloSchema.safeParse({ nome: "  ", blocos: [] }).success).toBe(false);
    expect(
      novoModeloSchema.safeParse({ nome: "a", blocos: [], organization_id: "x" }).success,
    ).toBe(false);
    expect(edicaoDoModeloSchema.safeParse({}).success).toBe(false);
    expect(edicaoDoModeloSchema.parse({ nome: "b" })).toEqual({ nome: "b" });
  });
});
