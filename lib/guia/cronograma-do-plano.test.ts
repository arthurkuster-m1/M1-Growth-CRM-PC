import { describe, expect, it } from "vitest";

import type { ItemDoCronograma, MetaDoCronograma } from "@/lib/marketing/cronograma";
import {
  acaoDoGuia,
  comATarefa,
  compararComOGuia,
  datasDepoisDeMover,
  juntarMetas,
  notasDaPessoa,
  type PlanoParaOCronograma,
} from "@/lib/marketing/cronograma-do-guia";

import { NADA_MEDIDO } from "./caminho";
import {
  lerPlanoDoGuia,
  metasDoGuia,
  tarefaDoGuia,
  type EntradaDoPlano,
} from "./cronograma-do-plano";
import type { RespostasDaFase0 } from "./onboarding";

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
};
const entrada = (p: Partial<EntradaDoPlano> = {}): EntradaDoPlano => ({
  respostas: VENDE,
  feitas: [],
  passosFeitos: new Set(),
  tarefas: {},
  motores: [],
  medido: NADA_MEDIDO,
  ...p,
});
const item = (p: Partial<ItemDoCronograma>): ItemDoCronograma => ({
  id: "i1",
  acao: "Ação",
  semana_inicio: 1,
  semana_fim: 1,
  status: "planejado",
  destaque: false,
  notas: "",
  fase: "",
  arquivado: false,
  ordem: 10,
  ...p,
});

describe("lerPlanoDoGuia", () => {
  const { plano, itens } = lerPlanoDoGuia(entrada());
  const linhas = plano.grupos.flatMap((g) => g.linhas);

  it("cada tarefa entra uma vez só, em semanas válidas", () => {
    expect(linhas.length).toBeGreaterThan(10);
    expect(new Set(linhas.map((l) => l.acaoId)).size).toBe(linhas.length);
    for (const l of linhas) {
      expect(Number.isInteger(l.semanaInicio), l.acaoId).toBe(true);
      expect(l.semanaInicio, l.acaoId).toBeGreaterThanOrEqual(1);
      expect(l.semanaFim, l.acaoId).toBeGreaterThanOrEqual(l.semanaInicio);
    }
  });

  it("o foco da semana é o primeiro grupo e as fases vêm depois do plano", () => {
    expect(plano.grupos[0]!.doPlano).toBe(true);
    expect(plano.grupos[0]!.linhas.some((l) => l.semanaInicio === 1)).toBe(true);
    const primeiraFase = plano.grupos.findIndex((g) => !g.doPlano);
    expect(primeiraFase).toBeGreaterThan(0);
    expect(plano.grupos.slice(primeiraFase).every((g) => !g.doPlano)).toBe(true);
  });

  it("não traz o que está fora do contrato nem o que foi recolhido", () => {
    const foraDaTela = new Set(
      itens.filter((i) => i.fora || i.recolhida !== null).map((i) => i.id),
    );
    expect(linhas.filter((l) => foraDaTela.has(l.acaoId))).toEqual([]);
  });

  it("toda linha tem uma tarefa para criar", () => {
    const lido = lerPlanoDoGuia(entrada());
    for (const l of linhas)
      expect(tarefaDoGuia(lido, l.acaoId, "2027-01-03", new Set(), new Set())?.titulo).toBeTruthy();
  });

  it("a tarefa pronta chega como concluída", () => {
    const id = linhas.find((l) => !l.concluida)!.acaoId;
    const depois = lerPlanoDoGuia(
      entrada({ tarefas: { [id]: { taskId: "t", status: "done", prazo: null } } as never }),
    ).plano.grupos.flatMap((g) => g.linhas);
    expect(depois.find((l) => l.acaoId === id)?.concluida).toBe(true);
  });
});

