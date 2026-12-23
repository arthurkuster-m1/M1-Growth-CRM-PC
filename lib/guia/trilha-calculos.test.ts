import { describe, expect, it } from "vitest";

import {
  acaoVale,
  acoesQueValem,
  areasComAcoes,
  comMotoresLigados,
  comTarefasLigadas,
  configuracoesQueValem,
  contextoDoPerfil,
  estadoDaAcao,
  faseAtual,
  progressoDaFase,
  proximasAcoes,
  somarDias,
  tarefasDaFase,
  trilhaDaRegularidade,
  vendasMinimasPorMes,
  type ContextoDaTrilha,
} from "./trilha-calculos";
import { acaoPorId } from "./trilha";

const base: ContextoDaTrilha = {
  tipo: "completa",
  motores: ["pago"],
  fechamento: ["reuniao"],
  temTime: true,
};
const nenhuma: ReadonlySet<string> = new Set();

/** Tudo pronto: marca à mão o que é manual e dá como detectado o que o app lê sozinho. */
function tudoPronto(fase: 1 | 2 | 3) {
  const feitas = new Set<string>();
  const passos = new Set<string>();
  for (const x of acoesQueValem(fase, base)) {
    feitas.add(x.id);
    if (x.passo) passos.add(x.passo);
    for (const c of configuracoesQueValem(x, base)) {
      feitas.add(c.id);
      if (c.passo) passos.add(c.passo);
    }
  }
  return { feitas, passos };
}

describe("G0: já vende com regularidade?", () => {
  it("o mínimo de vendas por mês cai quando o ticket sobe", () => {
    expect(vendasMinimasPorMes(30_000)).toBe(10); // R$ 300
    expect(vendasMinimasPorMes(50_000)).toBe(10); // R$ 500 ainda é a faixa de baixo
    expect(vendasMinimasPorMes(50_001)).toBe(6);
    expect(vendasMinimasPorMes(300_000)).toBe(6); // R$ 3 mil
    expect(vendasMinimasPorMes(300_001)).toBe(3);
    expect(vendasMinimasPorMes(1_000_000)).toBe(3); // R$ 10 mil
    expect(vendasMinimasPorMes(1_000_001)).toBe(2);
  });

  it("rápida: bateu o mínimo em 2 dos últimos 3 meses", () => {
    expect(trilhaDaRegularidade(2_000_000, [2, 0, 3])).toBe("rapida"); // ticket alto, 2 por mês
    expect(trilhaDaRegularidade(2_000_000, [2, 0, 1])).toBe("completa");
    expect(trilhaDaRegularidade(20_000, [12, 11, 3])).toBe("rapida");
    expect(trilhaDaRegularidade(20_000, [9, 12, 8])).toBe("completa");
  });

  it("só olha os 3 últimos meses", () => {
    expect(trilhaDaRegularidade(20_000, [12, 12, 12, 0, 0, 1])).toBe("completa");
  });

  it("na dúvida, completa: sem ticket ou com histórico curto", () => {
    expect(trilhaDaRegularidade(null, [20, 20, 20])).toBe("completa");
    expect(trilhaDaRegularidade(20_000, [30])).toBe("completa");
    expect(trilhaDaRegularidade(20_000, [])).toBe("completa");
  });
});

describe("o que vale para este cliente", () => {
  it("opcional só entra quando a agência liga", () => {
    const x = acaoPorId("F1.PO.09")!;
    expect(acaoVale(x, base)).toBe(false);
    expect(acaoVale(x, { ...base, opcionaisLigadas: [x.id] })).toBe(true);
  });

  it("na trilha rápida a pesquisa de mercado some; a oferta vira revisão (continua)", () => {
    const rapida = { ...base, tipo: "rapida" as const };
    expect(acaoVale(acaoPorId("F1.PO.02")!, base)).toBe(true);
    expect(acaoVale(acaoPorId("F1.PO.02")!, rapida)).toBe(false);
    expect(acaoVale(acaoPorId("F1.PO.06")!, rapida)).toBe(true);
  });

  it("ação de motor só vale com o motor ligado", () => {
    const fria = acaoPorId("F2.MO.30")!;
    expect(acaoVale(fria, base)).toBe(false);
    expect(acaoVale(fria, { ...base, motores: ["pago", "fria"] })).toBe(true);
  });

  it("treinamento do time só com time; sem time vira definir quem atende", () => {
    const treino = acaoPorId("F1.VE.05")!;
    const quem = acaoPorId("F1.VE.06")!;
    expect(acaoVale(treino, base)).toBe(true);
    expect(acaoVale(quem, base)).toBe(false);
    expect(acaoVale(treino, { ...base, temTime: false })).toBe(false);
    expect(acaoVale(quem, { ...base, temTime: false })).toBe(true);
  });

  it("as configurações seguem o modelo de venda: reunião liga agenda, checkout liga pagamento", () => {
    const x = acaoPorId("F1.VE.01")!;
    const textos = (fechamento: ContextoDaTrilha["fechamento"]) =>
      configuracoesQueValem(x, { ...base, fechamento }).map((c) => c.texto);
    expect(textos(["reuniao"]).join("|")).toMatch(/Google Agenda/);
    expect(textos(["reuniao"]).join("|")).not.toMatch(/pagamento/);
    expect(textos(["checkout"]).join("|")).toMatch(/pagamento/);
    expect(textos(["checkout"]).join("|")).not.toMatch(/Google Agenda/);
    // uma empresa pode ter vários modelos de uma vez
    const todos = textos(["reuniao", "checkout", "whatsapp", "presencial", "loja"]).join("|");
    expect(todos).toMatch(/Google Agenda/);
    expect(todos).toMatch(/pagamento/);
    expect(todos).toMatch(/Loja online/);
  });

  it("área sem nenhuma ação válida some do quadro", () => {
    expect(areasComAcoes(1, base)).toEqual([
      "onboarding",
      "produto",
      "marketing",
      "vendas",
      "financeiro",
    ]);
    expect(areasComAcoes(2, base)).not.toContain("gestao");
    expect(areasComAcoes(3, base)).toContain("gestao");
  });
});

