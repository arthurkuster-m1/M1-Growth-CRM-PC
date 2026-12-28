import { describe, expect, it } from "vitest";

import {
  buscarParcelas,
  carteiraDasEntradas,
  fichasDosClientes,
  linhasDeParcelas,
  mesesAntes,
  totaisDasParcelas,
  vendasDaFicha,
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
    const r = fichasDosClientes(linhas, HOJE);
    expect(r.map((c) => c.contact_id)).toEqual(["ana", "bia", "caio"]);
    expect(r[0]!.proxima?.due_on).toBe("2026-12-10");
    expect(r[1]!.proxima).toBeNull();
  });

  it("a busca acha sem acento, por cliente ou por venda", () => {
    expect(buscarParcelas(linhas, "aurea")).toHaveLength(1);
    expect(buscarParcelas(linhas, "assessoria ana")).toHaveLength(4);
    expect(buscarParcelas(linhas, " ")).toHaveLength(linhas.length);
  });
});

describe("a ficha financeira do cliente", () => {
  const so = (v: Partial<VendaDaCarteira>, ...outras: Partial<VendaDaCarteira>[]) =>
    fichasDosClientes(linhasDeParcelas([venda(v), ...outras.map(venda)], HOJE), HOJE)[0]!;
  const perfil = {
    etiquetas: [],
    origem: null,
    responsavel_id: null,
    ativo: false,
    janela_meses: 6,
    proximo_agendamento: null,
  };
  const consulta = (id: string, dia: string, extra: Partial<VendaDaCarteira> = {}) => ({
    id,
    nome: "Consulta",
    recorrente: false,
    recorrencia_ativa: false,
    meses: null,
    parcelas: [parcela(1, dia, "recebida")],
    ...extra,
  });

  it("agência: mensalidade, meses ativos, ticket por mês, LTV e fim do contrato", () => {
    const c = so({
      parcelas: [
        parcela(1, "2026-10-10", "recebida"),
        { ...parcela(2, "2026-11-10", "recebida"), paid_on: "2026-11-20" },
        // Dois pagamentos no mesmo mês contam um mês só.
        { ...parcela(3, "2026-11-30", "recebida"), amount_cents: 40_000 },
        parcela(4, "2027-01-10"),
        parcela(5, "2027-02-10"),
      ],
    });
    expect(c).toMatchObject({
      status: "em_dia",
      tipo: "contrato",
      ltv: 240_000,
      ltvPrevisto: 440_000,
      mesesAtivos: 2,
      ticketMensal: 120_000,
      mrr: 100_000,
      pagas: 3,
      totalDeParcelas: 5,
      pagasEmDia: 67,
      contratoAte: "2027-02-10",
      // Quem tem mensalidade não tem "hora de voltar".
      voltaACada: null,
      retornoEsperado: null,
    });
  });

  it("parcela vencida deixa o cliente atrasado, com os dias de atraso", () => {
    expect(so({})).toMatchObject({ status: "atrasado", diasDeAtraso: 15 });
  });

  it("contrato que terminou não soma mais no MRR; mensalidade desligada, também não", () => {
    const pagas = [parcela(1, "2026-11-10", "recebida"), parcela(2, "2026-12-10", "recebida")];
    expect(so({ meses: 2, parcelas: pagas })).toMatchObject({ tipo: "encerrado", mrr: null });
    expect(so({ meses: null, parcelas: pagas })).toMatchObject({
      tipo: "mensalidade",
      mrr: 100_000,
    });
    expect(so({ meses: null, recorrencia_ativa: false, parcelas: pagas }).tipo).toBe("encerrado");
  });

  it("clínica: de quanto em quanto tempo volta e quando já devia ter voltado", () => {
    const visitas = [
      consulta("c1", "2026-09-26"),
      consulta("c2", "2026-10-26"),
      consulta("c3", "2026-11-23"),
    ];
    const c = so(visitas[0]!, ...visitas.slice(1));
    expect(c).toMatchObject({
      tipo: "avulso",
      mrr: null,
      compras: 3,
      valorPorCompra: 100_000,
      voltaACada: 29,
      retornoEsperado: "2026-12-22",
      diasSemPagar: 32,
      status: "hora_de_voltar",
    });
    // Com horário marcado na Agenda não há o que cobrar.
    const marcado = { perfil: { ...perfil, ativo: true, proximo_agendamento: "2027-01-08" } };
    expect(so({ ...visitas[0], ...marcado }, ...visitas.slice(1)).status).toBe("em_dia");
  });

  it("inativo segue a janela da empresa; quem nunca pagou não é inativo", () => {
    const antiga = consulta("c1", "2026-08-01");
    expect(so(antiga).status).toBe("em_dia");
    expect(so({ ...antiga, perfil: { ...perfil, janela_meses: 3 } }).status).toBe("inativo");
    // O CRM diz que ainda é ativo (o produto comprado tem uma janela maior).
    expect(so({ ...antiga, perfil: { ...perfil, janela_meses: 3, ativo: true } }).status).toBe(
      "em_dia",
    );
    expect(so({ perdida: true, parcelas: [parcela(1, "2026-12-01")] }).status).toBe(
      "sem_pagamento",
    );
    expect(mesesAntes("2026-08-31", 6)).toBe("2026-02-28");
    expect(mesesAntes("2027-01-15", 2)).toBe("2026-11-15");
  });

  it("o recorte muda recebido, a receber e vencido, mas não a história do cliente", () => {
    const [ana, ...resto] = fichasDosClientes(linhas, HOJE, [{ meses: ["2026-12"] }]);
    expect(ana).toMatchObject({ recebido: 0, vencido: 100_000, aReceber: 100_000, ltv: 100_000 });
    expect(ana!.parcelas).toHaveLength(2);
    expect(resto.map((c) => c.contact_id)).toEqual(["bia"]);
    // Os recortes se somam: o que venceu E é de dezembro.
    expect(
      fichasDosClientes(linhas, HOJE, [{ meses: ["2026-12"] }, { situacoes: ["vencida"] }]),
    ).toHaveLength(1);
  });

  it("separa por venda, a que tem parcela vencida primeiro", () => {
    const c = so(consulta("c1", "2026-12-20"), { id: "v9" });
    const grupos = vendasDaFicha(c.parcelas);
    expect(grupos.map((g) => g.venda.id)).toEqual(["v9", "c1"]);
    expect(grupos[0]).toMatchObject({ pagas: 1, vivas: 3 });
  });
});

