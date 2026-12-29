import { describe, expect, it } from "vitest";

import {
  NADA_MEDIDO,
  TETO_POR_DIA,
  calcularCaminho,
  jaCriada,
  numerosDaEmpresa,
  tarefaDoCaminhoParaCriar,
} from "./caminho";
import { perguntaPorId, valorValido, type RespostasDaFase0 } from "./onboarding";

const v = (valor: unknown) => ({ valor });
/** Todas as fontes trazem contato igual: a conta é a mesma de quando não se separava a qualidade. */
const fontesIguais = (n: number): RespostasDaFase0 => ({
  K31: v(n),
  K32: v(n),
  K33: v(n),
  K34: v(n),
});
/** Clínica que vende 12 por mês, quer 30, tem R$ 1.000 e converte 20%. */
const clinica: RespostasDaFase0 = {
  ...fontesIguais(50),
  C6: v("vende"),
  G0a: v(12),
  G0b: v(12),
  G0c: v(12),
  G6: v(50_000),
  K11: v(1_500_000),
  K6: v(20),
  K7: v(2_500),
  K9: v(100_000),
  E5: v(["leads"]),
  D3a: v("dono"),
  D3b: v("minutos"),
  D7: v(["indicacao"]),
  D10: v(true),
  D6: v("crm"),
  H3: v(true),
  M1: v("concedido"),
  M2: v(true),
  M3: v(true),
  M4: v(true),
  A6: v("https://drive.exemplo.com"),
};
const com = (extra: RespostasDaFase0) => calcularCaminho({ ...clinica, ...extra });
const ids = (c: ReturnType<typeof calcularCaminho>) => c.tarefas.map((t) => t.id);
const fonte = (c: ReturnType<typeof calcularCaminho>, id: string) =>
  c.fontes.find((f) => f.id === id)!;

describe("as respostas dos cenários valem no catálogo", () => {
  it("toda resposta usada nos testes tem a forma certa", () => {
    for (const [id, r] of Object.entries(clinica))
      expect(valorValido(perguntaPorId(id)!, r.valor), id).toBe(true);
  });
});

describe("foco: gerar contatos", () => {
  const c = calcularCaminho(clinica);

  it("transforma a meta em vendas e em contatos", () => {
    expect(c.foco).toBe("leads");
    expect(c.alvo).toBe(30);
    expect(c.numeros.contatos).toEqual({ valor: 60, origem: "calculado" });
    expect(c.contatosNecessarios).toBe(150);
  });

  it("R$ 1.000 liga anúncio, conhecidos e conteúdo ao mesmo tempo; ticket baixo segura a fria", () => {
    expect(fonte(c, "anuncios")).toMatchObject({ situacao: "ligar", contatos: 40 });
    expect(fonte(c, "conhecidos")).toMatchObject({ situacao: "ligar", contatos: 50 });
    expect(fonte(c, "conteudo").situacao).toBe("ligar");
    expect(fonte(c, "fria").situacao).toBe("espera");
  });

  it("a ponte soma exatamente o alvo, sem degrau descoberto", () => {
    expect(c.ponte.map((d) => d.id)).toEqual(["hoje", "anuncios", "conhecidos"]);
    expect(c.ponte.reduce((a, d) => a + d.vendas, 0)).toBe(30);
    expect(c.naoFecha).toBeNull();
  });

  it("cada fonte ligada gera as suas tarefas: roteiro, gravação, edição e campanha", () => {
    expect(ids(c)).toEqual(
      expect.arrayContaining(
        ["30", "31", "32", "33", "34", "36", "38", "42", "43", "44"].map((n) => `F2.CA.${n}`),
      ),
    );
    expect(ids(c)).not.toContain("F2.CA.41");
  });

  it("ticket alto liga a prospecção fria junto com os conhecidos", () => {
    const alto = com({
      G6: v(300_000),
      K11: v(1_800_000),
      G0a: v(2),
      G0b: v(2),
      G0c: v(2),
      K9: v(0),
    });
    expect(fonte(alto, "anuncios").situacao).toBe("espera");
    expect(fonte(alto, "fria").situacao).toBe("ligar");
    expect(ids(alto)).toContain("F2.CA.41");
    expect(ids(alto)).not.toContain("F2.CA.34");
  });

  it("quando nem com tudo ligado fecha, diz quantas vendas faltam e a verba que resolveria", () => {
    const longe = com({ K11: v(15_000_000) });
    expect(longe.naoFecha!.faltam).toBeGreaterThan(0);
    expect(longe.naoFecha!.verbaCents).toBeGreaterThan(100_000);
    expect(longe.ponte.at(-1)!.tipo).toBe("falta");
    expect(longe.ponte.reduce((a, d) => a + d.vendas, 0)).toBe(longe.alvo);
    // a verba sugerida, aplicada, fecha a conta
    const resolvido = com({ K11: v(15_000_000), K9: v(longe.naoFecha!.verbaCents) });
    expect(resolvido.naoFecha).toBeNull();
    expect(fonte(longe, "conhecidos").dose).toBe(`${TETO_POR_DIA} mensagens por dia`);
  });

  it("verba que já está rodando não é contada como contato novo", () => {
    const c2 = calcularCaminho(clinica, { ...NADA_MEDIDO, gastoCents: 100_000 });
    expect(fonte(c2, "anuncios").contatos).toBe(0);
  });
});