describe("progresso", () => {
  it("ação lida do app: só o app decide (marcar à mão não vale, despublicar desfaz)", () => {
    const x = acaoPorId("F1.ON.03")!; // passo P10: página Mapeamento do funil publicada
    expect(estadoDaAcao(x, base, nenhuma)).toBe("nao_iniciada");
    expect(estadoDaAcao(x, base, new Set([x.id]))).toBe("nao_iniciada");
    expect(estadoDaAcao(x, base, nenhuma, new Set(["P10"]))).toBe("concluida");
    // publicada e marcada, depois despublicada: volta a pendência mesmo com a marca antiga
    expect(estadoDaAcao(x, base, new Set([x.id]), nenhuma)).toBe("nao_iniciada");
  });

  it("ação sem passo no app é manual: a marca vale", () => {
    const x = acaoPorId("F1.ON.02")!;
    expect(estadoDaAcao(x, base, nenhuma)).toBe("nao_iniciada");
    expect(estadoDaAcao(x, base, new Set([x.id]))).toBe("concluida");
  });

  it("ação com configurações: em andamento até todas estarem prontas", () => {
    const x = acaoPorId("F1.ON.06")!;
    const cs = configuracoesQueValem(x, base);
    expect(cs.length).toBeGreaterThan(2);
    const { feitas, passos } = tudoPronto(1);
    const so = new Set([cs[0]!.id]);
    expect(["em_andamento", "nao_iniciada"]).toContain(estadoDaAcao(x, base, so));
    expect(estadoDaAcao(x, base, feitas, passos)).toBe("concluida");
  });

  it("configuração com passo detectado conta como pronta", () => {
    const x = acaoPorId("F1.ON.01")!;
    const cs = configuracoesQueValem(x, base);
    const manual = cs.find((c) => !c.passo)!; // "Raio-X conferido": manual
    const todos = new Set(["P00.2", "P00.4"]);
    expect(estadoDaAcao(x, base, nenhuma, todos)).toBe("em_andamento");
    expect(estadoDaAcao(x, base, new Set([manual.id]), todos)).toBe("concluida");
  });

  it("o porcentual da fase conta só o que vale para o cliente", () => {
    const completa = progressoDaFase(1, base, nenhuma);
    const rapida = progressoDaFase(1, { ...base, tipo: "rapida" }, nenhuma);
    expect(completa.total).toBeGreaterThan(rapida.total);
    expect(completa.pct).toBe(0);
    const { feitas, passos } = tudoPronto(1);
    expect(progressoDaFase(1, base, feitas, passos).pct).toBe(100);
  });

  it("a fase atual é a primeira que não chegou a 100%", () => {
    expect(faseAtual(base, nenhuma)).toBe(1);
    const { feitas, passos } = tudoPronto(1);
    expect(faseAtual(base, feitas, passos)).toBe(2);
  });

  it("as próximas ações são no máximo 3, as com data primeiro e pela ordem dos dias", () => {
    const prox = proximasAcoes(1, base, nenhuma);
    expect(prox).toHaveLength(3);
    expect(prox.every((x) => "dias" in x.prazo && x.prazo.dias[0] === 1)).toBe(true);
    const f2 = proximasAcoes(2, base, nenhuma, nenhuma, 50);
    const primeiraRecorrente = f2.findIndex((x) => "recorrencia" in x.prazo);
    const ultimaComData = f2.map((x) => "dias" in x.prazo).lastIndexOf(true);
    expect(ultimaComData).toBeLessThan(primeiraRecorrente);
  });
});

