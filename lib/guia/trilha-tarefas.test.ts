import { describe, expect, it } from "vitest";

import { acaoPorId } from "./trilha";
import { configuracoesQueValem, type ContextoDaTrilha } from "./trilha-calculos";
import { DIAS_DO_RITMO, previsaoDaFase, tarefaParaCriar } from "./trilha-tarefas";

const ctx: ContextoDaTrilha = {
  tipo: "completa",
  motores: ["pago"],
  fechamento: ["reuniao"],
  temTime: true,
};
const nenhuma: ReadonlySet<string> = new Set();

describe("a previsão das tarefas da fase", () => {
  it("a Fase 1 gera tarefa de tudo o que tem data, com prazo contado do início", () => {
    const p = previsaoDaFase(1, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    expect(p.criar.length).toBeGreaterThan(25);
    const funil = p.criar.find((t) => t.acaoId === "F1.ON.03")!;
    expect(funil.prazo).toBe("2026-12-01");
    expect(funil.titulo).toBe("Mapear o funil atual e a estratégia de vendas");
    const crm = p.criar.find((t) => t.acaoId === "F1.VE.04")!;
    expect(crm.prazo).toBe("2026-12-14");
  });

  it("a ação opcional (validar a oferta) não gera tarefa sem ser ligada", () => {
    const p = previsaoDaFase(1, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    expect(p.criar.some((t) => t.acaoId === "F1.PO.09")).toBe(false);
  });

  it("o que já tem tarefa não duplica e é contado à parte", () => {
    const sem = previsaoDaFase(1, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    const com = previsaoDaFase(
      1,
      ctx,
      "2026-12-01",
      nenhuma,
      nenhuma,
      new Set(["F1.ON.03", "F1.ON.04"]),
    );
    expect(com.criar).toHaveLength(sem.criar.length - 2);
    expect(com.jaTemTarefa).toBe(2);
    expect(com.criar.some((t) => t.acaoId === "F1.ON.03")).toBe(false);
  });

  it("o que já está pronto (marcado ou detectado) não gera tarefa", () => {
    const p = previsaoDaFase(
      1,
      ctx,
      "2026-12-01",
      new Set(["F1.ON.07"]),
      new Set(["P10"]),
      nenhuma,
    );
    expect(p.criar.some((t) => t.acaoId === "F1.ON.07")).toBe(false);
    expect(p.criar.some((t) => t.acaoId === "F1.ON.03")).toBe(false); // passo P10 detectado
  });

  it("'somente' limita às ações escolhidas na tela", () => {
    const p = previsaoDaFase(
      1,
      ctx,
      "2026-12-01",
      nenhuma,
      nenhuma,
      nenhuma,
      new Set(["F1.ON.03", "F1.ON.04"]),
    );
    expect(p.criar.map((t) => t.acaoId)).toEqual(["F1.ON.03", "F1.ON.04"]);
  });

  it("ação 'quando houver demanda' não gera tarefa e é contada", () => {
    const p = previsaoDaFase(3, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    expect(p.semData.length).toBeGreaterThan(3);
    expect(p.criar.some((t) => t.acaoId === "F3.GT.07")).toBe(false);
  });

  it("só gera as ações dos motores ligados", () => {
    const so = previsaoDaFase(2, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma).criar.map(
      (t) => t.acaoId,
    );
    expect(so).toContain("F2.MO.10");
    expect(so).not.toContain("F2.MO.30");
  });
});

describe("cada tarefa", () => {
  it("o que se repete gera a primeira vez, vencendo no fim do primeiro período, e avisa o ritmo", () => {
    const p = previsaoDaFase(2, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    const semanal = p.criar.find((t) => t.acaoId === "F2.VE.01")!;
    expect(semanal.ritmo).toBe("semanal");
    expect(semanal.prazo).toBe("2026-12-08");
    expect(semanal.descricao).toMatch(/se repete toda semana/);
    const mensal = p.criar.find((t) => t.acaoId === "F2.VE.06")!;
    expect(mensal.prazo).toBe("2026-12-31");
  });

  it("os ritmos têm duração crescente", () => {
    const v = [
      DIAS_DO_RITMO.semanal,
      DIAS_DO_RITMO.quinzenal,
      DIAS_DO_RITMO.mensal,
      DIAS_DO_RITMO.trimestral,
      DIAS_DO_RITMO.semestral,
    ];
    expect([...v].sort((a, b) => a - b)).toEqual(v);
  });

  it("a descrição traz onde fazer, a checklist das configurações e o id da ação", () => {
    const p = previsaoDaFase(1, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    const t = p.criar.find((x) => x.acaoId === "F1.VE.01")!;
    expect(t.descricao).toContain("Fase 1 · Estruturação · Vendas");
    expect(t.descricao).toContain(`Onde fazer: ${acaoPorId("F1.VE.01")!.onde}`);
    expect(t.descricao).toContain("☐ Google Agenda conectado");
    expect(t.descricao).not.toContain("pagamento"); // cliente fecha por reunião, não por checkout
    expect(t.descricao).toContain("Ação F1.VE.01 da trilha do Guia.");
    expect(configuracoesQueValem(acaoPorId("F1.VE.01")!, ctx).length).toBeGreaterThan(5);
  });

  it("o lado vem de quem faz; 'agência e cliente' fica sem lado", () => {
    const p = previsaoDaFase(1, ctx, "2026-12-01", nenhuma, nenhuma, nenhuma);
    expect(p.criar.find((t) => t.acaoId === "F1.ON.03")!.lado).toBe("agencia");
    expect(p.criar.find((t) => t.acaoId === "F1.ON.06")!.lado).toBe("cliente");
    expect(p.criar.find((t) => t.acaoId === "F1.ON.05")!.lado).toBeNull();
  });

  it("o título nunca passa de 255 caracteres", () => {
    const t = tarefaParaCriar(
      {
        acaoId: "F1.ON.01",
        titulo: "x".repeat(400),
        quem: "agencia",
        area: "onboarding",
        prazo: "2026-12-01",
        recorrencia: null,
        checklist: [],
      },
      1,
    )!;
    expect(t.titulo).toHaveLength(255);
  });

  it("sem prazo e sem recorrência nasce sem data", () => {
    expect(
      tarefaParaCriar(
        {
          acaoId: "F3.GT.07",
          titulo: "x",
          quem: "ambos",
          area: "gestao",
          prazo: null,
          recorrencia: null,
          checklist: [],
        },
        3,
      ),
    ).toMatchObject({ prazo: null, ritmo: null });
  });
});

describe("previsão sob demanda e avulsa", () => {
  const ctx = {
    tipo: "completa",
    motores: ["pago"],
    fechamento: ["reuniao"],
    temTime: true,
  } as const;
  const nada: ReadonlySet<string> = new Set();

  it("a ação sem data só entra em criar quando a pessoa a escolhe", () => {
    const solta = previsaoDaFase(3, ctx, "2026-12-01", nada, nada, nada).semData[0]!;
    const p = previsaoDaFase(3, ctx, "2026-12-01", nada, nada, nada, new Set([solta.acaoId]));
    expect(p.criar.map((c) => c.acaoId)).toEqual([solta.acaoId]);
    expect(p.criar[0]!.prazo).toBeNull();
  });

  it("ação já pronta só gera tarefa quando pedida avulsa", () => {
    const pronta = new Set(["F1.ON.07"]);
    const so = new Set(["F1.ON.07"]);
    expect(previsaoDaFase(1, ctx, "2026-12-01", pronta, nada, nada, so).criar).toHaveLength(0);
    expect(previsaoDaFase(1, ctx, "2026-12-01", pronta, nada, nada, so, true).criar).toHaveLength(
      1,
    );
  });
});
