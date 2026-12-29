import { describe, expect, it } from "vitest";

import { acaoSchema, caminhoDaPasta, itensDaPasta, type Arrumacao } from "./tipos";

const item = (item_id: string, pasta_id: string | null, posicao: number | null) => ({
  item_id,
  pasta_id,
  posicao,
  categoria_id: null,
  campanha_id: null,
});
const a: Arrumacao = {
  pastas: [
    { id: "p1", nome: "Vendas", pai_id: null, posicao: 1 },
    { id: "p2", nome: "Cobrança", pai_id: "p1", posicao: 2 },
  ],
  categorias: [],
  itens: [item("b", null, 1), item("a", null, 2), item("c", "p1", 1), item("d", "sumiu", 3)],
};
const todos = ["a", "b", "c", "d", "novo"].map((id) => ({ id }));

describe("arrumação", () => {
  it("separa por pasta e respeita a ordem, com os novos na frente", () => {
    expect(itensDaPasta(todos, a, null).map((i) => i.id)).toEqual(["novo", "b", "a", "d"]);
    expect(itensDaPasta(todos, a, "p1").map((i) => i.id)).toEqual(["c"]);
  });
  it("sem arrumação tudo aparece", () => {
    expect(itensDaPasta(todos, undefined, null)).toHaveLength(5);
  });
  it("monta o caminho da pasta", () => {
    expect(caminhoDaPasta(a.pastas, "p2").map((p) => p.nome)).toEqual(["Vendas", "Cobrança"]);
  });
  it("recusa ação desconhecida", () => {
    expect(acaoSchema.safeParse({ acao: "apagar_tudo" }).success).toBe(false);
  });
});
