import { describe, expect, it } from "vitest";

import {
  BLOCOS,
  OBRIGATORIAS,
  PERGUNTAS,
  alvoDoPeriodo,
  contextoDasRespostas,
  faltandoParaLiberar,
  limparResposta,
  liberada,
  perguntaPorId,
  progressoDosBlocos,
  valorValido,
  type RespostasDaFase0,
} from "./onboarding";
import { MOTORES } from "./trilha";

const p = (id: string) => perguntaPorId(id)!;

describe("catálogo da Fase 0", () => {
  it("não repete id e todo bloco existe", () => {
    const ids = PERGUNTAS.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const blocos = new Set<string>(BLOCOS.map((b) => b.id));
    for (const x of PERGUNTAS) expect(blocos.has(x.bloco), x.id).toBe(true);
  });

  it("pergunta de escolha tem opções; as outras não precisam", () => {
    for (const x of PERGUNTAS) {
      if (x.tipo === "escolha" || x.tipo === "multipla") {
        expect(x.opcoes?.length ?? 0, x.id).toBeGreaterThan(1);
        const valores = x.opcoes!.map((o) => o.valor);
        expect(new Set(valores).size, x.id).toBe(valores.length);
      }
    }
  });

  it("as obrigatórias são exatamente as que o Arthur aprovou (as que moldam o app)", () => {
    expect(OBRIGATORIAS.map((x) => x.id).sort()).toEqual(
      [
        "A1",
        "A2",
        "B2",
        "C2",
        "C3",
        "D1",
        "D2",
        "D3a",
        "D3b",
        "D4",
        "D6",
        "D7",
        "D8",
        "D9",
        "K9",
      ].sort(),
    );
    for (const x of OBRIGATORIAS) expect(x.efeitos.length, x.id).toBeGreaterThan(0);
  });

  it("o motor D9 oferece todos os motores do catálogo", () => {
    expect(p("D9").opcoes!.map((o) => o.valor)).toEqual(MOTORES.map((m) => m.id));
  });

  it("D1 e D2 deixam marcar tudo (uma empresa pode ter vários modelos)", () => {
    expect(p("D1").tipo).toBe("multipla");
    expect(p("D1").opcoes).toHaveLength(5);
    expect(p("D2").tipo).toBe("multipla");
  });

  it("nunca pergunta senha", () => {
    expect(PERGUNTAS.some((x) => /senha/i.test(x.rotulo))).toBe(false);
  });
});

describe("validação do valor", () => {
  it("texto e link", () => {
    expect(valorValido(p("A1"), "Clínica Aurora")).toBe(true);
    expect(valorValido(p("A1"), "   ")).toBe(false);
    expect(valorValido(p("A3"), "https://aurora.com.br")).toBe(true);
    expect(valorValido(p("A3"), "aurora.com.br")).toBe(false);
    expect(valorValido(p("A3"), "javascript:alert(1)")).toBe(false);
  });

  it("número, dinheiro e percentual", () => {
    expect(valorValido(p("C4"), 5)).toBe(true);
    expect(valorValido(p("C4"), -1)).toBe(false);
    expect(valorValido(p("C4"), 2.5)).toBe(false);
    expect(valorValido(p("K9"), 500_000)).toBe(true);
    expect(valorValido(p("K9"), "500")).toBe(false);
    expect(valorValido(p("K6"), 4.5)).toBe(true);
    expect(valorValido(p("K6"), 101)).toBe(false);
  });

  it("escolha e múltipla só aceitam as opções", () => {
    expect(valorValido(p("C2"), "clinica")).toBe(true);
    expect(valorValido(p("C2"), "padaria")).toBe(false);
    expect(valorValido(p("D1"), ["reuniao", "checkout"])).toBe(true);
    expect(valorValido(p("D1"), [])).toBe(false);
    expect(valorValido(p("D1"), ["reuniao", "reuniao"])).toBe(false);
    expect(valorValido(p("D1"), ["aviao"])).toBe(false);
    expect(valorValido(p("D4"), true)).toBe(true);
    expect(valorValido(p("D4"), "sim")).toBe(false);
  });
});

describe("limpar a resposta que chegou de fora", () => {
  it("guarda o valor e quem respondeu; ignora 'por' desconhecido", () => {
    expect(limparResposta(p("A1"), { valor: "  Aurora ", por: "agencia" })).toEqual({
      valor: "Aurora",
      por: "agencia",
    });
    expect(limparResposta(p("A1"), { valor: "Aurora", por: "hacker" })).toEqual({
      valor: "Aurora",
    });
  });

  it("'Não sei' vale nas comuns e descarta o valor, mas não nas obrigatórias", () => {
    expect(limparResposta(p("E3"), { naoSei: true, valor: "lixo" })).toEqual({ naoSei: true });
    expect(limparResposta(p("D1"), { naoSei: true })).toBeNull();
  });

  it("valor inválido vira nulo", () => {
    expect(limparResposta(p("C2"), { valor: "padaria" })).toBeNull();
    expect(limparResposta(p("A3"), {})).toBeNull();
  });
});