describe("tarefas geradas pela fase", () => {
  it("somar dias é em dias corridos e atravessa o fim do mês", () => {
    expect(somarDias("2026-11-30", 0)).toBe("2026-11-30");
    expect(somarDias("2026-11-30", 1)).toBe("2026-12-01");
    expect(somarDias("2026-12-31", 15)).toBe("2027-01-15");
    expect(() => somarDias("amanhã", 1)).toThrow();
  });

  it("o prazo é o último dia da janela, contando o início como dia 1", () => {
    const t = tarefasDaFase(1, base, "2026-12-01", nenhuma);
    const onboarding = t.find((x) => x.acaoId === "F1.ON.03")!; // dia 1 a 1
    expect(onboarding.prazo).toBe("2026-12-01");
    const crm = t.find((x) => x.acaoId === "F1.VE.04")!; // dias 11 a 14
    expect(crm.prazo).toBe("2026-12-14");
  });

  it("o que se repete vira recorrência, sem data fixa", () => {
    const t = tarefasDaFase(2, base, "2026-12-01", nenhuma);
    const semanal = t.find((x) => x.acaoId === "F2.VE.01")!;
    expect(semanal.prazo).toBeNull();
    expect(semanal.recorrencia).toEqual({ ritmo: "semanal", desde: "2026-12-01" });
  });

  it("não gera tarefa do que já está pronto, e a checklist traz só as configurações pendentes", () => {
    const x = acaoPorId("F1.ON.06")!;
    const cs = configuracoesQueValem(x, base);
    // F1.ON.03 e a 1ª configuração dos acessos são lidas do app (passos P10 e o da configuração)
    const passos = new Set(["P10", cs[0]!.passo!]);
    const feitas = new Set<string>();
    const t = tarefasDaFase(1, base, "2026-12-01", feitas, passos);
    expect(t.some((y) => y.acaoId === "F1.ON.03")).toBe(false);
    const acessos = t.find((y) => y.acaoId === x.id)!;
    expect(acessos.checklist).toHaveLength(cs.length - 1);
    expect(acessos.checklist).not.toContain(cs[0]!.texto);
  });

  it("só gera tarefa dos motores ligados", () => {
    const so = tarefasDaFase(2, base, "2026-12-01", nenhuma).map((x) => x.acaoId);
    expect(so).toContain("F2.MO.10"); // tráfego pago
    expect(so).not.toContain("F2.MO.30"); // prospecção fria
    const com = tarefasDaFase(2, { ...base, motores: ["pago", "fria"] }, "2026-12-01", nenhuma);
    expect(com.map((x) => x.acaoId)).toContain("F2.MO.30");
  });

  it("a trilha rápida gera menos tarefas que a completa", () => {
    const completa = tarefasDaFase(1, base, "2026-12-01", nenhuma).length;
    const rapida = tarefasDaFase(1, { ...base, tipo: "rapida" }, "2026-12-01", nenhuma).length;
    expect(rapida).toBeLessThan(completa);
  });
});

describe("contexto provisório vindo do perfil do Guia", () => {
  const perfil = {
    nicho: "clinica",
    modelos: ["agendamento", "whatsapp", "lancamento"],
    jaTemOferta: true,
    objetivo: null,
    ticketMedioCents: null,
    metaLeadsMes: null,
    siteUrl: null,
    instagramUrl: null,
    googleNegocioUrl: null,
  } as const;

  it("já tem oferta vira trilha rápida; agendamento vira reunião", () => {
    const c = contextoDoPerfil({ ...perfil, modelos: [...perfil.modelos] });
    expect(c.tipo).toBe("rapida");
    expect(c.fechamento).toEqual(["reuniao", "whatsapp"]); // lançamento não tem modelo na trilha
  });

  it("sem perfil: trilha completa e nenhum modelo de fechamento", () => {
    const c = contextoDoPerfil(null);
    expect(c.tipo).toBe("completa");
    expect(c.fechamento).toEqual([]);
    expect(c.motores).toEqual(["pago"]);
  });
});

describe("motores ligados", () => {
  it("os motores ligados mandam; sem nenhum, vale o contexto como está", () => {
    expect(comMotoresLigados(base, ["fria", "blog"]).motores).toEqual(["fria", "blog"]);
    expect(comMotoresLigados(base, []).motores).toEqual(["pago"]);
    expect(comMotoresLigados(base, ["fria"]).temTime).toBe(true);
  });
});

describe("a tarefa ligada manda no andamento", () => {
  const x = acaoPorId("F1.ON.07")!;
  const base: ContextoDaTrilha = {
    tipo: "completa",
    motores: ["pago"],
    fechamento: ["reuniao"],
    temTime: true,
  };
  const com = (status: string) => comTarefasLigadas(base, { "F1.ON.07": { taskId: "t", status } });
  const nada: ReadonlySet<string> = new Set();

  it("segue a tarefa: concluída, em andamento, a fazer", () => {
    expect(estadoDaAcao(x, com("done"), nada)).toBe("concluida");
    expect(estadoDaAcao(x, com("in_progress"), nada)).toBe("em_andamento");
    expect(estadoDaAcao(x, com("pending"), nada)).toBe("nao_iniciada");
  });

  it("tarefa cancelada ou apagada não conta, e a marca à mão continua valendo", () => {
    expect(estadoDaAcao(x, com("cancelled"), new Set(["F1.ON.07"]))).toBe("concluida");
    const apagada = comTarefasLigadas(base, { "F1.ON.07": { taskId: null, status: null } });
    expect(estadoDaAcao(x, apagada, nada)).toBe("nao_iniciada");
  });
});
