import { describe, expect, it } from "vitest";

import { padraoDoModelo } from "@/lib/agenda/modelos-de-atendimento";
import { lerDocumento } from "@/lib/anotacoes/documento";

import {
  acaoNoBancoSchema,
  aprovadas,
  chaveDaOferta,
  conteudoSchema,
  montarBanco,
  normalizar,
  respostaCompleta,
  tipoPeloTexto,
  type ItemDoBanco,
  type LinhaDoBanco,
} from "./banco";
import { BASE_DE_OBJECOES, ERROS_COMUNS } from "./base-de-objecoes";
import {
  LICOES,
  METODOS,
  falasDaEtapa,
  lerTextoDaLicao,
  licaoPorId,
  metodosEmVigor,
  opcoesDaLicao,
  textoDaLicaoSchema,
  textoDe,
} from "./metodos";
import { IDS_DAS_OBJECOES } from "./objecoes";
import {
  ROTEIRO_PRONTO,
  documentoDasEtapas,
  ehRoteiroPadrao,
  etapasDoDocumento,
  etapasDoModelo,
  marcaDoTexto,
  ordemDeApagar,
  pedacosDasEtapas,
} from "./roteiro";
import {
  escolherRodada,
  memoria,
  opcoesDaObjecao,
  resumoDoTreino,
  sorteador,
  type RespostaDoTreino,
} from "./treino";
import {
  MOMENTOS,
  TECNICAS,
  buscarTecnicas,
  lerTextoDaTecnica,
  tecnicasEmVigor,
  textoDaTecnica,
} from "./tecnicas";

const linha = (l: Partial<LinhaDoBanco> & { chave: string }): LinhaDoBanco => ({
  tipo: "preco",
  objecao: "Uma objeção",
  significado: "",
  resposta: "Uma resposta",
  pergunta: "",
  evitar: "",
  oferta: null,
  aprovada: true,
  oculta: false,
  ...l,
});
const montar = (x: Partial<Parameters<typeof montarBanco>[0]> = {}) =>
  montarBanco({ linhas: [], ofertas: [], ouvidas: [], ...x });

