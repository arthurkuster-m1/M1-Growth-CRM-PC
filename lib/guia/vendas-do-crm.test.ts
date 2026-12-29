import { expect, it } from "vitest";

import { resumirVendas, type OportunidadeGanha } from "./vendas-do-crm";

const AGORA = new Date("2026-12-29T12:00:00Z");
const venda = (x: Partial<OportunidadeGanha>): OportunidadeGanha => ({
  value_cents: 100_000,
  closed_at: "2026-12-20T12:00:00Z",
  is_recurring: false,
  recurrence_active: false,
  parcelas: [],
  ...x,
});
const parcela = (amount_cents: number, status = "recebida", due_on = "2026-12-01") => ({
  amount_cents,
  status,
  due_on,
  paid_on: due_on,
});

it("conta as de 30 dias e tira a média das de 90", () => {
  const r = resumirVendas(
    [
      venda({}),
      venda({ value_cents: 300_000, closed_at: "2026-10-20T12:00:00Z" }),
      venda({ value_cents: 9_000_000, closed_at: "2026-01-01T12:00:00Z" }),
    ],
    AGORA,
  );
  expect(r).toEqual({ vendas: 1, ticketCents: 200_000, mensalidadesCents: null, ficaMeses: null });
});

it("na recorrente vale a mensalidade; o prazo do contrato e quem já saiu dizem quanto o cliente fica", () => {
  const assinatura = (x: Partial<OportunidadeGanha>) =>
    venda({ is_recurring: true, recurrence_active: true, value_cents: 900_000, ...x });
  const r = resumirVendas(
    [
      assinatura({ recurrence_months: 6, parcelas: [parcela(150_000)] }),
      assinatura({
        recurrence_months: 8,
        parcelas: [parcela(100_000), parcela(170_000, "prevista", "2027-01-01")],
      }),
      assinatura({
        recurrence_active: false,
        parcelas: [parcela(150_000), parcela(150_000), parcela(150_000), parcela(1, "cancelada")],
      }),
      // ativa e sem prazo: ainda não se sabe quanto vai ficar
      assinatura({ parcelas: [parcela(150_000)], closed_at: null }),
    ],
    AGORA,
  );
  expect(r.mensalidadesCents).toBe(150_000 + 170_000 + 150_000);
  expect(r.ficaMeses).toBe(6); // (6 + 8 + 3) ÷ 3
});
