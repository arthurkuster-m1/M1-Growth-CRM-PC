import { describe, expect, it } from "vitest";

import type { SupabaseClient } from "@supabase/supabase-js";

import { AjusteRecusado } from "./ajustes-da-tarefa";
import { itemDaTrilhaExiste } from "./trilha";
import { criarTarefasDaTrilha, mesclarRespostas, respostasDoBanco } from "./trilha-guardado";

describe("respostas que vêm do banco", () => {
  it("descarta pergunta que não existe mais e valor que não vale", () => {
    const r = respostasDoBanco({
      A1: { valor: "Aurora", por: "agencia" },
      Z99: { valor: "fantasma" },
      C2: { valor: "padaria" },
      E3: { naoSei: true },
    });
    expect(r).toEqual({ A1: { valor: "Aurora", por: "agencia" }, E3: { naoSei: true } });
  });

  it("lixo vira mapa vazio", () => {
    expect(respostasDoBanco(null)).toEqual({});
    expect(respostasDoBanco([1, 2])).toEqual({});
    expect(respostasDoBanco("x")).toEqual({});
  });
});

describe("juntar respostas novas às atuais", () => {
  const atuais = { A1: { valor: "Aurora" }, C2: { valor: "clinica" } };

  it("soma e substitui sem perder o que já estava", () => {
    const m = mesclarRespostas(atuais, {
      A1: { valor: "Aurora Odonto" },
      C3: { valor: "crescendo" },
    });
    expect(m).toMatchObject({ ok: true });
    if (m.ok) {
      expect(m.respostas).toEqual({
        A1: { valor: "Aurora Odonto" },
        C2: { valor: "clinica" },
        C3: { valor: "crescendo" },
      });
      expect(m.ids.sort()).toEqual(["A1", "C3"]);
    }
  });

  it("null apaga a resposta", () => {
    const m = mesclarRespostas(atuais, { C2: null });
    expect(m.ok && m.respostas).toEqual({ A1: { valor: "Aurora" } });
  });

  it("ou grava tudo ou nada: uma inválida segura o lote inteiro", () => {
    const m = mesclarRespostas(atuais, {
      A1: { valor: "ok" },
      C2: { valor: "padaria" },
      Z1: { valor: "x" },
    });
    expect(m).toEqual({ ok: false, invalidas: ["C2", "Z1"] });
  });

  it("não aceita 'Não sei' numa obrigatória", () => {
    expect(mesclarRespostas({}, { D1: { naoSei: true } })).toEqual({
      ok: false,
      invalidas: ["D1"],
    });
  });
});

describe("itens da trilha", () => {
  it("reconhece ação e configuração que existem, e só elas", () => {
    expect(itemDaTrilhaExiste("F1.ON.01")).toBe(true);
    expect(itemDaTrilhaExiste("F1.ON.01.c1")).toBe(true);
    expect(itemDaTrilhaExiste("F1.ON.01.c99")).toBe(false);
    expect(itemDaTrilhaExiste("F9.XX.01")).toBe(false);
  });
});

describe("criar as tarefas com o que a pessoa ajustou", () => {
  const item = (acaoId: string, prazo: string | null) => ({
    acaoId,
    titulo: `Título ${acaoId}`,
    descricao: "O que fazer",
    prazo,
    lado: "agencia" as const,
    ritmo: null,
  });
  /** Um banco de mentira que só guarda o que recebeu. */
  function banco() {
    const gravado: Record<string, unknown> = {};
    const cliente = {
      from: (tabela: string) => ({
        insert: (linhas: unknown[]) => {
          gravado[tabela] = linhas;
          return {
            select: async () => ({ data: linhas.map((_, i) => ({ id: `t${i}` })), error: null }),
          };
        },
        upsert: async (linhas: unknown) => {
          gravado[tabela] = linhas;
          return { error: null };
        },
        select: () => ({
          eq: async () => ({
            data: [{ id: "p1", name: "Horas", type: "number", options: [], position: 1 }],
            error: null,
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    return { cliente, gravado };
  }
  const itens = [item("F1.ON.01", "2026-12-01"), item("F1.ON.02", "2026-12-02")];

  it("o ajuste vale por cima do catálogo, e todas as linhas têm as mesmas chaves", async () => {
    const { cliente, gravado } = banco();
    const criadas = await criarTarefasDaTrilha(cliente, "org", "eu", 1, "2026-12-01", itens, {
      "F1.ON.02": {
        title: "Outro nome",
        due_date: null,
        assigned_to: "ana",
        status: "in_progress",
        custom_fields: { p1: 3 },
      },
    });
    const [um, dois] = gravado.crm_tasks as Array<Record<string, unknown>>;
    expect(um).toMatchObject({ title: "Título F1.ON.01", status: "pending", assigned_to: null });
    expect(um!.due_date).toBeTruthy();
    expect(dois).toMatchObject({
      title: "Outro nome",
      due_date: null,
      assigned_to: "ana",
      status: "in_progress",
      custom_fields: { p1: 3 },
      organization_id: "org",
    });
    expect(Object.keys(um!)).toEqual(Object.keys(dois!));
    expect(Number(dois!.position)).toBeGreaterThan(Number(um!.position));
    expect(criadas.map((c) => c.acaoId)).toEqual(["F1.ON.01", "F1.ON.02"]);
    expect(gravado.guia_trilha_fases).toMatchObject({ fase: 1, iniciada_em: "2026-12-01" });
  });

  it("tarefa avulsa não grava o início da fase", async () => {
    const { cliente, gravado } = banco();
    await criarTarefasDaTrilha(cliente, "org", "eu", null, "2026-12-01", itens);
    expect(gravado.guia_trilha_fases).toBeUndefined();
  });

  it("propriedade com valor errado recusa antes de criar qualquer tarefa", async () => {
    const { cliente, gravado } = banco();
    await expect(
      criarTarefasDaTrilha(cliente, "org", "eu", 1, "2026-12-01", itens, {
        "F1.ON.01": { custom_fields: { p1: "três" } },
      }),
    ).rejects.toBeInstanceOf(AjusteRecusado);
    expect(gravado.crm_tasks).toBeUndefined();
  });
});
