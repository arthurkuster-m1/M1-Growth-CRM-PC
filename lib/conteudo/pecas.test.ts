import { describe, expect, it } from "vitest";

import { canaisEmUso, lerConfig } from "./config";
import {
  comACopia,
  criativoSchema,
  edicaoDaPecaSchema,
  linhasDoPlaybook,
  mudancaDeStatusSchema,
  novaPecaSchema,
  pecaDaLinha,
  podePassar,
  STATUS_DA_PECA,
  type AcaoDaPeca,
} from "./pecas";
import { agruparPorPeca, rankingDasLinhas, somar, type ResultadoDaPeca } from "./resultados";

const quemPode = (acao: AcaoDaPeca) => STATUS_DA_PECA.filter((s) => podePassar(acao, s));

describe("passagens de status", () => {
  it("só se aprova ou pede ajuste do que está em revisão", () => {
    expect(quemPode("aprovar")).toEqual(["em_revisao"]);
    expect(quemPode("pedir_ajuste")).toEqual(["em_revisao"]);
  });
  it("só vai ao ar o que foi aprovado (ou estava pausado)", () => {
    expect(quemPode("por_no_ar")).toEqual(["aprovado", "pausado"]);
  });
  it("ideia não pula direto para a revisão", () => {
    expect(podePassar("enviar", "ideia")).toBe(false);
  });
});

describe("validação", () => {
  it("pedir ajuste exige comentário, e a decisão exige a versão vista", () => {
    const ok = (o: unknown) => mudancaDeStatusSchema.safeParse(o).success;
    expect(ok({ acao: "pedir_ajuste", versao: 1 })).toBe(false);
    expect(ok({ acao: "pedir_ajuste", versao: 1, comentario: "   " })).toBe(false);
    expect(ok({ acao: "pedir_ajuste", versao: 1, comentario: "trocar a capa" })).toBe(true);
    expect(ok({ acao: "aprovar" })).toBe(false);
    expect(ok({ acao: "aprovar", versao: 1 })).toBe(true);
  });
  it("ninguém escolhe a empresa nem o status pelo corpo do pedido", () => {
    expect(novaPecaSchema.safeParse({ titulo: "a", organization_id: "x" }).success).toBe(false);
    expect(novaPecaSchema.safeParse({ titulo: "a", status: "aprovado" }).success).toBe(false);
    expect(edicaoDaPecaSchema.safeParse({ status: "aprovado" }).success).toBe(false);
    expect(edicaoDaPecaSchema.safeParse({}).success).toBe(false);
  });
  it("vídeo só por link https, e data que não existe é recusada", () => {
    const video = (url: string) =>
      criativoSchema.safeParse({ id: "1", tipo: "video", url }).success;
    expect(video("https://exemplo.com/v")).toBe(true);
    expect(video("javascript:alert(1)")).toBe(false);
    expect(edicaoDaPecaSchema.safeParse({ data_prevista: "2026-02-30" }).success).toBe(false);
  });
});

describe("o que o cliente vê", () => {
  it("em ajuste, recebe a cópia do que foi enviado, não o texto em mudança", () => {
    const linha = { id: "1", status: "ajuste_pedido", titulo: "NOVO", blocos: [], versao: 2 };
    const peca = pecaDaLinha(
      comACopia(linha, {
        titulo: "enviado",
        formato: "imagem",
        canais: ["instagram"],
        linha_editorial: null,
        blocos: [],
        criativos: [],
      }),
    );
    expect(peca).toMatchObject({ titulo: "enviado", status: "ajuste_pedido", versao: 2 });
  });
});

describe("linhas editoriais", () => {
  it("saem da coluna Linha do Playbook, sem repetir nem trazer vazias", () => {
    expect(
      linhasDoPlaybook([
        { id: "a", tipo: "tabela", colunas: ["Gancho"], linhas: [["x"]] },
        {
          id: "b",
          tipo: "tabela",
          colunas: ["Linha", "Objetivo"],
          linhas: [
            ["Bastidores", ""],
            [" ", ""],
            ["Provas", ""],
            ["Bastidores", ""],
          ],
        },
      ] as unknown as Parameters<typeof linhasDoPlaybook>[0]),
    ).toEqual(["Bastidores", "Provas"]);
  });
  it("sem rede marcada nas Configurações, valem todas", () => {
    expect(canaisEmUso(lerConfig(null)).length).toBeGreaterThan(5);
    expect(canaisEmUso(lerConfig({ canais: ["tiktok", "orkut"], linhas: [] }))).toEqual(["tiktok"]);
  });
});

describe("resultados", () => {
  const n = (peca_id: string, alcance: number, salvamentos: number, janela: "24h" | "7d" = "7d") =>
    ({
      peca_id,
      canal: "instagram",
      janela,
      alcance,
      curtidas: 0,
      comentarios: 0,
      compartilhamentos: 0,
      salvamentos,
    }) satisfies ResultadoDaPeca;

  it("sem alcance não há engajamento (não divide por zero)", () => {
    expect(somar([]).engajamento).toBeNull();
    expect(somar([n("a", 0, 5)]).engajamento).toBeNull();
  });
  it("o ranking usa o engajamento somado da linha e não mistura as janelas", () => {
    const peca = (id: string, linha_editorial: string | null) =>
      pecaDaLinha({ id, titulo: id, status: "no_ar", linha_editorial });
    const porPeca = agruparPorPeca(
      [n("a", 1000, 10), n("a", 10, 10, "24h"), n("b", 100, 20), n("c", 0, 0)],
      "7d",
    );
    const r = rankingDasLinhas(
      [peca("a", "Provas"), peca("b", "Bastidores"), peca("c", null), peca("d", "Provas")],
      porPeca,
    );
    expect(r.map((x) => [x.linha, x.pecas, x.engajamento])).toEqual([
      ["Bastidores", 1, 0.2],
      ["Provas", 1, 0.01],
      ["Sem linha editorial", 1, null],
    ]);
  });
});
