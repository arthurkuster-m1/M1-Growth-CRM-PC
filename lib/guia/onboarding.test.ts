import { describe, expect, it } from "vitest";

import {
  ANTIGAS,
  ATIVAS,
  BLOCOS,
  OBRIGATORIAS,
  PERGUNTAS,
  PRINCIPAIS,
  alvoDoPeriodo,
  arrumarLink,
  contextoDasRespostas,
  faltandoParaLiberar,
  limparResposta,
  marcasDosAcessos,
  produtosParaCadastro,
  liberada,
  perguntaPorId,
  progressoDosBlocos,
  valorValido,
  type RespostasDaFase0,
} from "./onboarding";
import { ofertaDaLinha } from "@/lib/marketing/produtos-csv";
import { MOTORES } from "./trilha";

const p = (id: string) => perguntaPorId(id)!;

describe("catálogo da Fase 0", () => {
  it("não repete id e todo bloco existe", () => {
    const ids = PERGUNTAS.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const blocos = new Set<string>(BLOCOS.map((b) => b.id));
    for (const x of ATIVAS) expect(blocos.has(x.bloco), x.id).toBe(true);
    for (const x of ANTIGAS) expect(x.bloco, x.id).toBe("antigas");
  });

  it("são 43 perguntas, e toda parte pertence a uma pergunta do mesmo bloco", () => {
    expect(PRINCIPAIS).toHaveLength(43);
    for (const x of ATIVAS.filter((a) => a.parteDe)) {
      const mae = PRINCIPAIS.find((m) => m.id === x.parteDe);
      expect(mae?.bloco, x.id).toBe(x.bloco);
      expect(x.obrigatoria ?? false, x.id).toBe(false);
    }
  });

  it("nenhuma pergunta que já foi ao ar sumiu (a resposta guardada seria apagada)", () => {
    const de = (letra: string, ...n: Array<number | string>) => n.map((x) => `${letra}${x}`);
    const jaForam = [
      ...de("A", 1, 2, 3, "4a", "4b", "4c", "4d", "4e", "4f", 5, 6),
      ...de("B", 1, 2, 3, 4, 5),
      ...de("C", 1, 2, 3, 4, "4b", 5),
      ...de("D", 1, 2, "3a", "3b", 4, 5, 6, "6b", 7, 8, 9, 10, 11),
      ...de("E", 1, 2, 3, 4, 5, "5b"),
      ...de("F", 1, 2, 3, 4),
      ...de("G", "0a", "0b", "0c", ...Array.from({ length: 16 }, (_, i) => i + 1)),
      ...de("H", 1, 2, 3, 4, 5, 6, 7, 8),
      ...de("I", ...Array.from({ length: 19 }, (_, i) => i + 1)),
      ...de("J", 1, 2, 3),
      ...de("K", 1, 2, 3, 4, 5, 6, 7, 8, 9),
      ...de("L", 1, 2, 3),
      ...de("M", 1, 2, 3, 4, 5, 6, 7),
    ];
    expect(jaForam).toHaveLength(113);
    expect(jaForam.filter((id) => !perguntaPorId(id))).toEqual([]);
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
      ["A1", "A2", "C2", "C6", "D1", "D2", "D3a", "D7", "D9", "K9", "S1"].sort(),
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

describe("canais que a empresa não tem", () => {
  it("'quer' e 'nao' valem nos canais, e só neles", () => {
    expect(limparResposta(p("A4d"), { naoTem: "nao" })).toEqual({ naoTem: "nao" });
    expect(limparResposta(p("A3"), { naoTem: "quer", valor: "lixo" })).toEqual({ naoTem: "quer" });
    expect(limparResposta(p("A3"), { naoTem: "talvez" })).toBeNull();
    expect(limparResposta(p("C1"), { naoTem: "nao" })).toBeNull();
  });

  it("contam como respondidas no progresso", () => {
    const a = progressoDosBlocos({ A3: { naoTem: "quer" } }).find((b) => b.bloco === "antes")!;
    expect(a.respondidas).toBe(1);
  });

  it("arruma o link digitado na pressa", () => {
    expect(arrumarLink("A3", " aurora.com.br ")).toBe("https://aurora.com.br");
    expect(arrumarLink("A3", "http://a.com")).toBe("http://a.com");
    expect(arrumarLink("A4d", "@aurora")).toBe("https://www.tiktok.com/@aurora");
    expect(valorValido(p("A3"), arrumarLink("A3", "não sei"))).toBe(false);
  });
});

describe("produtos (P1)", () => {
  const item = {
    nome: "Consulta",
    cobranca: "unico",
    precoCents: 15_000,
    margem: 60,
    vendasMes: 40,
    chefe: true,
  };
  const outro = { ...item, nome: "Plano", cobranca: "mensal", precoCents: 9_990, chefe: false };

  it("aceita a lista, tira campo desconhecido e recusa dois carros-chefe", () => {
    expect(limparResposta(p("P1"), { valor: [{ ...item, nome: " Consulta ", x: 1 }] })).toEqual({
      valor: [item],
    });
    expect(limparResposta(p("P1"), { valor: [item, { ...outro, chefe: true }] })).toBeNull();
    expect(limparResposta(p("P1"), { valor: [{ ...item, nome: " " }] })).toBeNull();
    expect(limparResposta(p("P1"), { valor: [{ ...item, margem: 101 }] })).toBeNull();
    expect(limparResposta(p("P1"), { valor: [] })).toBeNull();
  });

  it("sem ticket médio, vale o preço do carro-chefe", () => {
    const base: RespostasDaFase0 = { K5: { valor: 1_500_000 }, P1: { valor: [outro, item] } };
    expect(alvoDoPeriodo(base).vendasNecessarias).toBe(100);
    expect(alvoDoPeriodo({ ...base, G6: { valor: 30_000 } }).vendasNecessarias).toBe(50);
  });

  it("vira linhas que a importação do app aceita", () => {
    const linhas = produtosParaCadastro({
      P1: { valor: [item, outro, { ...item, nome: "X", precoCents: null, chefe: false }] },
      G5: { valor: "Exame\nRetorno" },
    });
    const lidas = linhas.map((l) => ofertaDaLinha(l, () => "id"));
    expect(lidas.every((l) => l.ok)).toBe(true);
    const [a, b, c] = lidas.map((l) => (l.ok ? l.oferta : null));
    expect(a).toMatchObject({ carroChefe: true, inclui: ["Exame", "Retorno"] });
    expect(a!.preco.valor).toMatch(/150,00/);
    expect(b!.preco).toMatchObject({ tipo: "mensal" });
    expect(c!.preco.tipo).toBe("sob-consulta");
  });
});

describe("o que as respostas resolvem na trilha", () => {
  it("acesso confirmado marca a configuração; meio caminho não", () => {
    const m = marcasDosAcessos({
      M1: { valor: "concedido" },
      M2: { valor: true },
      M4: { valor: false },
    });
    expect(m["F1.ON.06.c1"]).toBe(true);
    expect(m["F1.ON.06.c2"]).toBe(false);
    expect(m["F1.ON.06.c3"]).toBe(false);
  });

  it("quem atende (D3a) diz se há time; a resposta antiga (D4) continua valendo", () => {
    expect(contextoDasRespostas({ D3a: { valor: "dono" } }).temTime).toBe(false);
    expect(contextoDasRespostas({ D3a: { valor: "time" } }).temTime).toBe(true);
    expect(contextoDasRespostas({ D3a: { valor: "dono" }, D4: { valor: true } }).temTime).toBe(
      true,
    );
  });
});
