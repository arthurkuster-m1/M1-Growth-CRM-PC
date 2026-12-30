import { describe, expect, it } from "vitest";

import {
  desistimosCedo,
  faixasDeAbordagem,
  lerAtividade,
  lerValorEscolhido,
  montarJornada,
  motivoDeResgate,
  perdasPorEtapa,
  porCanal,
  porHora,
  porTentativa,
  provaDaEtapa,
  resumirComercial,
  tentativasValidas,
  valorDeReferencia,
  type Contexto,
  type FatosDoLead,
  type Toque,
} from "@/lib/dashboards/comercial";
import { diagnosticar, maiorVazamento } from "@/lib/dashboards/comercial-diagnostico";

const FUSO = "America/Sao_Paulo";
const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
/** Quarta-feira, 10h em São Paulo. */
const CHEGOU = Date.parse("2026-06-10T13:00:00Z");
const contexto: Contexto = {
  agora: CHEGOU + 20 * DIA,
  hoje: "2026-06-30",
  fuso: FUSO,
  horario: { inicio: "08:00", fim: "18:00", dias: [1, 2, 3, 4, 5] },
};
const toque = (minutos: number, extra: Partial<Toque> = {}): Toque => ({
  quando: CHEGOU + minutos * MIN,
  canal: "whatsapp",
  fonte: "sistema",
  automatico: false,
  contato: false,
  ...extra,
});
let n = 0;
const lead = (extra: Partial<FatosDoLead> = {}): FatosDoLead => ({
  id: `lead-${++n}`,
  contatoId: null,
  chegou: CHEGOU,
  status: "open",
  desqualificado: false,
  valor: 0,
  motivo: null,
  responsavelId: null,
  campanhaId: null,
  proximaAcao: "",
  proximaAcaoEm: null,
  toques: [],
  entradas: [],
  reunioes: [],
  provas: [],
  ...extra,
});
const jornada = (extra: Partial<FatosDoLead> = {}, c = contexto) => montarJornada(lead(extra), c);
const reuniao = (status: "pending" | "completed" | "no_show" | "cancelled", dias = 2) => ({
  inicio: CHEGOU + dias * DIA,
  fim: CHEGOU + dias * DIA + HORA,
  status,
});

describe("tentativas", () => {
  it("várias mensagens no mesmo dia são uma tentativa; em outro dia ou canal, outra", () => {
    const l = [
      toque(5),
      toque(6),
      toque(90),
      toque(10, { canal: "ligacao", fonte: "acao" }),
      toque(24 * 60),
    ];
    expect(tentativasValidas(l, FUSO)).toHaveLength(3);
  });

  it("a mensagem que também foi registrada à mão conta uma vez, na hora em que saiu", () => {
    const r = tentativasValidas([toque(5), toque(60, { fonte: "acao" })], FUSO);
    expect(r).toHaveLength(1);
    expect(r[0]!.quando).toBe(CHEGOU + 5 * MIN);
  });
});

describe("montarJornada", () => {
  it("mede a abordagem, a resposta do lead e em qual tentativa ele respondeu", () => {
    const j = jornada({
      toques: [toque(4), toque(24 * 60 + 4)],
      entradas: [CHEGOU + 26 * HORA],
    });
    expect(j).toMatchObject({
      abordado: true,
      respondeu: true,
      minutosAteAbordar: 4,
      minutosAteResposta: 26 * 60,
      tentativas: 2,
      tentativasAteResponder: 2,
      escreveuPrimeiro: false,
      esperandoRetorno: true,
      ponto: "sem_agendar",
      situacao: "parado",
    });
  });

  it("lead que chega de madrugada é medido a partir da abertura do atendimento", () => {
    // 23h de terça em São Paulo; chamado às 8h10 de quarta.
    const chegou = Date.parse("2026-06-10T02:00:00Z");
    const j = jornada({
      chegou,
      toques: [toque(0, { quando: Date.parse("2026-06-10T11:10:00Z") })],
    });
    expect(j.minutosAteAbordar).toBe(10);
    expect(j.minutosCorridosAteAbordar).toBe(550);
  });

  it("mensagem automática conta como abordagem, mas não como pessoa", () => {
    const j = jornada({ toques: [toque(1, { automatico: true }), toque(24 * 60)] });
    expect(j.minutosAteAbordar).toBe(1);
    expect(j.minutosAtePessoa).toBe(24 * 60);
  });

  it("quem escreveu primeiro não tem tempo de resposta nem tentativa até responder", () => {
    const j = jornada({ entradas: [CHEGOU - MIN], toques: [toque(3)] });
    expect(j.escreveuPrimeiro).toBe(true);
    expect(j.minutosAteResposta).toBeNull();
    expect(j.tentativasAteResponder).toBeNull();
  });

  it("onde cada lead parou", () => {
    expect(jornada().ponto).toBe("sem_abordagem");
    expect(jornada({ toques: [toque(3)] }).ponto).toBe("sem_resposta");
    expect(jornada({ reunioes: [reuniao("no_show")] }).ponto).toBe("sem_comparecer");
    expect(jornada({ reunioes: [reuniao("completed")] }).ponto).toBe("sem_comprar");
    expect(jornada({ status: "won" }).ponto).toBeNull();
    expect(jornada({ status: "lost", desqualificado: true }).ponto).toBeNull();
  });

  it("venda sem reunião não vira comparecimento", () => {
    const j = jornada({ status: "won", toques: [toque(3)] });
    expect(j).toMatchObject({ comprou: true, respondeu: true, agendou: false, compareceu: false });
  });

  it("faltou e depois veio: compareceu", () => {
    const j = jornada({ reunioes: [reuniao("no_show", 2), reuniao("completed", 5)] });
    expect(j).toMatchObject({ desfecho: "compareceu", faltouAlgumaVez: true });
  });

  it("reunião marcada ou próximo passo no futuro não deixa o lead virar parado", () => {
    expect(jornada({ reunioes: [reuniao("pending", 25)] }).situacao).toBe("andamento");
    expect(jornada({ proximaAcao: "Ligar", proximaAcaoEm: "2026-07-02" }).situacao).toBe(
      "andamento",
    );
    expect(jornada({ proximaAcao: "Ligar", proximaAcaoEm: "2026-06-20" })).toMatchObject({
      situacao: "parado",
      proximoPassoVencido: true,
    });
  });
});

