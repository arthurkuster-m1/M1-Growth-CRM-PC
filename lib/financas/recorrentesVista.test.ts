import { describe, expect, it } from "vitest";
import { agrupar, filtrar, ordenar, totalizar } from "./recorrentesVista";
import type { Recorrente } from "./recorrentes";

const r = (id: string, valor: number, o: Partial<Recorrente> = {}): Recorrente => ({
  id,
  descricao: id,
  valor_cents: valor,
  tipo: "saida",
  category_id: "c1",
  account_id: "a1",
  dia_do_mes: 10,
  ativo: true,
  inicio_mes: "2026-01",
  gerado_ate: null,
  ...o,
});
const L = [
  r("Luz", 25000, { dia_do_mes: 20 }),
  r("Água", 15000, { dia_do_mes: 25, category_id: "c2" }),
  r("Salário", 500000, { tipo: "entrada", dia_do_mes: 5 }),
  r("Pausada", 999, { ativo: false }),
];
const rot = {
  conta: (i: string | null) => `conta ${i}`,
  categoria: (i: string | null) => `cat ${i}`,
};

describe("recorrentesVista", () => {
  it("totaliza entradas, saídas e saldo", () =>
    expect(totalizar(L.slice(0, 3))).toEqual({
      entradas: 500000,
      saidas: 40000,
      saldo: 460000,
      n: 3,
    }));
  it("filtra por tipo, categoria e esconde pausados", () => {
    const base = { tipo: "todos" as const, conta: "", categoria: "", pausados: false };
    expect(filtrar(L, base).map((x) => x.id)).toEqual(["Luz", "Água", "Salário"]);
    expect(filtrar(L, { ...base, pausados: true })).toHaveLength(4);
    expect(filtrar(L, { ...base, tipo: "entrada" }).map((x) => x.id)).toEqual(["Salário"]);
    expect(filtrar(L, { ...base, categoria: "c2" }).map((x) => x.id)).toEqual(["Água"]);
  });
  it("ordena", () => {
    expect(ordenar(L, "nome").map((x) => x.id)[0]).toBe("Água");
    expect(ordenar(L, "valor", true)[0]?.id).toBe("Salário");
    expect(ordenar(L, "valor")[0]?.id).toBe("Pausada");
    expect(ordenar(L, "dia")[0]?.id).toBe("Salário");
  });
  it("filtra por dia e por texto do nome (sem acento)", () => {
    const base = { tipo: "todos" as const, conta: "", categoria: "", pausados: true };
    expect(filtrar(L, { ...base, dia: "20" }).map((x) => x.id)).toEqual(["Luz"]);
    expect(filtrar(L, { ...base, busca: "agua" }).map((x) => x.id)).toEqual(["Água"]);
  });
  it("ordena por categoria pelo nome", () =>
    expect(ordenar(L, "categoria", true, rot).map((x) => x.id)[0]).toBe("Água"));
  it("agrupa", () => {
    expect(agrupar(L, "nenhum", rot)).toHaveLength(1);
    expect(agrupar(L, "categoria", rot).map((g) => g.rotulo)).toEqual(["cat c1", "cat c2"]);
    expect(agrupar(L, "tipo", rot).map((g) => g.rotulo)).toEqual(["Saídas", "Entradas"]);
    expect(agrupar(L, "dia", rot)[0]?.rotulo).toBe("Dia 5");
  });
});
