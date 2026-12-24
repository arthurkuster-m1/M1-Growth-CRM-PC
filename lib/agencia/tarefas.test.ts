import { describe, expect, it } from "vitest";

import type { Tarefa } from "@/lib/tarefas/tipos";

import { agrupar, contar, faixaDaTarefa, filtrar, ordenar } from "./tarefas";

const FUSO = "America/Sao_Paulo";
const HOJE = "2026-12-24";
let n = 0;
const tarefa = (extra: Partial<Tarefa> = {}): Tarefa => ({
  id: `t${++n}`,
  organization_id: "a",
  title: "Tarefa",
  description: null,
  due_date: null,
  priority: "medium",
  status: "pending",
  lead_id: null,
  contact_id: null,
  assigned_to: null,
  created_by: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...extra,
});

describe("faixaDaTarefa", () => {
  it.each([
    ["2026-12-23T12:00:00Z", "atrasadas"],
    ["2026-12-24T12:00:00Z", "hoje"], // 9h de hoje: o dia ainda vale, mesmo de tarde
    ["2026-12-25T02:00:00Z", "hoje"], // 23h de hoje em São Paulo, já amanhã em UTC
    ["2026-12-25T15:00:00Z", "amanha"],
    ["2026-12-31T15:00:00Z", "semana"],
    ["2027-01-01T15:00:00Z", "depois"],
    [null, "sem_prazo"],
  ])("%s → %s", (due_date, faixa) => {
    expect(faixaDaTarefa(tarefa({ due_date }), HOJE, FUSO)).toBe(faixa);
  });
  it("encerrada nunca é atrasada", () => {
    const t = tarefa({ due_date: "2026-01-01T12:00:00Z", status: "done" });
    expect(faixaDaTarefa(t, HOJE, FUSO)).toBe("encerradas");
  });
});

describe("filtrar", () => {
  const nomes: Record<string, string> = { a: "Clínica Pão", b: "Ótica" };
  const lista = [
    tarefa({ title: "Gravar vídeo", assigned_to: "eu" }),
    tarefa({ title: "Relatório", organization_id: "b", assigned_to: "ana" }),
    tarefa({ title: "Pago", organization_id: "b", status: "done" }),
  ];
  const base = { busca: "", clientes: [], responsavel: "todas", situacao: "abertas" } as const;
  const titulos = (f: Partial<Parameters<typeof filtrar>[1]>) =>
    filtrar(lista, { ...base, ...f }, (id) => nomes[id]!).map((t) => t.title);

  it("junta os clientes e esconde as encerradas", () => {
    expect(titulos({})).toEqual(["Gravar vídeo", "Relatório"]);
  });
  it("busca sem acento, inclusive pelo nome do cliente", () => {
    expect(titulos({ busca: "relatorio" })).toEqual(["Relatório"]);
    expect(titulos({ busca: "pao" })).toEqual(["Gravar vídeo"]);
  });
  it("por cliente, por pessoa, sem dono e por situação", () => {
    expect(titulos({ clientes: ["b"] })).toEqual(["Relatório"]);
    expect(titulos({ responsavel: "eu" })).toEqual(["Gravar vídeo"]);
    expect(titulos({ responsavel: "ninguem", situacao: "todas" })).toEqual(["Pago"]);
    expect(titulos({ situacao: "encerradas" })).toEqual(["Pago"]);
  });
});

describe("agrupar e contar", () => {
  const ctx = {
    hoje: HOJE,
    fuso: FUSO,
    clientes: [
      { id: "b", name: "Ótica", cor: "#000000", membro: true },
      { id: "a", name: "Clínica", cor: "#ffffff", membro: true },
    ],
    pessoas: [{ id: "ana", nome: "Ana" }],
  };
  const lista = [
    tarefa({ title: "sem prazo" }),
    tarefa({ title: "de quem saiu", assigned_to: "saiu", due_date: "2026-12-24T15:00:00Z" }),
    tarefa({
      title: "urgente",
      organization_id: "b",
      assigned_to: "ana",
      priority: "urgent",
      due_date: "2026-12-24T15:00:00Z",
    }),
  ];
  const forma = (por: Parameters<typeof agrupar>[1]) =>
    agrupar(lista, por, ctx).map((g) => [g.titulo, g.tarefas.map((t) => t.title)]);

  it("por prazo, sem grupo vazio e com a urgente antes no mesmo horário", () => {
    expect(forma("prazo")).toEqual([
      ["Hoje", ["urgente", "de quem saiu"]],
      ["Sem prazo", ["sem prazo"]],
    ]);
  });
  it("por cliente segue a ordem escolhida dos clientes", () => {
    expect(forma("cliente").map(([t]) => t)).toEqual(["Ótica", "Clínica"]);
  });
  it("nenhuma tarefa some ao agrupar por pessoa, nem a de quem saiu", () => {
    expect(forma("responsavel")).toEqual([
      ["Ana", ["urgente"]],
      ["Ex-membro", ["de quem saiu"]],
      ["Sem responsável", ["sem prazo"]],
    ]);
  });
  it("conta só as abertas", () => {
    expect(contar([...lista, tarefa({ status: "done" })], HOJE, FUSO)).toEqual({
      atrasadas: 0,
      hoje: 2,
      semana: 0,
      abertas: 3,
    });
  });
  it("encerradas vão para o fim, a mais recente antes", () => {
    const r = ordenar([
      tarefa({ title: "velha", status: "done", updated_at: "2026-12-01T00:00:00Z" }),
      tarefa({ title: "nova", status: "done", updated_at: "2026-12-20T00:00:00Z" }),
      tarefa({ title: "aberta" }),
    ]);
    expect(r.map((t) => t.title)).toEqual(["aberta", "nova", "velha"]);
  });
});