describe("os outros focos", () => {
  it("converte mal com contato chegando: conserta a venda, sem comprar mais contato", () => {
    const c = com({ G0a: v(8), G0b: v(8), G0c: v(8), K6: v(7), X2: v(25) });
    expect(c.foco).toBe("vendas");
    expect(ids(c)).toContain("F2.CA.08");
    expect(ids(c)).not.toContain("F2.CA.34");
    expect(c.divergencia).toMatch(/poucos leads/);
    expect(fonte(c, "anuncios").situacao).toBe("manter");
  });

  it("mesma empresa, mas demorando para responder: o foco é o atendimento", () => {
    const c = com({ G0a: v(8), G0b: v(8), G0c: v(8), K6: v(7), X2: v(25), D3b: v("mais") });
    expect(c.foco).toBe("atendimento");
    expect(c.tarefas[0]!.id).toBe("F2.CA.06");
  });

  it("ideia valida antes de anunciar", () => {
    const c = com({ C6: v("ideia"), A3: { naoTem: "quer" } });
    expect(c.foco).toBe("validar");
    expect(c.fontes.filter((f) => f.situacao === "ligar").map((f) => f.id)).toEqual(["conhecidos"]);
    expect(ids(c)).not.toContain("F2.CA.20");
    expect(c.ponte).toEqual([]);
  });

  it("quem já bate a meta vai para recompra ou escala", () => {
    const bate = { G0a: v(34), G0b: v(34), G0c: v(34) };
    expect(com({ ...bate, D7: v(["nenhum"]) }).foco).toBe("retencao");
    const escala = com(bate);
    expect(escala.foco).toBe("escala");
    expect(escala.tarefas.find((t) => t.id === "F2.CA.34")!.titulo).toMatch(/20%/);
  });
});

