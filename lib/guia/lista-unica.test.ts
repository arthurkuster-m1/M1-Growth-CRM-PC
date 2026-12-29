import { describe, expect, it } from "vitest";

import { calcularCaminho } from "./caminho";
import {
  MESMA_COISA,
  contextoDoGuia,
  ehDoCaminho,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  porArea,
  progressoDe,
  type PedidoDaLista,
} from "./lista-unica";
import type { RespostasDaFase0 } from "./onboarding";
import { etapaDoPreparo } from "./preparo";
import { ACOES, acaoPorId } from "./trilha";
import { acaoVale, comTarefasLigadas } from "./trilha-calculos";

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
const IDEIA: RespostasDaFase0 = { C6: v("ideia") };

function pedido(
  r: RespostasDaFase0,
  tarefas: PedidoDaLista["tarefas"] = {},
  feitas: string[] = [],
) {
  const caminho = calcularCaminho(r);
  const ligadas = Object.fromEntries(
    Object.entries(tarefas).map(([id, t]) => [id, { ...t, prazo: null }]),
  );
  return {
    caminho,
    ctx: comTarefasLigadas(contextoDoGuia(r, [], caminho), ligadas),
    feitas: new Set(feitas),
    passosFeitos: new Set<string>(),
    tarefas,
  } satisfies PedidoDaLista;
}
const feita = { taskId: "t", status: "done" };
const aberta = { taskId: "t", status: "in_progress" };

describe("listaUnica", () => {
  it("o mapa só aponta para ações que existem, e cada ação tem uma gêmea só", () => {
    for (const [ca, acao] of Object.entries(MESMA_COISA)) {
      expect(ehDoCaminho(ca)).toBe(true);
      expect(acaoPorId(acao), acao).toBeTruthy();
    }
    expect(new Set(Object.values(MESMA_COISA)).size).toBe(Object.keys(MESMA_COISA).length);
  });

  it.each([
    ["quem vende", VENDE],
    ["quem está na ideia", IDEIA],
  ])("%s: nenhuma linha se repete e nenhuma tarefa some", (_, r) => {
    const p = pedido(r);
    const itens = listaUnica(p);
    const ids = itens.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of p.caminho.tarefas) expect(ids, t.id).toContain(t.id);
    // toda ação que vale está lá: ela mesma ou no lugar dela
    const cobertas = new Set(itens.flatMap((i) => (i.acao ? [i.acao.id] : [])));
    for (const x of ACOES.filter((a) => acaoVale(a, p.ctx))) expect(cobertas, x.id).toContain(x.id);
    // e a mesma coisa não aparece duas vezes
    for (const i of itens.filter((x) => x.caminho && x.acao)) expect(ids).not.toContain(i.acao!.id);
    // toda linha tem lugar na tela da fase dela
    for (const fase of [1, 2, 3] as const) {
      const daFase = itens.filter((i) => i.fase === fase);
      expect(porArea(daFase, fase).flatMap((a) => a.itens)).toHaveLength(daFase.length);
    }
    expect(porArea(itens).flatMap((a) => a.itens)).toHaveLength(itens.length);
  });

  it("se a ação já está feita ou já virou tarefa, é ela que fica, e não uma gêmea nova", () => {
    const base = pedido(VENDE);
    const par = listaUnica(base).find((i) => i.caminho && i.acao)!;
    for (const p of [
      pedido(VENDE, { [par.acao!.id]: aberta }),
      pedido(VENDE, {}, [par.acao!.id]),
    ]) {
      const ids = listaUnica(p).map((i) => i.id);
      expect(ids).toContain(par.acao!.id);
      expect(ids).not.toContain(par.id);
    }
  });

  it("se as duas já viraram tarefa, as duas aparecem", () => {
    const par = listaUnica(pedido(VENDE)).find((i) => i.caminho && i.acao)!;
    const p = pedido(VENDE, { [par.id]: aberta, [par.acao!.id]: aberta });
    const ids = listaUnica(p).map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([par.id, par.acao!.id]));
  });

  it("a tarefa do caminho concluída conta a ação como feita, mesmo quando o foco muda", () => {
    const par = listaUnica(pedido(VENDE)).find(
      (i) => i.caminho && i.acao && !pedido(IDEIA).caminho.tarefas.some((t) => t.id === i.id),
    )!;
    const depois = listaUnica(pedido(IDEIA, { [par.id]: feita }));
    const linha = depois.find((i) => i.id === par.acao!.id);
    if (linha) expect(linha.estado).toBe("concluida");
    expect(depois.map((i) => i.id)).not.toContain(par.id);
  });

  it("segue a ordem que a pessoa deu", () => {
    const p = pedido(VENDE);
    const ultima = listaUnica(p).at(-1)!.id;
    expect(listaUnica({ ...p, ordem: { [ultima]: -1 } })[0]!.id).toBe(ultima);
  });

  it("sem respostas, é a lista das fases", () => {
    const itens = listaUnica({ ...pedido(IDEIA), caminho: null });
    expect(itens.every((i) => !i.caminho && i.acao)).toBe(true);
  });
});