describe("compararComOGuia", () => {
  const linha = (acaoId: string, p = {}) => ({
    acaoId,
    gemea: null,
    titulo: acaoId,
    semanaInicio: 1,
    semanaFim: 1,
    concluida: false,
    ...p,
  });
  const plano: PlanoParaOCronograma = {
    grupos: [
      {
        id: "g",
        nome: "Etapa",
        doPlano: true,
        linhas: [linha("F1.ON.01"), linha("F1.ON.02", { concluida: true })],
      },
    ],
    noGuia: ["F1.ON.01", "F1.ON.02", "F1.ON.03"],
  };

  it("cronograma vazio: entra só o que falta fazer", () => {
    const c = compararComOGuia(plano, []);
    expect(c.criar.map((x) => x.acaoId)).toEqual(["F1.ON.01"]);
  });

  it("reconhece a linha do rascunho antigo pelas notas e não a duplica", () => {
    const notas = "Quem: agência. No app: Ajustes. Guia F1.ON.01";
    const c = compararComOGuia(plano, [item({ notas })]);
    expect(c.criar).toEqual([]);
    expect(c.mudar).toMatchObject([{ id: "i1", motivo: "reencaixa" }]);
    expect(notasDaPessoa(notas)).toBe("");
    expect(notasDaPessoa("Falar com a Ana")).toBe("Falar com a Ana");
  });

  it("o que saiu do Guia só é arquivado se ninguém começou", () => {
    const fora = (id: string, status: ItemDoCronograma["status"]) =>
      item({ id, status, guia_acao_id: "F2.CA.99" });
    const c = compararComOGuia(plano, [fora("a", "planejado"), fora("b", "andamento")]);
    expect(c.sair.map((x) => x.id)).toEqual(["a"]);
  });

  it("a linha criada à mão nunca sai; só ganha a tarefa dela", () => {
    const c = compararComOGuia(plano, [item({ id: "m", acao: "Minha" })]);
    expect(c.sair).toEqual([]);
    expect(c.semTarefa).toEqual([{ id: "m", acao: "Minha" }]);
  });

  it("depois de atualizar, não sobra nada para mudar", () => {
    const c = compararComOGuia(plano, [
      item({ id: "a", guia_acao_id: "F1.ON.01", task_id: "t1" }),
      item({ id: "b", guia_acao_id: "F1.ON.02", status: "concluido" }),
    ]);
    expect([c.criar, c.mudar, c.sair, c.semTarefa]).toEqual([[], [], [], []]);
  });
});

describe("a linha e a tarefa", () => {
  const config = { data_inicio: "2027-01-03" };
  const tarefa = {
    id: "t",
    title: "Título da tarefa",
    status: "in_progress",
    start_date: "2027-01-11T12:00:00-03:00",
    due_date: "2027-01-22T12:00:00-03:00",
  };

  it("lê título, situação e semanas da tarefa", () => {
    expect(comATarefa(item({}), tarefa, config)).toMatchObject({
      acao: "Título da tarefa",
      status: "andamento",
      semana_inicio: 2,
      semana_fim: 3,
      task_id: "t",
    });
  });

  it("tarefa cancelada ou apagada: a linha vale por si", () => {
    const i = item({ task_id: "t" });
    expect(comATarefa(i, { ...tarefa, status: "cancelled" }, config).task_id).toBeNull();
    expect(comATarefa(i, undefined, config)).toMatchObject({ acao: "Ação", task_id: null });
  });

  it("arrastar a barra leva as datas da tarefa, no mesmo dia da semana", () => {
    const r = datasDepoisDeMover(
      tarefa,
      { semana_inicio: 2, semana_fim: 3 },
      { semana_inicio: 3, semana_fim: 4 },
      "2027-01-03",
    );
    expect(r.start_date.slice(0, 10)).toBe("2027-01-18");
    expect(r.due_date.slice(0, 10)).toBe("2027-01-29");
  });

  it("acha a ação pela coluna e, sem ela, pelas notas", () => {
    expect(acaoDoGuia({ guia_acao_id: "F1.ON.01", notas: "" })).toBe("F1.ON.01");
    expect(acaoDoGuia({ notas: "Guia F2.CA.06" })).toBe("F2.CA.06");
    expect(acaoDoGuia({ notas: "Falar do Guia" })).toBeNull();
  });
});

describe("metas do Guia", () => {
  const metas = metasDoGuia(VENDE);
  const por = (k: string) => metas.find((m) => m.guia_meta === k);

  it("vêm em reais e inteiras onde são pessoas", () => {
    expect(por("faturamento")?.valor_alvo).toBe(15_000);
    for (const k of ["vendas", "leads"]) {
      const n = por(k)?.valor_alvo;
      if (n != null) expect(Number.isInteger(n)).toBe(true);
    }
    expect(metasDoGuia({})).toEqual([]);
  });

  const guardada = (p: Partial<MetaDoCronograma>): MetaDoCronograma => ({
    ...por("faturamento")!,
    id: "m1",
    ordem: 1,
    ...p,
  });

  it("a guardada segue o Guia até alguém trocar o valor", () => {
    const segue = juntarMetas([guardada({ valor_alvo: 1 })], metas, false);
    expect(segue[0]!.valor_alvo).toBe(15_000);
    const manual = juntarMetas([guardada({ valor_alvo: 1, alvo_manual: true })], metas, false);
    expect(manual[0]).toMatchObject({ valor_alvo: 1, valor_do_guia: 15_000 });
  });

  it("não repete a meta criada à mão que mede a mesma coisa", () => {
    const r = juntarMetas([guardada({ guia_meta: null, valor_alvo: 9 })], metas, true);
    expect(r.filter((m) => m.fonte === "faturamento")).toHaveLength(1);
    expect(r.find((m) => m.id === "m1")!.valor_alvo).toBe(9);
  });

  it("as que ninguém guardou só aparecem para a agência", () => {
    expect(juntarMetas([], metas, false)).toEqual([]);
    expect(juntarMetas([], metas, true).every((m) => m.so_agencia)).toBe(true);
  });
});