describe("liberação do app", () => {
  const completas: RespostasDaFase0 = Object.fromEntries(
    OBRIGATORIAS.map((x) => {
      const v =
        x.tipo === "escolha"
          ? x.opcoes![0]!.valor
          : x.tipo === "multipla"
            ? [x.opcoes![0]!.valor]
            : x.tipo === "sim_nao"
              ? true
              : x.tipo === "dinheiro"
                ? 100_000
                : "ok";
      return [x.id, { valor: v }];
    }),
  );

  it("sem respostas, faltam todas as obrigatórias", () => {
    expect(faltandoParaLiberar({})).toHaveLength(OBRIGATORIAS.length);
    expect(liberada({})).toBe(false);
  });

  it("com todas respondidas, libera", () => {
    expect(liberada(completas)).toBe(true);
  });

  it("'Não sei' não conta como resposta", () => {
    expect(liberada({ ...completas, D1: { naoSei: true } })).toBe(false);
  });

  it("o progresso por bloco conta respondidas e 'Não sei'", () => {
    const a = progressoDosBlocos({ A1: { valor: "x" }, A3: { naoSei: true } }).find(
      (b) => b.bloco === "antes",
    )!;
    expect(a.respondidas).toBe(1);
    expect(a.naoSei).toBe(1);
    expect(a.total).toBeGreaterThan(5);
  });
});

describe("contexto da trilha vindo das respostas", () => {
  it("sem respostas: trilha completa, nenhum modelo, tráfego pago e com time", () => {
    expect(contextoDasRespostas({})).toEqual({
      tipo: "completa",
      motores: ["pago"],
      fechamento: [],
      temTime: true,
    });
  });

  it("D1, D9 e D4 viram modelo de fechamento, motores e time", () => {
    const c = contextoDasRespostas({
      D1: { valor: ["reuniao", "checkout"] },
      D9: { valor: ["pago", "blog", "afiliados"] },
      D4: { valor: false },
    });
    expect(c.fechamento).toEqual(["reuniao", "checkout"]);
    expect(c.motores).toEqual(["pago", "blog", "afiliados"]);
    expect(c.temTime).toBe(false);
  });

  it("G0: ticket de R$ 5 mil com 3 vendas em 2 meses dos últimos 3 é trilha rápida", () => {
    const rapida = contextoDasRespostas({
      G6: { valor: 500_000 },
      G0a: { valor: 3 },
      G0b: { valor: 1 },
      G0c: { valor: 4 },
    });
    expect(rapida.tipo).toBe("rapida");
    const completa = contextoDasRespostas({
      G6: { valor: 500_000 },
      G0a: { valor: 1 },
      G0b: { valor: 1 },
      G0c: { valor: 4 },
    });
    expect(completa.tipo).toBe("completa");
  });

  it("histórico incompleto de vendas cai na trilha completa", () => {
    expect(contextoDasRespostas({ G6: { valor: 500_000 }, G0a: { valor: 9 } }).tipo).toBe(
      "completa",
    );
  });
});

describe("o alvo do período (com o CAC certo)", () => {
  const base: RespostasDaFase0 = {
    K5: { valor: 10_000_000 }, // R$ 100 mil em 90 dias
    G6: { valor: 200_000 }, // ticket R$ 2 mil
    K6: { valor: 5 }, // 5% dos leads viram venda
    K7: { valor: 2_000 }, // CPL R$ 20
  };

  it("CAC = CPL ÷ conversão, não vezes: R$ 20 com 5% dá R$ 400", () => {
    expect(alvoDoPeriodo(base).cacCents).toBe(40_000);
  });

  it("meta ÷ ticket = vendas; vendas ÷ conversão = leads; leads × CPL = investimento", () => {
    const a = alvoDoPeriodo(base);
    expect(a.vendasNecessarias).toBe(50);
    expect(a.leadsNecessarios).toBe(1000);
    expect(a.investimentoNecessarioCents).toBe(2_000_000); // R$ 20 mil
  });

  it("dado faltando deixa nulo só o que depende dele", () => {
    const a = alvoDoPeriodo({ K5: base.K5!, G6: base.G6! });
    expect(a.vendasNecessarias).toBe(50);
    expect(a.leadsNecessarios).toBeNull();
    expect(a.cacCents).toBeNull();
  });

  it("conversão zero não divide por zero", () => {
    const a = alvoDoPeriodo({ ...base, K6: { valor: 0 } });
    expect(a.cacCents).toBeNull();
    expect(a.leadsNecessarios).toBeNull();
  });
});
