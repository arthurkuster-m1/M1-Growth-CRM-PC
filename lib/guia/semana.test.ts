import { describe, expect, it } from "vitest";

import { NADA_MEDIDO, calcularCaminho, type MedidoNoCrm } from "./caminho";
import { GEMEAS_DA_LISTA, IDS_CURTOS, IDS_FORA_DA_LISTA } from "./fora-da-lista";
import { dinheiroParado, meioDoFunil, type FunilDoCrm } from "./funil-e-parados";
import {
  contextoDoGuia,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  progressoDe,
  type PedidoDaLista,
} from "./lista-unica";
import type { RespostasDaFase0 } from "./onboarding";
import { organizarSemana } from "./semana";
import { acaoPorId } from "./trilha";
import { comTarefasLigadas } from "./trilha-calculos";
import { diasDoMeio } from "./vendas-do-crm";

const v = (valor: unknown) => ({ valor });
const VENDE: RespostasDaFase0 = {
  C6: v("vende"),
  G0a: v(12),
  G0b: v(12),
  G0c: v(12),
  G6: v(50_000),
  K11: v(1_500_000),
  K9: v(100_000),
  D1: v(["whatsapp"]),
  M1: v("nao"),
};
const PARADOS = {
  nuncaCompraram: 140,
  semComprar: { 1: 60, 2: 50, 3: 40, 6: 30, 12: 20, 24: 10 },
  propostas: 2,
  propostasCents: 300_000,
};
const semana = (
  r: RespostasDaFase0,
  crm: MedidoNoCrm = NADA_MEDIDO,
  tarefas: PedidoDaLista["tarefas"] = {},
) => {
  const caminho = calcularCaminho(r, crm);
  const ligadas = Object.fromEntries(
    Object.entries(tarefas).map(([id, t]) => [id, { ...t, prazo: null }]),
  );
  const p: PedidoDaLista = {
    caminho,
    ctx: comTarefasLigadas(contextoDoGuia(r, [], caminho), ligadas),
    feitas: new Set(),
    passosFeitos: new Set(),
    tarefas,
  };
  const itens = listaUnica(p);
  const agora = fazerAgora(itens, p).filter((i) => !i.fora);
  return { itens, agora, s: organizarSemana(agora, caminho, faseEmCurso(itens)), caminho };
};

describe("o foco da semana", () => {
  it("subir a campanha é o foco, com as subtarefas; ligar o Business Manager é coisa curta", () => {
    const { s } = semana(VENDE);
    expect(s.foco!.titulo).toBe("Subir a campanha");
    expect(s.foco!.itens.map((i) => i.id)).toEqual(
      ["30", "31", "32", "33", "34", "35"].map((n) => `F2.CA.${n}`),
    );
    expect(s.curtas[0]!.id).toBe("F2.CA.13");
    expect(s.depois[0]!.id).toBe("conhecidos");
  });
  it("nada some e nada se repete", () => {
    for (const r of [VENDE, { C6: v("ideia") }, { ...VENDE, E5: v(["conversao"]), K6: v(3) }]) {
      const { s, agora } = semana(r, { ...NADA_MEDIDO, parados: PARADOS });
      const ids = [s.foco, ...s.depois, ...s.prontos]
        .flatMap((p) => p?.itens ?? [])
        .concat(s.curtas)
        .map((i) => i.id);
      expect(ids.sort()).toEqual(agora.map((i) => i.id).sort());
    }
  });
  it("terminou o projeto, o próximo vira o foco; e a pessoa pode escolher outro", () => {
    const feitas = Object.fromEntries(
      ["30", "31", "32", "33", "34", "35"].map((n) => [
        `F2.CA.${n}`,
        { taskId: n, status: "done" },
      ]),
    );
    const { s } = semana(VENDE, NADA_MEDIDO, feitas);
    expect(s.foco!.id).toBe("conhecidos");
    expect(s.prontos.map((p) => p.id)).toEqual(["anuncios"]);
    const escolhido = semana({ ...VENDE, K30: v("conhecidos") });
    expect(escolhido.s.foco!.id).toBe("conhecidos");
    expect(escolhido.caminho.tarefas.find((t) => t.id === "F2.CA.36")!.etapa).toBe(1);
  });
  it("sem respostas, o foco são os próximos passos da fase", () => {
    const { itens, agora } = semana({});
    const s = organizarSemana(
      agora.filter((i) => !i.caminho),
      null,
      faseEmCurso(itens),
    );
    expect(s.foco!.id).toBe("fase");
  });
  it("gente parada no CRM vira projeto, com os números; pouca gente, não", () => {
    const { s, caminho } = semana(VENDE, { ...NADA_MEDIDO, parados: PARADOS });
    const parado = s.depois.find((p) => p.id === "parado")!;
    expect(parado.itens.map((i) => i.titulo).join(" ")).toMatch(/140 contatos.*40 clientes/);
    expect(caminho.parado).toMatchObject({ meses: 3, sumidos: 40 });
    const pouca = { ...PARADOS, nuncaCompraram: 2, semComprar: { ...PARADOS.semComprar, 3: 1 } };
    expect(
      semana(VENDE, { ...NADA_MEDIDO, parados: pouca }).caminho.projetos.map((p) => p.id),
    ).not.toContain("parado");
  });
});