describe("entradas avulsas do cliente", () => {
  const entrada = (id: string, extra: object) =>
    ({
      id,
      contact_id: "ana",
      cliente: "Ana Souza",
      telefone: null,
      data: "2026-12-20",
      valor_cents: 5_000,
      tipo: "entrada",
      status: "pago",
      nota: "Bônus de indicação",
      origem: "manual",
      ...extra,
    }) as unknown as Parameters<typeof carteiraDasEntradas>[0][number];
  const outras = carteiraDasEntradas([
    entrada("e1", {}),
    entrada("e2", { status: "previsto", data: "2027-01-05" }),
    entrada("e3", { contact_id: "rui", cliente: "Rui" }),
  ]);

  it("viram um grupo por cliente, somado aos números dele e sem contar como venda", () => {
    expect(outras.map((o) => [o.cliente, o.avulsa, o.parcelas.length])).toEqual([
      ["Ana Souza", true, 2],
      ["Rui", true, 1],
    ]);
    const ana = fichasDosClientes(linhasDeParcelas([venda({}), ...outras], HOJE), HOJE).find(
      (c) => c.contact_id === "ana",
    )!;
    expect(ana.vendas).toEqual(["Assessoria"]);
    expect(ana.recebido).toBe(105_000);
  });

  it("não têm posição de parcela e são achadas pela anotação", () => {
    const linhas = linhasDeParcelas(outras, HOJE);
    expect(linhas.every((l) => l.posicao === null)).toBe(true);
    expect(buscarParcelas(linhas, "bônus")).toHaveLength(3);
  });
});