describe("resumo e dinheiro na mesa", () => {
  const lista = [
    // Comprou depois da reunião.
    jornada({
      status: "won",
      valor: 3000,
      toques: [toque(3)],
      entradas: [CHEGOU + HORA],
      reunioes: [reuniao("completed")],
    }),
    // Veio e foi perdido.
    jornada({ status: "lost", valor: 2000, toques: [toque(3)], reunioes: [reuniao("completed")] }),
    // Faltou e ficou parado, sem valor na oportunidade.
    jornada({ toques: [toque(30)], reunioes: [reuniao("no_show")] }),
    // Não respondeu, com uma tentativa só.
    jornada({ toques: [toque(120)] }),
    // Nunca abordado.
    jornada({ status: "lost" }),
    // Não era cliente.
    jornada({ status: "lost", desqualificado: true, valor: 9000 }),
  ];

  it("as taxas usam a etapa anterior como base", () => {
    const r = resumirComercial(lista, 1000);
    expect(r).toMatchObject({
      leads: 6,
      abordados: 4,
      responderam: 3,
      agendaram: 3,
      compareceram: 2,
      faltaram: 1,
      vendas: 1,
      valorVendido: 3000,
      perdidos: 2,
      parados: 2,
      desqualificados: 1,
    });
    expect(r.taxaDeResposta).toBeCloseTo(75);
    expect(r.taxaDeNoShow).toBeCloseTo(33.33, 1);
    expect(r.taxaDeFechamento).toBeCloseTo(50);
  });

  it("soma o valor do lead e, sem ele, o valor de uma venda; desqualificado fica fora", () => {
    expect(resumirComercial(lista, 1000).dinheiroNaMesa).toBe(2000 + 1000 + 1000 + 1000);
    // Sem referência, só o que tem valor conhecido.
    expect(resumirComercial(lista, null).dinheiroNaMesa).toBe(2000);
    expect(resumirComercial([jornada()], null).dinheiroNaMesa).toBeNull();
  });

  it("as perdas por etapa fecham com o total e trazem a estimativa realista", () => {
    const perdas = perdasPorEtapa(lista, 1000);
    expect(perdas.reduce((s, p) => s + (p.valorPerdido ?? 0), 0)).toBe(5000);
    const veio = perdas.find((p) => p.ponto === "sem_comprar")!;
    expect(veio).toMatchObject({ perdidos: 1, valorPerdido: 2000, chance: 50, estimativa: 1000 });
    expect(maiorVazamento(perdas)!.ponto).toBe("sem_comprar");
  });

  it("desistir cedo é largar sem resposta com menos de 5 tentativas", () => {
    expect(desistimosCedo(lista)).toBe(1);
  });

  it("sem leads não há conta impossível", () => {
    const r = resumirComercial([], null);
    expect(r).toMatchObject({ leads: 0, taxaDeResposta: null, dinheiroNaMesa: 0 });
  });
});

describe("faixas, tentativas, canal e hora", () => {
  const lista = [
    jornada({ toques: [toque(3)], entradas: [CHEGOU + HORA] }),
    jornada({
      toques: [toque(40), toque(24 * 60, { canal: "ligacao", fonte: "acao", contato: true })],
    }),
    jornada({ toques: [toque(40)] }),
  ];

  it("a velocidade e a resposta de cada faixa", () => {
    const f = faixasDeAbordagem(lista);
    expect(f.find((x) => x.id === "5min")).toMatchObject({ leads: 1, responderam: 1 });
    expect(f.find((x) => x.id === "1h")).toMatchObject({ leads: 2, responderam: 1 });
  });

  it("em qual tentativa respondeu e em qual paramos", () => {
    const [primeira, segunda] = porTentativa(lista);
    expect(primeira).toMatchObject({ receberam: 3, responderam: 1, pararam: 1 });
    expect(segunda).toMatchObject({ receberam: 1, responderam: 1, pararam: 0 });
  });

  it("o canal e a hora que geraram a resposta", () => {
    const canais = porCanal(lista);
    expect(canais.find((c) => c.canal === "ligacao")).toMatchObject({ leads: 1, responderam: 1 });
    expect(canais.find((c) => c.canal === "whatsapp")).toMatchObject({ leads: 3, responderam: 1 });
    expect(porHora(lista, FUSO)[10]).toMatchObject({ tentativas: 4, responderam: 2 });
  });
});