describe("contextoDoGuia: de onde vêm os contatos", () => {
  it("sem motor ligado, segue as fontes do plano: sem verba, nada de anúncio", () => {
    const { K9: _verba, ...semVerba } = VENDE;
    expect(contextoDoGuia(VENDE, [], calcularCaminho(VENDE)).motores).toContain("pago");
    expect(contextoDoGuia(semVerba, [], calcularCaminho(semVerba)).motores).not.toContain("pago");
  });
  it("o que a agência ligou vence", () => {
    expect(contextoDoGuia(VENDE, ["fria"], calcularCaminho(VENDE)).motores).toEqual(["fria"]);
  });
});

describe("fazerAgora", () => {
  it("traz o preparo, as do caminho, o que está em andamento e poucas próximas da fase", () => {
    const p = pedido(VENDE, { "F3.GE.01": aberta });
    const itens = listaUnica(p);
    const agora = fazerAgora(itens, p);
    const ids = agora.map((i) => i.id);
    for (const t of p.caminho.tarefas) expect(ids).toContain(t.id);
    if (acaoPorId("F3.GE.01")) expect(ids).toContain("F3.GE.01");
    // O onboarding, os estudos e a oferta abrem a lista, inteiros e na ordem; depois, as do caminho.
    const preparo = agora.filter((i) => etapaDoPreparo(i.id));
    expect(agora.slice(0, preparo.length)).toEqual(preparo);
    expect(preparo.map((i) => i.id)).toEqual(
      expect.arrayContaining(["F1.ON.01", "F1.ON.07", "F1.PO.03", "F1.PO.06"]),
    );
    const resto = agora.slice(preparo.length);
    const doPlano = resto.filter((i) => i.caminho).length;
    expect(resto.slice(0, doPlano).every((i) => i.caminho)).toBe(true);
    const outras = resto.filter((i) => !i.caminho && i.estado === "nao_iniciada");
    expect(outras.length).toBeGreaterThan(0);
    expect(outras.length).toBeLessThanOrEqual(5);
    expect(outras.every((i) => i.fase === faseEmCurso(itens))).toBe(true);
  });
});

describe("progresso", () => {
  it("o que o contrato não cobre não atrasa a fase", () => {
    const [um] = listaUnica(pedido(VENDE));
    const pronta = { ...um!, estado: "concluida" as const, fora: false };
    const deFora = { ...um!, estado: "nao_iniciada" as const, fora: true };
    expect(progressoDe([pronta, deFora])).toEqual({ total: 1, concluidas: 1, pct: 100 });
    expect(
      faseEmCurso([
        { ...deFora, fase: 1 },
        { ...pronta, estado: "nao_iniciada", fase: 2 },
      ]),
    ).toBe(2);
    expect(progressoDe([])).toEqual({ total: 0, concluidas: 0, pct: 0 });
  });
});
