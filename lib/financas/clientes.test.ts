import { describe, expect, it } from "vitest";

import {
  filtrarParcelas,
  linhasDeParcelas,
  resumoDosClientes,
  totaisDasParcelas,
  type ParcelaDaCarteira,
  type VendaDaCarteira,
} from "./clientes";

const HOJE = "2026-12-25";
const parcela = (
  number: number,
  due_on: string,
  status: ParcelaDaCarteira["status"] = "prevista",
): ParcelaDaCarteira => ({
  id: `${due_on}-${number}`,
  number,
  due_on,
  paid_on: status === "recebida" ? due_on : null,
  amount_cents: 100_000,
  status,
  forma: null,
});
const venda = (extra: Partial<VendaDaCarteira>): VendaDaCarteira => ({
  id: "v1",
  contact_id: "ana",
  cliente: "Ana Souza",
  telefone: null,
  nome: "Assessoria",
  produtos: "Assessoria",
  perdida: false,
  recorrente: true,
  recorrencia_ativa: true,
  meses: 4,
  forma: "pix",
  parcelas: [
    parcela(1, "2026-11-10", "recebida"),
    parcela(2, "2026-12-10"),
    parcela(3, "2026-12-26"),
    parcela(4, "2027-02-10", "cancelada"),
  ],
  ...extra,
});
const linhas = linhasDeParcelas(
  [
    venda({}),
    venda({
      id: "v2",
      contact_id: "bia",
      cliente: "Bia Áurea",
      perdida: true,
      parcelas: [parcela(1, "2026-12-01")],
    }),
    venda({ id: "v3", contact_id: "caio", cliente: "Caio", parcelas: [parcela(1, "2027-01-05")] }),
  ],
  HOJE,
);

describe("finanças por cliente", () => {
  it("cada parcela tem uma situação, e a prevista de venda perdida conta como cancelada", () => {
    expect(linhas.map((l) => l.situacao)).toEqual([
      "recebida",
      "vencida",
      "a_receber",
      "cancelada",
      "cancelada",
      "a_receber",
    ]);
    expect(linhas.map((l) => l.posicao)).toEqual(["1 de 3", "2 de 3", "3 de 3", null, null, null]);
    // Vencida e a que vence amanhã pedem resposta; a de janeiro, não.
    expect(linhas.filter((l) => l.agora)).toHaveLength(2);
  });

  it("recebido, a receber e vencido não se misturam", () => {
    expect(totaisDasParcelas(linhas)).toEqual({
      recebido: 100_000,
      aReceber: 200_000,
      vencido: 100_000,
    });
  });

  it("quem deve vem primeiro, com a parcela mais antiga em aberto", () => {
    const r = resumoDosClientes(linhas);
    expect(r.map((c) => c.contact_id)).toEqual(["ana", "bia", "caio"]);
    expect(r[0]!.proxima?.due_on).toBe("2026-12-10");
    expect(r[1]!.proxima).toBeNull();
  });

  it("filtra por cliente, situação, mês e texto sem acento", () => {
    expect(filtrarParcelas(linhas, { cliente: "ana", situacao: "vencida" })).toHaveLength(1);
    expect(filtrarParcelas(linhas, { mes: "2026-11" })).toHaveLength(1);
    expect(filtrarParcelas(linhas, { busca: "aurea" })).toHaveLength(1);
  });
});