describe("o que sai da lista principal", () => {
  it("todas as ações citadas existem", () => {
    for (const id of [...IDS_FORA_DA_LISTA, ...GEMEAS_DA_LISTA, ...IDS_CURTOS])
      expect(acaoPorId(id), id).toBeTruthy();
  });
  it("continua na lista, com o motivo, sem atrasar a fase; se virou tarefa, volta a aparecer", () => {
    const { itens } = semana(VENDE);
    const cac = itens.find((i) => i.id === "F2.FI.01")!;
    expect(cac.recolhida).toMatch(/conta da meta/);
    expect(progressoDe([cac]).total).toBe(0);
    const { itens: com } = semana(VENDE, NADA_MEDIDO, {
      "F2.FI.01": { taskId: "t", status: "pending" },
    });
    expect(com.find((i) => i.id === "F2.FI.01")!.recolhida).toBeNull();
  });
});

describe("meio do funil e dinheiro parado", () => {
  const funil: FunilDoCrm = {
    contatos: 100,
    conversas: 80,
    respondidos: 60,
    agendaram: 40,
    compareceram: 15,
    faltaram: 15,
    propostas: 0,
    vendas: 8,
  };
  it("cada etapa diz de quem é a porcentagem; a que a empresa não usa não aparece", () => {
    const m = meioDoFunil(funil)!;
    expect(m.etapas.map((e) => [e.id, e.n, e.taxa])).toEqual([
      ["contatos", 100, null],
      ["respondidos", 60, 75],
      ["agendaram", 40, 40],
      ["compareceram", 15, 50],
      ["vendas", 8, 8],
    ]);
    expect(m).toMatchObject({ resposta: 75, comparecimento: 50 });
    expect(meioDoFunil({ ...funil, contatos: 0 })).toBeNull();
    expect(meioDoFunil({ ...funil, compareceram: 2, faltaram: 1 })!.comparecimento).toBeNull();
  });
  it("vale o prazo escolhido e as taxas da empresa", () => {
    const e = { meses: 6, ticket: 100_000, taxaDosNovos: 5, taxaDosSumidos: 10 };
    expect(dinheiroParado(PARADOS, e)).toMatchObject({
      meses: 6,
      sumidos: 30,
      clientes: 10,
      receitaCents: 1_000_000,
    });
    expect(dinheiroParado(PARADOS, { ...e, meses: 5 })!.meses).toBe(3);
    expect(dinheiroParado(null, e)).toBeNull();
  });
  it("tempo de venda: o caso do meio, sem as vendas lançadas na hora", () => {
    const venda = (dias: number) => ({
      created_at: "2026-01-01T00:00:00Z",
      closed_at: new Date(Date.parse("2026-01-01T00:00:00Z") + dias * 86_400_000).toISOString(),
    });
    expect(diasDoMeio([5, 20, 30, 40, 300].map(venda))).toBe(30);
    expect(diasDoMeio([5, 20, 30].map(venda))).toBeNull();
    expect(diasDoMeio([0, 0, 0, 0, 0, 0, 5, 20, 30, 40, 300].map(venda))).toBeNull();
  });
});
