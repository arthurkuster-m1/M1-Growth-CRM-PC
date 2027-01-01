import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./passos-feitos", () => ({ lerPassosFeitos: async () => new Set() }));
vi.mock("./medido-no-crm", async () => ({
  lerMedidoNoCrm: async () => (await import("./caminho")).NADA_MEDIDO,
}));

import { lerItensDoCronograma } from "@/lib/marketing/cronograma-leitura";

import {
  atualizarPeloGuia,
  compararCronograma,
  explicarTarefa,
  garantirTarefaDaLinha,
} from "./cronograma-do-plano-guardado";

type Linha = Record<string, unknown>;

/** Um banco de mentira que guarda de verdade: o bastante para repetir a atualização e ver se duplica. */
class Banco {
  tabelas: Record<string, Linha[]> = {};
  n = 0;
  from(nome: string) {
    const linhas = (this.tabelas[nome] ??= []);
    const filtros: Array<(l: Linha) => boolean> = [];
    let feito: (() => Linha[]) | null = null;
    const nova = (l: Linha): Linha => {
      this.n += 1;
      const x = { id: `00000000-0000-4000-8000-${String(this.n).padStart(12, "0")}`, ...l };
      linhas.push(x);
      return x;
    };
    const achar = () => linhas.filter((l) => filtros.every((f) => f(l)));
    const comTarefa = (l: Linha) =>
      nome === "guia_trilha_tarefas"
        ? { ...l, crm_tasks: this.tabelas.crm_tasks?.find((t) => t.id === l.task_id) ?? null }
        : l;
    const correr = () => ({ data: (feito ? feito() : achar()).map(comTarefa), error: null });
    const q: Record<string, unknown> = {
      eq: (k: string, v: unknown) => (filtros.push((l) => l[k] === v), q),
      in: (k: string, v: unknown[]) => (filtros.push((l) => v.includes(l[k])), q),
      not: (k: string) => (filtros.push((l) => l[k] != null), q),
      insert: (v: Linha | Linha[]) => {
        const criadas = [v].flat().map(nova);
        feito = () => criadas;
        return q;
      },
      upsert: (v: Linha | Linha[], o: { onConflict: string }) => {
        const chaves = o.onConflict.split(",");
        const r = [v].flat().map((x) => {
          const igual = linhas.find((l) => chaves.every((k) => l[k] === x[k]));
          return igual ? Object.assign(igual, x) : nova(x);
        });
        feito = () => r;
        return q;
      },
      update: (v: Linha) => {
        feito = () => achar().map((l) => Object.assign(l, v));
        return q;
      },
      maybeSingle: async () => ({ data: correr().data[0] ?? null, error: null }),
      single: async () => ({ data: correr().data[0] ?? null, error: null }),
      then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) =>
        Promise.resolve(correr()).then(f, g),
    };
    for (const m of ["select", "order", "limit", "gte", "lte", "is", "neq"]) q[m] = () => q;
    return q;
  }
}

const v = (valor: unknown) => ({ valor });
const RESPOSTAS = {
  C6: v("vende"),
  G0a: v(12),
  G0b: v(12),
  G0c: v(12),
  G6: v(50_000),
  K11: v(1_500_000),
  K9: v(100_000),
  D1: v(["whatsapp"]),
};
const ORG = "org-1";