describe("quem não mede", () => {
  const cego: RespostasDaFase0 = {
    C6: v("vende"),
    K9: v(100_000),
    E5: v(["leads"]),
    D3a: v("dono"),
    D7: v(["indicacao"]),
  };

  it("sem número nenhum ainda aponta um caminho, avisa que é hipótese e manda medir", () => {
    const c = calcularCaminho(cego);
    expect(c.foco).toBe("leads");
    expect(c.alvo).toBeNull();
    expect(c.usaHipotese).toBe(true);
    expect(c.faltaMedir.map((x) => x.pergunta)).toEqual([
      "K11",
      "G6",
      "G0c",
      "K10",
      "K6",
      "K14",
      "K7",
      "D3b",
    ]);
    expect(ids(c)).toEqual(expect.arrayContaining(["F2.CA.45", "F2.CA.46"]));
    expect(ids(com({ K14: v(50) }))).not.toContain("F2.CA.45");
  });

  it("sem a conversão, o relato decide", () => {
    expect(calcularCaminho({ ...cego, E5: v(["conversao"]) }).foco).toBe("vendas");
    expect(calcularCaminho({ ...cego, E5: v(["resposta"]), D3b: v("mais") }).foco).toBe(
      "atendimento",
    );
    expect(calcularCaminho({ ...cego, E5: v(["leads", "conversao"]) }).foco).toBe("leads");
  });

  it("o CRM preenche o que não foi respondido, com a origem marcada", () => {
    const n = numerosDaEmpresa(cego, {
      contatos: 80,
      vendas: 8,
      contatosDeAnuncio: 40,
      gastoCents: 80_000,
    });
    expect(n.contatos).toEqual({ valor: 80, origem: "crm" });
    expect(n.vendas).toEqual({ valor: 8, origem: "crm" });
    expect(n.conversao).toEqual({ valor: 10, origem: "calculado" });
    expect(n.custoPorContato).toEqual({ valor: 2_000, origem: "crm" });
  });

  it("a resposta da empresa vence o CRM", () => {
    const n = numerosDaEmpresa(clinica, {
      contatos: 5,
      vendas: 1,
      contatosDeAnuncio: 1,
      gastoCents: 9_900,
    });
    expect(n.vendas).toEqual({ valor: 12, origem: "respondido" });
    expect(n.custoPorContato.origem).toBe("respondido");
  });

  it("respostas que não batem entre si viram aviso", () => {
    expect(com({ K10: v(300) }).divergencia).toMatch(/não batem/);
  });

  it("nenhum mapa de respostas derruba a conta", () => {
    for (const r of [
      {},
      { K9: v(0) },
      { G6: v(0), K11: v(33) },
      { K6: v(0), G0a: v(3) },
      { X4: v(0) },
    ]) {
      const c = calcularCaminho(r as RespostasDaFase0);
      expect(JSON.stringify(c)).not.toMatch(/NaN|Infinity/);
    }
  });
});

describe("tarefas que saem das respostas", () => {
  it("não tem site e quer ter: criar o site; não é interesse: nada", () => {
    expect(ids(com({ A3: { naoTem: "quer" } }))).toContain("F2.CA.20");
    expect(ids(com({ A3: { naoTem: "nao" } }))).not.toContain("F2.CA.20");
    expect(ids(com({ A4a: { naoTem: "quer" } }))).toContain("F2.CA.21");
  });

  it("o que não foi contratado fica separado", () => {
    const c = com({ S1: v(["trafego"]) });
    const por = (n: string) => c.tarefas.find((t) => t.id === `F2.CA.${n}`)!.contratada;
    expect(por("34")).toBe(true);
    expect(por("31")).toBe(false);
    expect(por("30")).toBe(true);
    expect(por("36")).toBe(true);
  });

  it("ids sem repetição, no formato que o banco aceita, em ordem de etapa", () => {
    const c = com({
      A3: { naoTem: "quer" },
      A4a: { naoTem: "quer" },
      A4f: { naoTem: "quer" },
      H3: v(false),
      H4: v(false),
      D6: v("planilha"),
      M2: v(false),
      D3b: v("horas"),
      I6: { naoSei: true },
    });
    expect(new Set(ids(c)).size).toBe(c.tarefas.length);
    for (const id of ids(c)) expect(id).toMatch(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/);
    const etapas = c.tarefas.map((t) => t.etapa);
    expect(etapas).toEqual([...etapas].sort());
    for (const t of c.tarefas) expect(`${t.titulo}${t.porque}${t.como}`).not.toMatch(/—/);
  });

  it("vira tarefa com prazo, porquê e lado", () => {
    const t = calcularCaminho(clinica).tarefas.find((x) => x.id === "F2.CA.36")!;
    const p = tarefaDoCaminhoParaCriar(t, "2026-12-23");
    expect(p).toMatchObject({ acaoId: "F2.CA.36", prazo: "2027-01-06", lado: "cliente" });
    expect(p.descricao).toMatch(/Por quê: /);
  });

  it("não duplica; a que se repete volta depois de concluída", () => {
    const vinculo = (status: string) => ({ taskId: "t1", status });
    expect(jaCriada({}, undefined)).toBe(false);
    expect(jaCriada({}, vinculo("pending"))).toBe(true);
    expect(jaCriada({}, vinculo("done"))).toBe(true);
    expect(jaCriada({ repete: true }, vinculo("pending"))).toBe(true);
    expect(jaCriada({ repete: true }, vinculo("done"))).toBe(false);
    expect(jaCriada({}, vinculo("cancelled"))).toBe(false);
  });
});

