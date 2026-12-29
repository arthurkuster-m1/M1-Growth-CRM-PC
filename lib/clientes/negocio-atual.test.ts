import { describe, expect, it } from "vitest";

import {
  idsPedidosPeloFiltro,
  negocioAtual,
  negociosEmOrdem,
  type NegocioParaEscolher,
} from "./negocio-atual";

const n = (
  lead_id: string,
  status: "open" | "won" | "lost",
  criado_em: string,
  proxima_acao_em: string | null = null,
): NegocioParaEscolher => ({ lead_id, status, criado_em, proxima_acao_em });

describe("o negócio atual do cliente", () => {
  it("sem negócio nenhum, a linha existe sem negócio", () => {
    expect(negocioAtual([])).toBeNull();
  });

  it("o aberto vem antes do ganho e do perdido, mesmo mais antigo", () => {
    const lista = [n("ganho", "won", "2026-05-01"), n("aberto", "open", "2026-01-01")];
    expect(negocioAtual(lista)?.lead_id).toBe("aberto");
  });

  it("entre os abertos, manda a próxima ação mais próxima; sem data vai para o fim", () => {
    const lista = [
      n("sem-data", "open", "2026-06-01"),
      n("dia-20", "open", "2026-01-01", "2026-07-20"),
      n("dia-10", "open", "2026-02-01", "2026-07-10"),
    ];
    expect(negociosEmOrdem(lista).map((x) => x.lead_id)).toEqual(["dia-10", "dia-20", "sem-data"]);
  });

  it("sem nenhum aberto, vale o último", () => {
    const lista = [n("velho", "won", "2025-01-01"), n("novo", "lost", "2026-01-01")];
    expect(negocioAtual(lista)?.lead_id).toBe("novo");
  });

  it("o filtro de campanha escolhe o negócio dela", () => {
    const lista = [
      n("outra", "open", "2026-02-01", "2026-07-10"),
      n("da-campanha", "open", "2026-01-01"),
    ];
    expect(negocioAtual(lista, (x) => x.lead_id === "da-campanha")?.lead_id).toBe("da-campanha");
  });

  it("lê do filtro só os valores pedidos (e ignora o 'não contém')", () => {
    const filtros = [
      { campo: "campanha", operador: "contem", valor: ["a", "b"] },
      { campo: "campanha", operador: "nao_contem", valor: ["c"] },
      { campo: "tags", operador: "contem", valor: "d" },
    ];
    expect([...idsPedidosPeloFiltro(filtros, "campanha")]).toEqual(["a", "b"]);
  });
});
