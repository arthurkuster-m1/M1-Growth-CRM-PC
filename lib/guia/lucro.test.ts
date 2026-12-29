import { describe, expect, it } from "vitest";

import { NADA_MEDIDO, calcularCaminho } from "./caminho";
import { alavancas, lucroPorCliente, voltaEmTexto, type EntradaDasAlavancas } from "./lucro";
import { atrasoEmMeses, mesAMes, planoDaMeta, ritmoParaOPrazo, type EntradaDaMeta } from "./meta";
import { margemMedia, mediaDosProdutos, ticketMedio, type ProdutoDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
const produto = (x: Partial<ProdutoDaFase0>): ProdutoDaFase0 => ({
  nome: "Item",
  cobranca: "unico",
  precoCents: 10_000,
  margem: null,
  vendasMes: null,
  chefe: false,
  ...x,
});
const com = (...lista: ProdutoDaFase0[]) => ({ P1: v(lista) });

describe("a média de todos os produtos", () => {
  it("5 produtos sem dizer quanto vendem: média simples, e não só o carro-chefe", () => {
    const r = com(
      ...[100, 200, 300, 400, 500].map((n, i) =>
        produto({ precoCents: n * 100, chefe: i === 0, margem: 50 }),
      ),
    );
    expect(ticketMedio(r)).toBe(30_000);
    expect(mediaDosProdutos(r)).toMatchObject({ produtos: 5, margem: 50, pelasVendas: false });
  });
  it("com as vendas de cada um, o que vende mais pesa mais", () => {
    const r = com(
      produto({ precoCents: 10_000, vendasMes: 9, margem: 80 }),
      produto({ precoCents: 110_000, vendasMes: 1, margem: 20 }),
    );
    expect(ticketMedio(r)).toBe(20_000);
    // 9 × 100 × 80% + 1 × 1.100 × 20% = 940 em 2.000 vendidos
    expect(margemMedia(r)).toBeCloseTo(47);
  });
  it("não mistura mensalidade com venda única, e um produto só é ele mesmo", () => {
    const r = com(
      produto({ cobranca: "mensal", precoCents: 150_000, chefe: true }),
      produto({ cobranca: "unico", precoCents: 900_000 }),
    );
    expect(mediaDosProdutos(r)).toMatchObject({ ticketCents: 150_000, produtos: 1, deFora: 1 });
    expect(ticketMedio(com(produto({ precoCents: 7_700 })))).toBe(7_700);
    expect(mediaDosProdutos({})).toMatchObject({ ticketCents: null, margem: null });
  });
  it("o ticket escrito vence a média; a margem dos produtos vence a pergunta antiga", () => {
    expect(ticketMedio({ ...com(produto({})), G6: v(5_000) })).toBe(5_000);
    expect(margemMedia({ ...com(produto({ margem: 60 })), G8: v(30) })).toBe(60);
    expect(margemMedia({ G8: v(30) })).toBe(30);
  });
});

describe("o lucro de cada cliente", () => {
  const base = {
    ticket: 150_000,
    margem: 70,
    mensal: true,
    fica: 6,
    entrada: 0,
    verba: 50_000,
    comercial: 150_000,
    clientes: 2,
  };
  it("o exemplo combinado: deixa R$ 6.300, custa R$ 1.000, volta no 1º mês, vale pagar R$ 2.100", () => {
    expect(lucroPorCliente(base)).toMatchObject({
      porCliente: 630_000,
      custo: 100_000,
      maximo: 210_000,
      voltaEm: 1,
      situacao: "saudavel",
    });
  });
  it("a taxa de entrada devolve o dinheiro na hora", () => {
    const l = lucroPorCliente({ ...base, entrada: 150_000 })!;
    expect(l.voltaEm).toBe(0);
    expect(voltaEmTexto(l, true)).toBe("Na entrada");
  });
  it("aperta, dá prejuízo e diz quando falta o custo", () => {
    expect(lucroPorCliente({ ...base, verba: 600_000 })!.situacao).toBe("apertado");
    expect(lucroPorCliente({ ...base, verba: 2_000_000 })).toMatchObject({
      situacao: "prejuizo",
      voltaEm: null,
    });
    expect(lucroPorCliente({ ...base, verba: 0, comercial: 0 })!.situacao).toBe("sem-custo");
    expect(lucroPorCliente({ ...base, ticket: null })).toBeNull();
    expect(lucroPorCliente({ ...base, fica: null })).toMatchObject({ meses: 12, supoe: true });
  });
});

describe("qual alavanca rende mais", () => {
  const base: EntradaDasAlavancas = {
    ticket: 150_000,
    margem: 70,
    mensal: true,
    meses: 6,
    semMeses: false,
    novos: 2,
    capacidade: null,
    contatos: 100,
    conversao: 2,
    custoPorContato: 1_000,
    resposta: null,
    comparecimento: null,
    escrevem: 1,
    passamPelaAgenda: 1,
    parados: 0,
  };
  const ganho = (x: Partial<EntradaDasAlavancas>, id: string) =>
    alavancas({ ...base, ...x }).find((a) => a.id === id)?.ganho;
  it("compara tudo em lucro a mais por mês, do maior para o menor", () => {
    // R$ 18 mil por mês × 10% de preço; e 20% de R$ 12.600 de lucro nas outras.
    expect(ganho({}, "preco")).toBe(180_000);
    expect(ganho({}, "permanencia")).toBe(252_000);
    expect(ganho({}, "conversao")).toBe(252_000);
    expect(ganho({}, "contatos")).toBe(252_000 - 20_000);
    const ganhos = alavancas(base).map((a) => a.ganho);
    expect(ganhos).toEqual([...ganhos].sort((a, b) => b - a));
  });
  it("com a margem baixa, o preço passa na frente", () => {
    expect(alavancas({ ...base, margem: 30 })[0]!.id).toBe("preco");
  });
  it("sem espaço para mais clientes, contato e conversão não rendem nada", () => {
    expect(ganho({ capacidade: 2 }, "conversao")).toBe(0);
    expect(ganho({ capacidade: 2 }, "contatos")).toBeLessThan(0);
    expect(ganho({ capacidade: 2 }, "espaco")).toBe(252_000);
  });
  it("resposta, faltas e parados só entram quando o CRM mede", () => {
    expect(ganho({}, "resposta")).toBeUndefined();
    expect(ganho({ comparecimento: 50 }, "faltas")).toBe(630_000);
    // quem quase não vende pela agenda ganha pouco com menos faltas
    expect(ganho({ comparecimento: 50, passamPelaAgenda: 0.2 }, "faltas")).toBe(126_000);
    expect(ganho({ comparecimento: 80 }, "faltas")).toBeUndefined();
    expect(ganho({ parados: 6 }, "parados")).toBe(1_260_000);
    expect(alavancas({ ...base, novos: 0 })).toEqual([]);
  });
});

describe("o tempo de venda no prazo", () => {
  const e: EntradaDaMeta = {
    meta: 1_500_000,
    ticket: 150_000,
    hoje: 0,
    capacidade: 2,
    mensal: true,
    fica: 6,
  };
  it("quem demora 1 mês para fechar chega 1 mês depois, e começa a vender só no mês 2", () => {
    expect(planoDaMeta(e)!.meses).toBe(5);
    expect(planoDaMeta({ ...e, atraso: 1 })!.meses).toBe(6);
    const meses = mesAMes({ ...e, atraso: 1 });
    expect(meses.slice(0, 3).map((m) => m.entram)).toEqual([0, 2, 2]);
    expect(meses[5]!.faturamento).toBe(1_500_000);
  });
  it("os clientes que já entram seguem entrando durante a espera", () => {
    const x = { ...e, atraso: 2, jaEntram: 1 };
    expect(
      mesAMes(x)
        .map((m) => m.entram)
        .slice(0, 4),
    ).toEqual([1, 1, 2, 2]);
    expect(planoDaMeta(x)!.meses).toBe(6);
  });
  it("o prazo escrito vira ritmo, e o ritmo cumpre o prazo", () => {
    for (const fica of [null, 6, 12])
      for (const atraso of [0, 1, 2])
        for (const jaEntram of [0, 1, 3])
          for (const meses of [atraso + 1, 4, 6]) {
            const x = { ...e, fica, atraso, jaEntram, capacidade: null };
            const porMes = ritmoParaOPrazo(x, meses)!;
            const p = planoDaMeta({ ...x, capacidade: porMes })!;
            const onde = JSON.stringify({ fica, atraso, jaEntram, meses, porMes });
            expect(p.meses, onde).not.toBeNull();
            expect(p.meses!, onde).toBeLessThanOrEqual(Math.max(meses, atraso + 1));
            // e o mês a mês concorda com o prazo
            const m = mesAMes({ ...x, capacidade: porMes }, 24);
            expect(m.findIndex((y) => y.faturamento >= e.meta! - 0.5) + 1, onde).toBe(p.meses);
          }
  });
  it("até duas semanas, a venda cai no mesmo mês; o Caminho lê a D5, o número escrito e o CRM", () => {
    expect([null, 0, 7, 14, 21, 30, 60].map(atrasoEmMeses)).toEqual([0, 0, 0, 0, 1, 1, 2]);
    const tempo = (r: object, diasAteFechar: number | null = null) =>
      calcularCaminho(r, { ...NADA_MEDIDO, diasAteFechar }).numeros.tempo;
    expect(tempo({ D5: v("semanas") })).toEqual({ valor: 21, origem: "calculado" });
    expect(tempo({ D5: v("semanas") }, 40)).toEqual({ valor: 40, origem: "crm" });
    expect(tempo({ D5: v("semanas"), K28: v(10) }, 40)).toEqual({
      valor: 10,
      origem: "respondido",
    });
    expect(tempo({ D5: v("dia") }).valor).toBe(0);
  });
});