it("a verba que já roda inteira não é para ligar de novo", () => {
  const c = calcularCaminho(clinica, { ...NADA_MEDIDO, gastoCents: 100_000 });
  expect(fonte(c, "anuncios")).toMatchObject({ situacao: "manter", contatos: 0 });
  expect(fonte(c, "anuncios").porque).toMatch(/já está rodando/);
  expect(c.tarefas.find((t) => t.id === "F2.CA.34")!.titulo).toMatch(/já roda/);
  expect(c.ponte.map((d) => d.id)).not.toContain("anuncios");
});

describe("empresa zerada: nenhum contato e nenhuma venda", () => {
  const CRM_ZERADO = { contatos: 0, vendas: 0, contatosDeAnuncio: 0, gastoCents: 0 };
  const zeros = { G0a: v(0), G0b: v(0), G0c: v(0) };
  const metas = { G6: v(50_000), K11: v(1_000_000), K9: v(100_000) };

  it("ideia de negócio: zero é zero, e não 'falta medir'; só pede a meta e o ticket", () => {
    const c = calcularCaminho({ C6: v("ideia") }, CRM_ZERADO);
    expect(c.numeros.vendas).toEqual({ valor: 0, origem: "respondido" });
    expect(c.numeros.contatos).toEqual({ valor: 0, origem: "respondido" });
    expect(c.faltaMedir.map((x) => x.pergunta)).toEqual(["K11", "G6"]);
  });

  it("quem valida a oferta já vê o que a meta vai pedir depois", () => {
    const c = calcularCaminho({ C6: v("ideia"), ...metas }, CRM_ZERADO);
    expect(c.foco).toBe("validar");
    expect(c.depois).toEqual({ vendas: 20, contatos: 200, verbaCents: 500_000 });
    expect(c.usaHipotese).toBe(true);
    expect(calcularCaminho(clinica).depois).toBeNull();
  });

  it("zero venda sem dizer os contatos não vira zero contato, a não ser que o CRM também esteja zerado", () => {
    const r = { C6: v("vende"), ...zeros, ...metas };
    expect(calcularCaminho(r).numeros.contatos.valor).toBeNull();
    expect(calcularCaminho(r).motivo).toMatch(/não sabe quantos chegam/);
    expect(calcularCaminho(r, CRM_ZERADO).numeros.contatos).toEqual({ valor: 0, origem: "crm" });
  });

  it("0% de conversão sem nenhum contato não é medida: entra a hipótese", () => {
    const c = calcularCaminho({ C6: v("vende"), ...zeros, ...metas, K6: v(0), K10: v(0) });
    expect(c.numeros.conversao.origem).toBe("falta");
    expect(c.conversaoUsada).toBe(10);
  });

  it("faturamento zerado no ano basta para saber que não vende", () => {
    expect(numerosDaEmpresa({ K2: v(0) }, NADA_MEDIDO).vendas.valor).toBe(0);
    expect(numerosDaEmpresa({ K2: v(12_000_000), G6: v(100_000) }, NADA_MEDIDO).vendas).toEqual({
      valor: 10,
      origem: "calculado",
    });
  });

  it("chega contato e ninguém compra: o gráfico e o texto dizem o mesmo ganho", () => {
    const c = calcularCaminho({ C6: v("vende"), ...zeros, ...metas, K10: v(100) });
    expect(c.foco).toBe("vendas");
    expect(c.motivo).toMatch(/cerca de 20 vendas/);
    expect(c.ponte).toEqual([
      expect.objectContaining({ id: "hoje", vendas: 0 }),
      expect.objectContaining({ id: "conversao", vendas: 20 }),
    ]);
  });

  it("mais vendas do que contatos vira aviso, e não conversão de 100%", () => {
    const c = calcularCaminho({ C6: v("vende"), G0c: v(3), ...metas, K10: v(0) });
    expect(c.divergencia).toMatch(/não batem/);
    expect(c.numeros.conversao.valor).toBeNull();
  });

  it("ticket suposto (X7) e a meta chutada de antes (X8) fecham a conta, marcados como hipótese; o real vence", () => {
    const r = { C6: v("vende"), ...zeros, X7: v(40_000), X8: v(800_000) };
    const c = calcularCaminho(r);
    expect(c.alvo).toBe(20);
    expect(c.numeros.ticket).toEqual({ valor: 40_000, origem: "hipotese" });
    expect(c.usaHipotese).toBe(true);
    // continua pedindo o número de verdade
    expect(c.faltaMedir.map((x) => x.pergunta)).toEqual(expect.arrayContaining(["K11", "G6"]));
    const real = calcularCaminho({ ...r, ...metas });
    expect(real.numeros.ticket).toEqual({ valor: 50_000, origem: "respondido" });
    expect(real.numeros.metaMes).toEqual({ valor: 1_000_000, origem: "respondido" });
  });
});