describe("a base da agência", () => {
  it("tem conteúdo que cabe no banco, sem repetir chave nem frase, em todos os tipos", () => {
    for (const { chave, ...c } of BASE_DE_OBJECOES) {
      expect(conteudoSchema.parse(c), chave).toMatchObject(c);
      expect(c.pergunta, chave).toMatch(/\?/);
    }
    const unicos = (xs: string[]) => new Set(xs).size === xs.length;
    expect(unicos(BASE_DE_OBJECOES.map((o) => o.chave))).toBe(true);
    expect(unicos(BASE_DE_OBJECOES.map((o) => normalizar(o.objecao)))).toBe(true);
    for (const t of IDS_DAS_OBJECOES) {
      if (t !== "outra") expect(BASE_DE_OBJECOES.some((o) => o.tipo === t)).toBe(true);
      expect(ERROS_COMUNS[t].length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("montarBanco", () => {
  it("sem nada da empresa, é a base inteira e tudo está aprovado", () => {
    const { itens, escondidas } = montar();
    expect(itens).toHaveLength(BASE_DE_OBJECOES.length);
    expect(aprovadas(itens)).toHaveLength(itens.length);
    expect(escondidas).toEqual([]);
  });
  it("o ajuste vale por cima, a escondida sai e a da empresa vem primeiro", () => {
    const { itens, escondidas } = montar({
      linhas: [
        linha({ chave: "minha:1", objecao: "Só atende de manhã?" }),
        linha({ chave: "base:esta-caro", objecao: "Tá caro, hein", resposta: "Do nosso jeito" }),
        linha({ chave: "base:vou-pensar", objecao: "Vou pensar e te aviso.", oculta: true }),
      ],
    });
    expect(itens[0]).toMatchObject({ chave: "minha:1", origem: "minha", ajustada: false });
    expect(itens.find((i) => i.chave === "base:esta-caro")).toMatchObject({
      resposta: "Do nosso jeito",
      ajustada: true,
    });
    expect(itens.some((i) => i.chave === "base:vou-pensar")).toBe(false);
    expect(escondidas).toEqual([{ chave: "base:vou-pensar", objecao: "Vou pensar e te aviso." }]);
  });
  it("a objeção da oferta entra com a oferta dela; a que já existe no banco não se repete", () => {
    const oferta = {
      chave: "produtos-e-ofertas/oferta/x",
      titulo: "Plano X",
      objecoes: [
        { objecao: "O valor está alto para mim", resposta: "Vamos ver juntos" },
        { objecao: "Está caro!", resposta: "Outra" },
        { objecao: "E o estacionamento?", resposta: "" },
      ],
    };
    const { itens } = montar({ ofertas: [oferta] });
    const daOferta = itens.filter((i) => i.origem === "oferta");
    expect(daOferta.map((i) => [i.tipo, i.situacao])).toEqual([
      ["preco", "aprovada"],
      ["outra", "falta"],
    ]);
    expect(daOferta[0]!.oferta).toBe(oferta.chave);
    // A oferta mudou de texto: o ajuste gravado continua no banco.
    const chave = chaveDaOferta(oferta.chave, "O valor está alto para mim");
    expect(
      montar({ linhas: [linha({ chave, objecao: "O valor está alto" })] }).itens[0],
    ).toMatchObject({ chave, ajustada: false });
  });
  it("a ouvida na validação espera resposta; a sugestão espera o gerente; nenhuma vai para os jogos", () => {
    const { itens } = montar({
      ouvidas: [{ id: "c1", tipo: "tempo", frase: "Só depois das férias" }],
      linhas: [linha({ chave: "minha:2", aprovada: false })],
    });
    expect(itens.find((i) => i.chave === "validacao:c1")!.situacao).toBe("falta");
    expect(itens.find((i) => i.chave === "minha:2")!.situacao).toBe("sugestao");
    expect(aprovadas(itens)).toHaveLength(BASE_DE_OBJECOES.length);
  });
  it("só aceita chave de origem conhecida, e o palpite de tipo lê as palavras", () => {
    const c = { tipo: "preco", objecao: "x" };
    expect(acaoNoBancoSchema.safeParse({ acao: "salvar", ...c }).success).toBe(true);
    expect(acaoNoBancoSchema.safeParse({ acao: "salvar", chave: "zzz:1", ...c }).success).toBe(
      false,
    );
    expect(acaoNoBancoSchema.safeParse({ acao: "esconder", ...c }).success).toBe(false);
    expect(tipoPeloTexto("Preciso ver com minha esposa")).toBe("decisor");
    expect(tipoPeloTexto("Já tenho agência")).toBe("ja_tem");
    expect(tipoPeloTexto("Hmm")).toBe("outra");
  });
});

const r = (item: string, resultado: 0 | 1 | 2, em: string): RespostaDoTreino => ({
  jogo: "cartoes",
  item,
  tipo: "preco",
  resultado,
  em,
});
const AGORA = new Date("2026-12-29T15:00:00-03:00").getTime();

describe("o treino", () => {
  const itens = montar().itens.slice(0, 4) as ItemDoBanco[];
  const [a, b, c, d] = itens.map((i) => i.chave) as [string, string, string, string];

  it("traz primeiro a errada, depois a nunca vista, e deixa a acertada hoje por último", () => {
    const rodada = escolherRodada(
      itens,
      [
        r(a, 2, "2026-12-29T14:00:00-03:00"),
        r(b, 0, "2026-12-29T14:01:00-03:00"),
        r(c, 2, "2026-12-20T14:00:00-03:00"),
      ],
      AGORA,
      sorteador(1),
    );
    expect(rodada.map((i) => i.chave)).toEqual([b, d, c, a]);
  });
  it("acertar várias vezes no mesmo dia sobe um nível só; errar volta ao começo", () => {
    const dia = (n: number, h: number) => `2026-12-${n}T${h}:00:00-03:00`;
    const m = memoria([
      r(a, 2, dia(20, 10)),
      r(a, 2, dia(20, 11)),
      r(a, 2, dia(21, 10)),
      r(b, 2, dia(20, 10)),
      r(b, 0, dia(21, 10)),
    ]);
    expect(m.get(a)!.nivel).toBe(2);
    expect(m.get(b)!.nivel).toBe(0);
  });
  it("a múltipla escolha tem quatro caminhos diferentes e um certo", () => {
    for (const i of montar().itens) {
      const o = opcoesDaObjecao(i, sorteador(7));
      expect(o).toHaveLength(4);
      expect(new Set(o.map((x) => x.texto)).size).toBe(4);
      expect(o.filter((x) => x.certa).map((x) => x.texto)).toEqual([respostaCompleta(i)]);
    }
  });
  it("o resumo conta os dias seguidos, o acerto e o tipo mais fraco", () => {
    const x = resumoDoTreino(
      [
        r(a, 0, "2026-12-28T10:00:00-03:00"),
        r(b, 0, "2026-12-28T10:01:00-03:00"),
        r(c, 2, "2026-12-27T10:00:00-03:00"),
        r(c, 2, "2026-12-20T10:00:00-03:00"),
      ],
      AGORA,
    );
    expect(x).toEqual({ diasSeguidos: 2, hoje: 0, acerto: 50, treinarMais: "preco" });
    expect(resumoDoTreino([], AGORA)).toMatchObject({ diasSeguidos: 0, acerto: null });
  });
});

describe("o roteiro", () => {
  it("o modelo pronto passa pelo editor da Agenda e volta igual", () => {
    const doc = lerDocumento(JSON.parse(JSON.stringify(documentoDasEtapas(ROTEIRO_PRONTO))));
    expect(etapasDoDocumento(doc)).toEqual(ROTEIRO_PRONTO);
    const padrao = padraoDoModelo("vendas");
    expect(ehRoteiroPadrao(padrao)).toBe(true);
    expect(ehRoteiroPadrao({ ...padrao, blocos_do_modelo: doc })).toBe(false);
    expect(ehRoteiroPadrao({ ...padrao, roteiro: [{ titulo: "Oi", dica: "Fale oi" }] })).toBe(
      false,
    );
    // O espaço de anotações do modelo não tem fala: fica de fora do treino.
    expect(etapasDoModelo(padrao).map((e) => e.titulo)).not.toContain("Anotações");
  });
  it("apaga só palavras: pontuação e campos entre colchetes ficam", () => {
    const { etapas, total } = pedacosDasEtapas([
      { titulo: "A", falas: ["Oi, [nome da pessoa]! Custa R$ 1.500,00?", "Guarda-chuva."] },
    ]);
    const palavras = etapas[0]!.falas.flat().filter((p) => p.palavra !== null);
    expect(palavras.map((p) => p.texto)).toEqual(["Oi", "Custa", "R", "1.500,00", "Guarda-chuva"]);
    expect(total).toBe(5);
    expect(etapas[0]!.falas.map((f) => f.map((p) => p.texto).join(""))).toEqual([
      "Oi, [nome da pessoa]! Custa R$ 1.500,00?",
      "Guarda-chuva.",
    ]);
  });
  it("some cada palavra uma vez, sempre na mesma ordem para a mesma semente", () => {
    const ordem = ordemDeApagar(50, 9);
    expect([...ordem].sort((x, y) => x - y)).toEqual(Array.from({ length: 50 }, (_, i) => i));
    expect(ordemDeApagar(50, 9)).toEqual(ordem);
    expect(ordemDeApagar(50, 10)).not.toEqual(ordem);
    expect(marcaDoTexto([{ titulo: "", falas: ["a"] }])).not.toBe(
      marcaDoTexto([{ titulo: "", falas: ["b"] }]),
    );
  });
});

describe("técnicas", () => {
  it("cada uma cabe no limite de edição, tem id próprio aceito pelo banco e fala simples", () => {
    const ids = [...LICOES, ...TECNICAS].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TECNICAS) {
      const texto = textoDaTecnica(t);
      expect(lerTextoDaTecnica(JSON.stringify(texto)), t.id).toEqual(texto);
      expect(t.id).toMatch(/^vendas-tecnica-[a-z0-9-]{1,44}$/);
      expect(JSON.stringify(t), t.id).not.toMatch(/—/);
    }
    expect(MOMENTOS.every((m) => TECNICAS.some((t) => t.momento === m.id))).toBe(true);
    // Entram em etapas que existem no roteiro pronto.
    for (const m of MOMENTOS) expect(falasDaEtapa(ROTEIRO_PRONTO, m.etapa), m.id).not.toEqual([]);
    // A certa não se entrega pela posição.
    expect(new Set(TECNICAS.map((t) => opcoesDaLicao(t).findIndex((o) => o.certa))).size).toBe(3);
  });

  it("a edição da agência entra por cima, e texto estragado não derruba a original", () => {
    const t = TECNICAS[0]!;
    const editada = { ...textoDaTecnica(t), nome: "Outro nome" };
    expect(tecnicasEmVigor({ [t.id]: editada })[0]).toEqual({ ...t, nome: "Outro nome" });
    expect(lerTextoDaTecnica("{}")).toBeNull();
    // Uma lição não tem "quando usar": não serve de técnica.
    expect(lerTextoDaTecnica(JSON.stringify(textoDe(LICOES[0]!)))).toBeNull();
  });

  it.each([
    ["nota", "vendas-tecnica-zero-a-dez"],
    ["0 a 10", "vendas-tecnica-zero-a-dez"],
    ["SILENCIO preço", "vendas-tecnica-preco-e-silencio"],
    ["sócio", "vendas-tecnica-proximo-passo"],
    ["retomar motivo", "vendas-tecnica-motivo-novo"],
  ])("a busca por “%s” acha", (busca, id) => {
    const achadas = buscarTecnicas(TECNICAS, busca);
    expect(achadas.map((t) => t.id)).toContain(id);
    expect(achadas.length).toBeLessThan(TECNICAS.length);
  });
});

describe("métodos", () => {
  it("cada lição cabe no próprio limite de edição, tem id aceito pelo banco e fala simples", () => {
    expect(new Set(LICOES.map((l) => l.id)).size).toBe(LICOES.length);
    for (const l of LICOES) {
      expect(textoDaLicaoSchema.safeParse(textoDe(l)).success, l.id).toBe(true);
      // A mesma regra da tabela (0739): id e tamanho do texto.
      expect(l.id).toMatch(/^[a-z][a-z0-9-]{1,59}$/);
      expect(JSON.stringify(textoDe(l)).length).toBeGreaterThan(40);
      expect(JSON.stringify(l), l.id).not.toMatch(/—/);
    }
    expect(METODOS.map((m) => m.licoes.map((l) => l.letra).join(""))).toEqual([
      "SPIN",
      "CLOSER",
      "1234567",
      "123",
    ]);
  });

  it("o texto mais longo que a agência pode salvar cabe na tabela", () => {
    const x = (n: number) => '"'.repeat(n); // aspas dobram de tamanho no JSON
    const a = { texto: x(300), porque: x(300) };
    const maior = {
      nome: x(80),
      ideia: x(160),
      explicacao: x(1200),
      fale: x(500),
      evite: x(400),
      cena: x(400),
      certa: a,
      erradas: [a, a],
    };
    expect(textoDaLicaoSchema.safeParse(maior).success).toBe(true);
    expect(JSON.stringify(maior).length).toBeLessThanOrEqual(20_000);
  });

  it("a edição da agência vale por cima; texto estragado no banco não derruba a lição", () => {
    const l = LICOES[0]!;
    const editada = { ...textoDe(l), nome: "Do meu jeito" };
    const lida = lerTextoDaLicao(JSON.stringify(editada))!;
    expect(metodosEmVigor({ [l.id]: lida })[0]!.licoes[0]).toMatchObject({
      nome: "Do meu jeito",
      letra: "S",
      etapa: l.etapa,
    });
    expect(lerTextoDaLicao("{")).toBeNull();
    expect(lerTextoDaLicao('{"nome":"só isso"}')).toBeNull();
  });

  it("o exercício tem uma certa, na mesma ordem sempre, e a certa não cai sempre no mesmo lugar", () => {
    for (const l of LICOES) {
      expect(opcoesDaLicao(l).filter((o) => o.certa)).toHaveLength(1);
      expect(opcoesDaLicao(l)).toEqual(opcoesDaLicao(l));
    }
    expect(new Set(LICOES.map((l) => opcoesDaLicao(l).findIndex((o) => o.certa))).size).toBe(3);
  });

  it("toda lição acha a sua etapa no roteiro pronto, e “Objeção” acha “Objeções”", () => {
    for (const l of LICOES)
      expect(falasDaEtapa(ROTEIRO_PRONTO, l.etapa).length, l.id).toBeGreaterThan(0);
    expect(falasDaEtapa([{ titulo: "5. Objeções", falas: ["oi"] }], "Objeção")).toEqual(["oi"]);
    expect(falasDaEtapa([{ titulo: "Outra", falas: ["oi"] }], "Objeção")).toEqual([]);
    expect(licaoPorId("vendas-spin-problema")?.nome).toBe("Problema");
  });
});
