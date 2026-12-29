import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ patch: vi.fn(async () => ({ data: {} })) }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { pagarLancamento, parcelaDoLancamento, semParcelaRepetida } from "./parcela-da-venda";
import type { Lancamento } from "./tipos";

const l = (p: Partial<Lancamento>) =>
  ({ id: "l1", data: "2020-01-10", origem: "manual", ref_externa: null, ...p }) as Lancamento;

describe("o lançamento que veio de uma venda", () => {
  beforeEach(() => api.patch.mockClear());

  it("aponta para a parcela, com ou sem o produto no fim", () => {
    expect(parcelaDoLancamento(l({ origem: "venda", ref_externa: "venda:p1" }))).toBe("p1");
    expect(parcelaDoLancamento(l({ origem: "venda", ref_externa: "venda:p1:x" }))).toBe("p1");
    expect(parcelaDoLancamento(l({ ref_externa: "outra:p1" }))).toBeNull();
  });

  it("parcela de vários produtos dá baixa uma vez só", () => {
    const lista = [
      l({ id: "a", origem: "venda", ref_externa: "venda:p1:x" }),
      l({ id: "b", origem: "venda", ref_externa: "venda:p1:y" }),
      l({ id: "c" }),
      l({ id: "d" }),
    ];
    expect(semParcelaRepetida(lista).map((x) => x.id)).toEqual(["a", "c", "d"]);
  });

  it("receber a venda grava na parcela; o futuro entra hoje", async () => {
    await pagarLancamento(l({ origem: "venda", ref_externa: "venda:p1" }));
    expect(api.patch).toHaveBeenCalledWith("/api/v1/vendas/parcelas/p1", {
      acao: "receber",
      paid_on: "2020-01-10",
    });
    await pagarLancamento(l({ origem: "venda", ref_externa: "venda:p1", data: "2999-01-01" }));
    const [, corpo] = api.patch.mock.calls[1] as unknown as [string, { paid_on: string }];
    expect(corpo.paid_on < "2999").toBe(true);
  });

  it("os outros lançamentos seguem como antes", async () => {
    await pagarLancamento(l({}));
    expect(api.patch).toHaveBeenCalledWith("/api/v1/financas/lancamentos/l1", { status: "pago" });
  });
});
