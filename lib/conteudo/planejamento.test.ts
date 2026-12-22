import { describe, expect, it } from "vitest";

import { resumoDaLinha, type PecaResumida } from "@/lib/conteudo/pecas";
import {
  agruparPorDia,
  casarODia,
  diaPlanejado,
  diasQuePedem,
  domingoDaSemana,
  periodosDoPlano,
  planoDoDia,
  planoSchema,
  type ItemDoPlano,
  type PlanoDeConteudo,
} from "@/lib/conteudo/planejamento";

const peca = (id: string, extra: Partial<PecaResumida> = {}): PecaResumida => ({
  ...resumoDaLinha({ id, titulo: id, status: "rascunho", formato: "video_curto" }),
  ...extra,
});
const item = (id: string, extra: Partial<ItemDoPlano> = {}): ItemDoPlano => ({
  id,
  dia: 1,
  formato: "video_curto",
  linha_id: null,
  canais: [],
  ...extra,
});
const plano = (inicio: string, itens: ItemDoPlano[]): PlanoDeConteudo => ({
  id: inicio,
  inicio,
  nome: null,
  itens,
});
const quem = (d: ReturnType<typeof casarODia>) => d.solicitacoes.map((s) => s.peca?.id ?? null);
// 2026-12-21 é uma segunda-feira.
const SEGUNDA = "2026-12-21";

describe("casar as peças com o que o dia pede", () => {
  it("um vídeo curto e um longo: com só um deles, o outro fica pendente", () => {
    const itens = [item("a"), item("b", { formato: "video_longo" })];
    const d = casarODia(itens, [peca("curto")]);
    expect(quem(d)).toEqual(["curto", null]);
    expect(
      quem(casarODia(itens, [peca("curto"), peca("longo", { formato: "video_longo" })])),
    ).toEqual(["curto", "longo"]);
  });

  it("formato diferente não atende, e a mesma peça não vale por duas", () => {
    const d = casarODia([item("a"), item("b")], [peca("um"), peca("foto", { formato: "imagem" })]);
    expect(quem(d)).toEqual(["um", null]);
    expect(d.extras.map((p) => p.id)).toEqual(["foto"]);
  });

  it("a linha editorial decide entre duas do mesmo formato, mas não impede", () => {
    const itens = [item("a", { linha_id: "l1" }), item("b")];
    const nome = (id: string) => (id === "l1" ? "Provas" : undefined);
    const provas = peca("provas", { linha_editorial: "Provas" });
    expect(quem(casarODia(itens, [peca("solta"), provas], nome))).toEqual(["provas", "solta"]);
    expect(quem(casarODia([itens[0]!], [peca("solta")], nome))).toEqual(["solta"]);
  });

  it("'qualquer formato' só fica com o que sobrou dos pedidos certos", () => {
    const itens = [item("a", { formato: null }), item("b")];
    const foto = peca("foto", { formato: "imagem" });
    expect(quem(casarODia(itens, [peca("curto"), foto]))).toEqual(["foto", "curto"]);
    expect(quem(casarODia(itens, [peca("curto")]))).toEqual([null, "curto"]);
  });
});

describe("os períodos do plano", () => {
  const antigo = plano("2026-12-07", [item("a")]);
  const novo = plano(SEGUNDA, [item("a"), item("b", { formato: "video_longo" })]);
  const planos = [novo, antigo];

  it("mudar o plano não mexe no que passou", () => {
    expect(planoDoDia(planos, "2026-12-06")).toBeUndefined();
    expect(planoDoDia(planos, "2026-12-20")).toBe(antigo);
    expect(planoDoDia(planos, SEGUNDA)).toBe(novo);
    expect(diaPlanejado(planos, new Map(), "2026-12-14").solicitacoes).toHaveLength(1);
    expect(diaPlanejado(planos, new Map(), "2026-12-28").solicitacoes).toHaveLength(2);
    expect(diaPlanejado(planos, new Map(), "2026-12-22").solicitacoes).toHaveLength(0);
  });

  it("conta o que foi pedido e atendido em cada um, só até hoje", () => {
    const porDia = agruparPorDia([
      peca("1", { data_prevista: "2026-12-07", status: "no_ar" }),
      peca("2", { data_prevista: SEGUNDA }),
      peca("ideia", { data_prevista: "2026-12-14", status: "ideia" }),
    ]);
    const [agora, antes] = periodosDoPlano(planos, porDia, "2026-12-23");
    expect(antes).toMatchObject({ fim: "2026-12-20", pedidas: 2, atendidas: 1, publicadas: 1 });
    expect(agora).toMatchObject({
      fim: null,
      porSemana: 2,
      pedidas: 2,
      atendidas: 1,
      publicadas: 0,
    });
  });

  it("um plano que ainda vai começar não conta nada", () => {
    const [futuro] = periodosDoPlano([plano("2027-01-03", [item("a")])], new Map(), SEGUNDA);
    expect(futuro).toMatchObject({ pedidas: 0, pecas: [] });
  });

  it("os próximos dias que pedem o formato pulam os já atendidos", () => {
    const porDia = agruparPorDia([peca("1", { data_prevista: SEGUNDA })]);
    expect(diasQuePedem(planos, porDia, "video_curto", SEGUNDA, 2)).toEqual([
      "2026-12-28",
      "2027-01-04",
    ]);
    expect(diasQuePedem(planos, porDia, "carrossel", SEGUNDA)).toEqual([]);
  });
});

it("a semana começa no domingo", () => {
  expect(domingoDaSemana(SEGUNDA)).toBe("2026-12-20");
  expect(domingoDaSemana("2026-12-20")).toBe("2026-12-20");
  expect(domingoDaSemana("2026-12-26")).toBe("2026-12-20");
});

it("recusa dia que não existe e campo a mais", () => {
  const ok = { inicio: SEGUNDA, nome: " ", itens: [] };
  expect(planoSchema.parse(ok).nome).toBeNull();
  expect(planoSchema.safeParse({ ...ok, inicio: "2026-02-31" }).success).toBe(false);
  expect(planoSchema.safeParse({ ...ok, organization_id: "x" }).success).toBe(false);
  expect(planoSchema.safeParse({ ...ok, itens: [item("a", { dia: 7 })] }).success).toBe(false);
});