describe("a meta com o que a empresa consegue receber", () => {
  const assessoria: RespostasDaFase0 = {
    ...clinica,
    G6: v(150_000),
    K11: v(1_500_000),
    K12: v(4),
    K13: v("mensal"),
    K15: v(300_000),
    G0a: v(1),
    G0b: v(1),
    G0c: v(1),
  };
  it("o plano pede só o que cabe por mês, e diz o prazo", () => {
    const c = calcularCaminho(assessoria);
    expect(c.plano).toMatchObject({ clientes: 8, porMes: 4, meses: 2 });
    expect(c.alvo).toBe(4);
    expect(c.contatosNecessarios).toBe(20);
    expect(c.motivo).toMatch(/4 clientes novos por mês, a meta chega em 2 meses/);
  });
  it("já entrando tudo o que cabe, o foco é segurar cliente, e não comprar contato", () => {
    const c = calcularCaminho({ ...assessoria, K12: v(1) });
    expect(c.foco).toBe("retencao");
    expect(c.motivo).toMatch(/chega em 8 meses/);
  });
  it("faturamento de hoje já na meta: escala", () => {
    expect(calcularCaminho({ ...assessoria, K15: v(1_600_000) }).foco).toBe("escala");
  });
  it("venda única que não cabe não vira prazo", () => {
    const c = calcularCaminho({ ...assessoria, K13: v("unico") });
    expect(c.plano).toMatchObject({ meses: null, teto: 600_000 });
  });
});

describe("contatos bons (MQL)", () => {
  const previsao = { ...clinica, K14: v(50) };
  it("no automático, a previsão vale até o CRM ter contatos classificados o bastante", () => {
    const n = (avaliados: number, mqls: number, modo = "crm") =>
      calcularCaminho({ ...previsao, K17: v(modo) }, { ...NADA_MEDIDO, avaliados, mqls }).numeros
        .mql;
    expect(n(0, 0)).toEqual({ valor: 50, origem: "respondido" });
    expect(n(19, 6)).toEqual({ valor: 50, origem: "respondido" });
    expect(n(100, 30)).toEqual({ valor: 30, origem: "crm" });
    expect(n(100, 30, "manual")).toEqual({ valor: 50, origem: "respondido" });
  });
  it("com a conversão medida, o MQL não muda os contatos da meta; sem ela, muda", () => {
    expect(calcularCaminho(previsao).contatosNecessarios).toBe(150);
    const { K6: _, ...semK6 } = previsao;
    const supoe = calcularCaminho({ ...semK6, G0a: v(0), G0b: v(0), G0c: v(0) });
    expect(supoe.conversaoUsada).toBe(5); // 50% bons × 10% deles
  });
  it("mais compra do que contato bom não bate", () => {
    expect(com({ K14: v(5) }).divergencia).toMatch(/seriam bons/);
  });
});