describe("atualizar o cronograma pelo Guia", () => {
  let b: Banco;
  const db = () => b as never;
  const atualizar = async () => {
    const { comparacao } = await compararCronograma(db(), db(), ORG);
    const grupos = [...new Set(comparacao.criar.map((x) => x.grupoId))];
    return atualizarPeloGuia(db(), db(), { orgId: ORG, userId: "u", grupos });
  };
  const daOrg = (t: string) => b.tabelas[t]!.filter((l) => l.organization_id === ORG);

  beforeEach(() => {
    b = new Banco();
    b.tabelas = {
      guia_onboarding: [{ organization_id: ORG, respostas: RESPOSTAS }],
      marketing_cronograma_itens: [
        {
          id: "antiga",
          organization_id: ORG,
          acao: "Nome antigo",
          semana_inicio: 1,
          semana_fim: 1,
          status: "planejado",
          destaque: false,
          notas: "Quem: agência. No app: Ajustes. Guia F1.ON.01",
          fase: "Estruturação",
          arquivado: false,
          ordem: 1,
          guia_acao_id: null,
          task_id: null,
        },
        {
          id: "minha",
          organization_id: ORG,
          acao: "Reunião com a diretoria",
          semana_inicio: 2,
          semana_fim: 2,
          status: "planejado",
          destaque: false,
          notas: "Levar o contrato",
          fase: "",
          arquivado: false,
          ordem: 2,
          guia_acao_id: null,
          task_id: null,
        },
        {
          id: "de-outra",
          organization_id: "org-2",
          acao: "Outra empresa",
          guia_acao_id: "F1.ON.01",
        },
      ],
    };
  });

  it("toda linha fica ligada a uma tarefa com prazo, e nada é apagado", async () => {
    const r = await atualizar();
    expect(r.entraram).toBeGreaterThan(5);
    const itens = daOrg("marketing_cronograma_itens");
    const tarefas = daOrg("crm_tasks");
    expect(itens.map((i) => i.id)).toEqual(expect.arrayContaining(["antiga", "minha"]));
    for (const i of itens.filter((x) => !x.arquivado)) {
      const t = tarefas.find((x) => x.id === i.task_id);
      expect(t, String(i.acao)).toBeTruthy();
      expect(t!.due_date, String(i.acao)).toBeTruthy();
      expect(["agencia", "cliente"]).toContain(t!.cronograma_lado);
    }
    expect(new Set(itens.map((i) => i.task_id)).size).toBe(itens.length);
    const minha = itens.find((i) => i.id === "minha")!;
    expect(minha).toMatchObject({ acao: "Reunião com a diretoria", notas: "Levar o contrato" });
  });

  it("repetir não duplica nem acha novidade", async () => {
    await atualizar();
    const antes = [daOrg("marketing_cronograma_itens").length, daOrg("crm_tasks").length];
    const s = await compararCronograma(db(), db(), ORG);
    expect([s.comparacao, s.metas]).toEqual([
      { criar: [], mudar: [], sair: [], semTarefa: [] },
      [],
    ]);
    await atualizar();
    expect([daOrg("marketing_cronograma_itens").length, daOrg("crm_tasks").length]).toEqual(antes);
  });

  it("não encosta na outra empresa", async () => {
    await atualizar();
    expect(b.tabelas.marketing_cronograma_itens!.find((i) => i.id === "de-outra")).toEqual({
      id: "de-outra",
      organization_id: "org-2",
      acao: "Outra empresa",
      guia_acao_id: "F1.ON.01",
    });
  });

  it("guarda as metas do Guia em reais, uma vez cada", async () => {
    await atualizar();
    const metas = daOrg("marketing_cronograma_metas");
    expect(metas.find((m) => m.guia_meta === "faturamento")).toMatchObject({ valor_alvo: 15_000 });
    expect(new Set(metas.map((m) => m.guia_meta)).size).toBe(metas.length);
  });

  it("a tarefa concluída em Tarefas aparece concluída na linha", async () => {
    await atualizar();
    const t = daOrg("crm_tasks")[0]!;
    t.status = "done";
    t.title = "Renomeada em Tarefas";
    const config = { data_inicio: String(daOrg("marketing_cronograma_config")[0]!.data_inicio) };
    const { itens } = await lerItensDoCronograma(db(), ORG, config);
    expect(itens.find((i) => i.task_id === t.id)).toMatchObject({
      acao: "Renomeada em Tarefas",
      status: "concluido",
    });
  });

  it("explica a tarefa que veio do Guia, e só ela", async () => {
    await atualizar();
    const itens = daOrg("marketing_cronograma_itens");
    const doGuia = itens.find((i) => i.guia_acao_id && !i.arquivado)!;
    const e = await explicarTarefa(db(), ORG, { tarefa: String(doGuia.task_id) });
    expect(e?.acao ?? e?.caminho).toBeTruthy();
    const minha = itens.find((i) => i.id === "minha")!;
    expect(await explicarTarefa(db(), ORG, { tarefa: String(minha.task_id) })).toBeNull();
  });

  it("criar a tarefa de uma linha duas vezes devolve a mesma", async () => {
    const pedir = () => garantirTarefaDaLinha(db(), { orgId: ORG, userId: "u", itemId: "minha" });
    const id = await pedir();
    expect(id).toBeTruthy();
    expect(await pedir()).toBe(id);
    expect(daOrg("crm_tasks")).toHaveLength(1);
    expect(
      await garantirTarefaDaLinha(db(), { orgId: ORG, userId: "u", itemId: "de-outra" }),
    ).toBeNull();
  });
});