describe("quem resgatar", () => {
  it("diz o motivo de cada um, na ordem da urgência", () => {
    const m = (x: Partial<FatosDoLead>) => motivoDeResgate(jornada(x), contexto);
    expect(m({})).toBe("sem_abordagem");
    expect(m({ toques: [toque(3)], entradas: [CHEGOU + HORA] })).toBe("esperando_retorno");
    expect(m({ toques: [toque(3)], reunioes: [reuniao("no_show")] })).toBe("faltou");
    expect(m({ toques: [toque(3)], reunioes: [reuniao("completed")] })).toBe("sem_fechar");
    expect(m({ toques: [toque(3)] })).toBe("sem_resposta");
    expect(m({ toques: [toque(3)], reunioes: [reuniao("pending", 25)] })).toBeNull();
    expect(m({ status: "lost" })).toBeNull();
  });
});

describe("o que cada registro prova", () => {
  it("etapas pelo nome", () => {
    expect(provaDaEtapa("Não compareceu")).toBe("faltou");
    expect(provaDaEtapa("Reunião agendada")).toBe("agendou");
    expect(provaDaEtapa("Reunião realizada")).toBe("compareceu");
    expect(provaDaEtapa("Negociação")).toBe("respondeu");
    expect(provaDaEtapa("Novo lead")).toBeNull();
  });

  it("ações registradas", () => {
    const nota = (acao: string) =>
      lerAtividade({ type: "note", payload: { acao }, quando: CHEGOU });
    expect(nota("ligacao").toque).toMatchObject({ canal: "ligacao", fonte: "acao" });
    expect(nota("no_show").prova).toBe("faltou");
    expect(nota("disparo_enviado").toque).toMatchObject({ automatico: true });
    expect(nota("qualquer")).toEqual({ toque: null, prova: null });
  });
});

describe("valor de uma venda", () => {
  it("o escolhido manda; depois a média das vendas; depois a dos leads", () => {
    expect(valorDeReferencia(500, [1000], [10])).toEqual({ valor: 500, origem: "escolhido" });
    expect(valorDeReferencia(null, [1000, 2000, 0], [10])).toEqual({
      valor: 1500,
      origem: "vendas",
    });
    expect(valorDeReferencia(null, [], [10, 30])).toEqual({ valor: 20, origem: "leads" });
    expect(valorDeReferencia(null, [], [])).toEqual({ valor: null, origem: null });
  });

  it("lê a configuração sem confiar nela", () => {
    expect(lerValorEscolhido({ dashboards: { valor_da_venda_cents: 150_000 } })).toBe(1500);
    expect(lerValorEscolhido({ dashboards: { valor_da_venda_cents: "x" } })).toBeNull();
    expect(lerValorEscolhido(null)).toBeNull();
  });
});

describe("o que fazer primeiro", () => {
  const followup = {
    desistimosCedo: 0,
    vencidos: 0,
    semProximoPasso: 0,
    esperandoRetorno: 0,
    foraDoHorario: 0,
    escreveramPrimeiro: 0,
    semRegistro: 0,
  };
  const olhar = (lista: ReturnType<typeof jornada>[], f = followup) =>
    diagnosticar({
      atual: resumirComercial(lista, 1000),
      perdas: perdasPorEtapa(lista, 1000),
      faixasDeAbordagem: faixasDeAbordagem(lista),
      followup: f,
    });

  it("sem leads não inventa conselho", () => {
    expect(olhar([])).toEqual([]);
  });

  it("aponta o maior vazamento e põe o urgente na frente", () => {
    const avisos = olhar([jornada({ toques: [toque(30)] }), jornada({ toques: [toque(30)] })], {
      ...followup,
      esperandoRetorno: 1,
      vencidos: 2,
    });
    expect(avisos[0]).toMatchObject({ id: "vazamento", tom: "critico" });
    expect(avisos[0]!.titulo).toContain("não responderam");
    expect(avisos.map((x) => x.id)).toEqual([
      "vazamento",
      "esperando",
      "velocidade",
      "proximo_passo",
    ]);
  });

  it("no-show só vira aviso com base suficiente", () => {
    const falta = () => jornada({ toques: [toque(2)], reunioes: [reuniao("no_show")] });
    expect(olhar([falta()]).some((x) => x.id === "no_show")).toBe(false);
    expect(olhar(Array.from({ length: 5 }, falta)).some((x) => x.id === "no_show")).toBe(true);
  });
});
