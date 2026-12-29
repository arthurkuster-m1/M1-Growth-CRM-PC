import { describe, expect, it } from "vitest";

import {
  corpoDaVenda,
  ehVendaDeVerdade,
  pagamentosDaVenda,
  parcelasAoEditar,
  problemasDaVenda,
  vendasDoMes,
  type VendaDoFormulario,
} from "@/lib/crm/venda-simples";
import {
  edicaoDeVendaSchema,
  novaVendaSchema,
  type ParcelaDaVenda,
  type Venda,
} from "@/lib/vendas";

const HOJE = "2026-12-28";
const ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const form = (p: Partial<VendaDoFormulario> = {}): VendaDoFormulario => ({
  itens: [{ product_id: ID, nome: "Corte", centavos: 5000 }],
  dia: HOJE,
  modo: "pago",
  forma: "pix",
  vencimento: "",
  parcelas: 3,
  entradaPaga: true,
  responsavel: ID,
  observacao: "",
  ...p,
});
const parcela = (p: Partial<ParcelaDaVenda>): ParcelaDaVenda => ({
  number: 1,
  due_on: HOJE,
  paid_on: null,
  amount_cents: 5000,
  status: "prevista",
  ...p,
});
const venda = (parcelas: ParcelaDaVenda[], p: Partial<Venda> = {}) =>
  ({ id: ID, lead_status: "won", expected_close_date: HOJE, parcelas, ...p }) as Venda;

describe("venda do CRM simples", () => {
  it("já pagou: uma parcela recebida no dia do atendimento", () => {
    expect(pagamentosDaVenda(form({ dia: "2026-12-20" }))).toEqual([
      {
        number: 1,
        due_on: "2026-12-20",
        paid_on: "2026-12-20",
        amount_cents: 5000,
        status: "recebida",
      },
    ]);
  });
  it("todo mês: o valor é o de cada mês e o contrato nasce com todas as parcelas", () => {
    const f = form({ modo: "mensal", vencimento: HOJE, meses: 3 });
    const p = pagamentosDaVenda(f);
    expect(p.map((x) => [x.due_on, x.amount_cents, x.status])).toEqual([
      ["2026-12-28", 5000, "recebida"],
      ["2027-01-28", 5000, "prevista"],
      ["2027-02-28", 5000, "prevista"],
    ]);
    const corpo = corpoDaVenda(f, p);
    expect(corpo).toMatchObject({ is_recurring: true, recurrence_months: 3 });
    expect(novaVendaSchema.safeParse({ ...corpo, contact_id: ID }).success).toBe(true);
  });
  it("todo mês sem prazo: nasce só a próxima parcela (e a paga, se houver)", () => {
    const f = { modo: "mensal" as const, vencimento: HOJE, meses: null };
    expect(pagamentosDaVenda(form({ ...f, entradaPaga: true }))).toHaveLength(2);
    expect(pagamentosDaVenda(form({ ...f, entradaPaga: false }))).toHaveLength(1);
  });
  it("parcelado soma o total e só a entrada nasce paga", () => {
    const p = pagamentosDaVenda(
      form({
        modo: "parcelado",
        vencimento: HOJE,
        itens: [{ product_id: ID, nome: "Pacote", centavos: 10000 }],
      }),
    );
    expect(p.reduce((s, x) => s + x.amount_cents, 0)).toBe(10000);
    expect(p.map((x) => x.status)).toEqual(["recebida", "prevista", "prevista"]);
  });
  it("o corpo passa nos schemas de criar e de editar", () => {
    for (const modo of ["pago", "depois", "parcelado"] as const) {
      const v = form({ modo, vencimento: "2027-01-10" });
      const corpo = corpoDaVenda(v, pagamentosDaVenda(v));
      expect(
        novaVendaSchema.safeParse({ contact_id: ID, aproveitar_aberta: true, ...corpo }).success,
      ).toBe(true);
      expect(edicaoDeVendaSchema.safeParse(corpo).success).toBe(true);
    }
  });
  it("só cobra forma e responsável de quem já pagou", () => {
    const vazio = { forma: "", responsavel: "" };
    expect(problemasDaVenda(form(vazio))).toHaveLength(2);
    expect(problemasDaVenda(form({ ...vazio, modo: "depois", vencimento: HOJE }))).toEqual([]);
    expect(problemasDaVenda(form({ itens: [] }))).toEqual(["Escolha o serviço ou produto."]);
  });
  it("editar o valor de uma parcelada não mexe no que já foi recebido", () => {
    const v = venda([
      parcela({ status: "recebida", paid_on: "2026-12-01" }),
      parcela({ number: 2, due_on: "2027-01-01" }),
    ]);
    const novas = parcelasAoEditar(v, 12000, HOJE);
    expect(novas[0]).toMatchObject({
      amount_cents: 5000,
      status: "recebida",
      paid_on: "2026-12-01",
    });
    expect(novas[1]).toMatchObject({ amount_cents: 7000, status: "prevista" });
  });
  it("card aberto sem parcela não é venda; cancelada só conta se recebeu", () => {
    expect(ehVendaDeVerdade(venda([], { lead_status: "open" }))).toBe(false);
    expect(ehVendaDeVerdade(venda([parcela({})], { lead_status: "lost" }))).toBe(false);
    expect(
      ehVendaDeVerdade(venda([parcela({ status: "recebida" })], { lead_status: "lost" })),
    ).toBe(true);
  });
  it("o mês soma o dinheiro pelo dia em que entra, não pelo dia da venda", () => {
    const deNovembro = venda(
      [
        parcela({ status: "recebida", paid_on: "2026-12-05" }),
        parcela({ number: 2, due_on: "2026-12-30", amount_cents: 700 }),
      ],
      { expected_close_date: "2026-11-05" },
    );
    const r = vendasDoMes([deNovembro], "2026-12", (v) => v.expected_close_date!);
    expect(r).toMatchObject({ vendas: [], recebido: 5000, aReceber: 700 });
  });
});
