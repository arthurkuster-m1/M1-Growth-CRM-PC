import { describe, expect, it } from "vitest";

import { montarBanco, type LinhaDoBanco } from "./banco";
import { acharNoBanco, daOferta, instrucoesNaHora, lerRespostaNaHora } from "./na-hora";
import { TECNICAS } from "./tecnicas";

const base = montarBanco({ linhas: [], ofertas: [], ouvidas: [] }).itens;
const linha = (chave: string, extra: Partial<LinhaDoBanco> = {}): LinhaDoBanco => ({
  chave,
  tipo: "outra",
  objecao: chave,
  significado: "",
  resposta: "Uma resposta",
  pergunta: "",
  evitar: "",
  oferta: null,
  aprovada: true,
  oculta: false,
  ...extra,
});

describe("achar no banco pelo que o cliente falou", () => {
  it.each([
    ["achei caro", "Está caro."],
    ["vou pensar com calma e te falo", "Vou pensar e te aviso."],
    ["preciso falar com minha esposa", "Preciso falar com meu sócio."],
    ["me manda no whatsapp", "Me manda por mensagem que eu vejo."],
    ["vocês dão desconto?", "Você consegue fazer um desconto?"],
    ["já paguei uma agência e não deu certo", "Já tentei algo parecido e não deu certo."],
  ])("“%s”", (ouviu, esperada) => {
    expect(acharNoBanco(base, ouviu)[0]).toMatchObject({
      item: { objecao: esperada },
      certeza: true,
    });
  });

  it("com outras palavras, traz o assunto, mas não abre nada sozinho", () => {
    const achadas = acharNoBanco(base, "tô sem grana");
    expect(achadas.length).toBeGreaterThan(0);
    expect(achadas.every((x) => x.item.tipo === "preco" && !x.certeza)).toBe(true);
  });

  it("uma palavra solta em comum mostra a objeção, mas não abre", () => {
    expect(acharNoBanco(base, "e se eu quiser sair do contrato antes?")[0]).toMatchObject({
      item: { objecao: "Tenho contrato com outra empresa até o fim do ano." },
      certeza: false,
    });
  });

  it("palavra comum não vira resposta errada", () => {
    expect(acharNoBanco(base, "nunca ouvi falar de vocês")).toEqual([]);
    expect(acharNoBanco(base, "asdf")).toEqual([]);
  });

  it("uma recapitulação longa não abre resposta sozinha: quem acha a dúvida é a IA", () => {
    const fala =
      "então você me disse que hoje os pacientes chegam só por indicação, que a recepção demora para " +
      "responder, que o investimento parece caro e que precisa conversar com o sócio antes, é isso?";
    const achadas = acharNoBanco(base, fala);
    expect(achadas.length).toBeGreaterThan(0);
    expect(achadas.some((x) => x.certeza)).toBe(false);
  });

  it("só entram as aprovadas, as gerais e as da oferta escolhida", () => {
    const { itens } = montarBanco({
      linhas: [
        linha("minha:1", { oferta: "o1" }),
        linha("minha:2", { oferta: "o2" }),
        linha("minha:3", { aprovada: false }),
        linha("minha:4"),
      ],
      ofertas: [],
      ouvidas: [],
    });
    const chaves = (o: string | null) =>
      daOferta(itens, o).flatMap((i) => (i.origem === "minha" ? [i.chave] : []));
    expect(chaves("o1")).toEqual(["minha:1", "minha:4"]);
    expect(chaves(null)).toEqual(["minha:1", "minha:2", "minha:4"]);
  });
});

describe("a resposta da IA", () => {
  it("aponta uma pronta pelo número", () => {
    expect(lerRespostaNaHora('{"pronta": 2}', base, null)).toEqual({
      pronta: base[1],
      nova: null,
      tecnica: null,
    });
  });
  it("ou traz uma nova, ligada à oferta; número que não existe ou resposta vazia não vale", () => {
    const nova = { pronta: null, tipo: "tempo", objecao: "Demora?", resposta: "Vou confirmar." };
    expect(lerRespostaNaHora(`Claro! ${JSON.stringify(nova)}`, base, "o1")?.nova).toMatchObject({
      objecao: "Demora?",
      oferta: "o1",
      evitar: "",
    });
    expect(lerRespostaNaHora('{"pronta": 999}', base, null)).toBeNull();
    expect(lerRespostaNaHora(JSON.stringify({ ...nova, resposta: "" }), base, null)).toBeNull();
    expect(lerRespostaNaHora("Não sei.", base, null)).toBeNull();
  });
  it("a técnica só vale quando existe", () => {
    const ler = (tecnica: string) =>
      lerRespostaNaHora(JSON.stringify({ pronta: 1, tecnica }), base, null)?.tecnica;
    expect(ler(TECNICAS[0]!.id)).toBe(TECNICAS[0]!.id);
    expect(ler("inventada")).toBeNull();
  });
  it("sem oferta escolhida, diz que não foi informada", () => {
    expect(instrucoesNaHora(null, base)).toContain("(não informado)");
  });
});
