import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { casarParcelas } from "./vendas-servidor";

const p = (number: number, status = "prevista") => ({ number, status });
const b = (id: string, number: number, status = "prevista") => ({ id, number, status });

describe("casarParcelas", () => {
  it("com uma cancelada no meio, a 2ª da tela é a 3ª do banco, e nenhuma se perde", () => {
    const r = casarParcelas([b("a", 1), b("b", 2, "cancelada"), b("c", 3)], [p(1), p(2)]);
    expect(r.pares.map((x) => x.alvo)).toEqual(["a", "c"]);
    expect([r.novas, r.sobrando]).toEqual([[], []]);
  });
  it("a nova continua a numeração do banco e a que saiu da tela sobra", () => {
    const banco = [b("a", 1), b("b", 2, "cancelada")];
    expect(casarParcelas(banco, [p(1), p(2)]).novas.map((x) => x.number)).toEqual([3]);
    expect(casarParcelas(banco, []).sobrando).toEqual(["a"]);
  });
});