describe("de onde saem os números de hoje", () => {
  const crm = {
    contatos: 80,
    vendas: 8,
    contatosDeAnuncio: 40,
    gastoCents: 80_000,
    ticketCents: 70_000,
    recebidoCents: 560_000,
  };
  it("automático: o CRM vence a resposta, e o que ele não tem continua da resposta", () => {
    const n = com({ K17: v("crm") }).numeros;
    expect(n.vendas.valor).toBe(12);
    const lido = calcularCaminho({ ...clinica, K17: v("crm"), K14: v(50) }, crm).numeros;
    expect(lido).toMatchObject({
      contatos: { valor: 80, origem: "crm" },
      vendas: { valor: 8, origem: "crm" },
      conversao: { valor: 10 },
      ticket: { valor: 70_000, origem: "crm" },
      faturamento: { valor: 560_000, origem: "crm" },
      custoPorContato: { valor: 2_000, origem: "crm" },
      mql: { valor: 50, origem: "respondido" },
    });
  });
  it("manual: vale o que foi preenchido", () => {
    const n = calcularCaminho({ ...clinica, K17: v("manual") }, crm).numeros;
    expect(n).toMatchObject({ vendas: { valor: 12 }, ticket: { valor: 50_000 } });
  });
});

describe("cada fonte tem a sua qualidade", () => {
  const dos = (c: ReturnType<typeof com>, id: string) => c.origens.find((o) => o.id === id)!;
  const padrao = Object.fromEntries(
    Object.entries(clinica).filter(([id]) => !["K31", "K32", "K33", "K34"].includes(id)),
  );

  it("sem ninguém dizer, vale a estimativa de cada fonte; escrever vence", () => {
    const de = (r: RespostasDaFase0) => calcularCaminho(r).origens.map((o) => o.qualidade);
    expect(de(padrao)).toEqual([50, 30, 70, 10]);
    expect(de({ ...padrao, K31: v(100), K34: v(0) })).toEqual([100, 30, 70, 10]);
  });

  it("os mesmos contatos valem mais num anúncio que qualifica do que na prospecção fria", () => {
    const c = com({ K31: v(100), K34: v(10), K24: v(40) });
    expect(dos(c, "anuncios")).toMatchObject({ contatos: 40, mqls: 40, custoCents: 100_000 });
    expect(dos(c, "fria")).toMatchObject({ contatos: 40, mqls: 4, custoCents: 0 });
  });

  it("anúncio mais qualificado pede menos contatos e sai mais barato por cliente", () => {
    const [ruim, bom] = [25, 100].map((n) => com({ K31: v(n), K22: v(0) }));
    expect(bom!.mqlsNecessarios).toBe(ruim!.mqlsNecessarios);
    expect(bom!.contatosNecessarios!).toBeLessThan(ruim!.contatosNecessarios!);
    expect(bom!.naoFecha?.verbaCents ?? 0).toBeLessThan(ruim!.naoFecha!.verbaCents);
  });

  it("o custo das outras fontes entra no que cada cliente custa", () => {
    const semCusto = com({}).lucro!.custo!;
    expect(com({ K35: v(50_000) }).lucro!.custo!).toBeGreaterThan(semCusto);
  });
});

describe("as fontes definidas na conta da meta", () => {
  it("o número da pessoa vence a sugestão, muda a ponte e as tarefas; zero tira a fonte do plano", () => {
    const c = com({ K22: v(0), K24: v(50) });
    expect(fonte(c, "fria")).toMatchObject({ situacao: "ligar", contatos: 50 });
    expect(fonte(c, "conhecidos").situacao).toBe("espera");
    expect(c.ponte.map((d) => d.id)).toEqual(["hoje", "anuncios", "fria"]);
    expect(ids(c)).toContain("F2.CA.41");
    expect(ids(c)).not.toContain("F2.CA.38");
  });
  it("definir uma fonte diminui a sugestão das outras", () => {
    const de = (c: ReturnType<typeof com>, id: string) => c.origens.find((o) => o.id === id)!;
    expect(de(com({}), "conhecidos")).toMatchObject({ contatos: 50, definida: false });
    expect(de(com({ K23: v(30) }), "conhecidos").contatos).toBe(20);
    expect(de(com({ K23: v(30) }), "conteudo")).toMatchObject({ contatos: 30, definida: true });
  });
  it("combinar uma conversão melhor entra na ponte", () => {
    const c = com({ ...fontesIguais(100), K19: v(100), K20: v(25) });
    expect(c.contatosNecessarios).toBe(120);
    expect(c.ponte.find((d) => d.id === "conversao")!.vendas).toBe(3);
    expect(c.ponte.reduce((a, d) => a + d.vendas, 0)).toBe(30);
  });
});
