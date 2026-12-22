import { describe, expect, it } from "vitest";
import { aplicarEstilo, colarCelulas, copiarCelulas, type DadosContas, dadosIniciais, estiloDeCores, hexDaCor, redimensionarContas, redimensionarMatriz, sanearVisual, TIPOS_VISUAIS, textoDoVisual, urlSegura } from "@/lib/anotacoes/blocosVisuais";
import { lerDocumento } from "@/lib/anotacoes/documento";
import { textoDoDocumento } from "@/lib/anotacoes/busca";

describe("sanearVisual", () => {
  it("dado ruim vira o padrão, sem lançar", () => {
    for (const t of TIPOS_VISUAIS) {
      for (const ruim of [null, undefined, 5, "x", [], { itens: "não" }]) expect(() => sanearVisual(t, ruim)).not.toThrow();
      expect(sanearVisual(t, null)).toEqual(dadosIniciais(t));
    }
  });
  it("corta tamanhos e quantidades, sem apagar espaços da digitação", () => {
    const f = sanearVisual("fluxo", { itens: Array.from({ length: 50 }, () => ({ titulo: " a ", texto: "x".repeat(999) })) });
    expect(f.itens).toHaveLength(24);
    expect(f.itens[0].titulo).toBe(" a ");
    expect(f.itens[0].texto).toHaveLength(200);
  });
  it("matriz: tamanho de 1 a 6 e células sempre no número certo", () => {
    const m = sanearVisual("matriz", { linhas: 99, colunas: 0, celulas: [{ titulo: "a" }] });
    expect(m.linhas).toBe(6);
    expect(m.colunas).toBe(1);
    expect(m.celulas).toHaveLength(6);
    expect(m.celulas[0].titulo).toBe("a");
  });
  it("contas: grade completa mesmo com dado torto", () => {
    const c = sanearVisual("contas", { linhas: 2, colunas: 3, celulas: [["1"], "x", ["a", "b", "c", "d"]] });
    expect(c.celulas).toEqual([["1", "", ""], ["", "", ""]]);
  });
  it("prompt aceita o campo antigo `prompt`", () => {
    expect(sanearVisual("prompt", { titulo: "t", prompt: "oi" }).texto).toBe("oi");
  });
});

describe("redimensionar", () => {
  it("a matriz cresce e encolhe mantendo cada célula no seu lugar", () => {
    const m = sanearVisual("matriz", { linhas: 2, colunas: 2, celulas: [{ titulo: "a" }, { titulo: "b" }, { titulo: "c" }, { titulo: "d" }] });
    const maior = redimensionarMatriz(m, 3, 3);
    expect(maior.celulas).toHaveLength(9);
    expect(maior.celulas.map((c) => c.titulo)).toEqual(["a", "b", "", "c", "d", "", "", "", ""]);
    expect(redimensionarMatriz(maior, 2, 2).celulas.map((c) => c.titulo)).toEqual(["a", "b", "c", "d"]);
    expect(redimensionarMatriz(m, 9, 9).linhas).toBe(6);
  });
  it("a tabela de contas cresce e encolhe", () => {
    const c = { linhas: 2, colunas: 2, celulas: [["1", "2"], ["3", "4"]] };
    expect(redimensionarContas(c, 3, 2).celulas).toEqual([["1", "2"], ["3", "4"], ["", ""]]);
    expect(redimensionarContas(c, 1, 1).celulas).toEqual([["1"]]);
  });
});

describe("urlSegura", () => {
  it("só http(s); domínio sem esquema ganha https", () => {
    expect(urlSegura("https://a.com/x")).toBe("https://a.com/x");
    expect(urlSegura("www.a.com")).toBe("https://www.a.com");
    expect(urlSegura("a.com:8080/x")).toBe("https://a.com:8080/x");
    expect(urlSegura("javascript:alert(1)")).toBeNull();
    expect(urlSegura("data:text/html,x")).toBeNull();
    expect(urlSegura("mailto:a@b.com")).toBeNull();
    expect(urlSegura("oi tudo bem")).toBeNull();
    expect(urlSegura("")).toBeNull();
  });
});

describe("no documento", () => {
  it("os blocos sobrevivem à leitura e entram na busca", () => {
    const doc = lerDocumento([
      { type: "fluxo", attrs: { dados: { itens: [{ titulo: "Captar", texto: "anúncio" }] } } },
      { type: "contas", attrs: { dados: { linhas: 1, colunas: 2, celulas: [["Aluguel", "=1+1"]] } } },
      { type: "links", attrs: { dados: "lixo" } },
    ]);
    expect(doc.map((n) => n.type)).toEqual(["fluxo", "contas", "links"]);
    expect(doc[2].attrs?.dados).toEqual(dadosIniciais("links"));
    const t = textoDoDocumento(doc);
    expect(t).toContain("Captar — anúncio");
    expect(t).toContain("Aluguel");
    expect(textoDoVisual("contas", doc[1].attrs?.dados)).not.toContain("=");
  });
});

describe("cores dos blocos", () => {
  it("guarda só cor válida (nome da paleta ou hex) e não suja o dado de quem não pintou", () => {
    const f = sanearVisual("fluxo", { itens: [{ titulo: "a", texto: "", cor: "verde", borda: "#FF0000" }, { titulo: "b", texto: "", cor: "javascript:x", borda: "url(x)" }, { titulo: "c", texto: "" }] });
    expect(f.itens[0]).toMatchObject({ cor: "verde", borda: "#FF0000" });
    expect(f.itens[1]).toEqual({ titulo: "b", texto: "" });
    expect("cor" in f.itens[2]).toBe(false);
  });
  it("vale em números, links, cartões, pirâmide, matriz e prompt", () => {
    expect(sanearVisual("numeros", { itens: [{ valor: "1", rotulo: "", detalhe: "", cor: "azul" }] }).itens[0].cor).toBe("azul");
    expect(sanearVisual("links", { itens: [{ rotulo: "", url: "", borda: "rosa" }] }).itens[0].borda).toBe("rosa");
    expect(sanearVisual("cartoes", { itens: [{ titulo: "", texto: "", cor: "#00ff00" }] }).itens[0].cor).toBe("#00ff00");
    expect(sanearVisual("piramide", { itens: [{ titulo: "", texto: "", cor: "roxo" }] }).itens[0].cor).toBe("roxo");
    expect(sanearVisual("matriz", { celulas: [{ titulo: "", texto: "", cor: "laranja" }] }).celulas[0].cor).toBe("laranja");
    expect(sanearVisual("prompt", { titulo: "", texto: "x", cor: "cinza", borda: "nao-existe" })).toMatchObject({ cor: "cinza" });
  });
  it("contas: grade de cores acompanha o tamanho, e só existe se alguma célula tem cor", () => {
    const c = sanearVisual("contas", { linhas: 2, colunas: 2, celulas: [["", ""], ["", ""]], cores: [["verde", "x"], []] });
    expect(c.cores).toEqual([["verde", ""], ["", ""]]);
    expect(sanearVisual("contas", { linhas: 1, colunas: 1, celulas: [[""]], cores: [[""]] }).cores).toBeUndefined();
    expect(redimensionarContas(c, 3, 3).cores).toHaveLength(3);
    expect(redimensionarContas(c, 1, 1).cores).toEqual([["verde"]]);
  });
  it("converte para CSS", () => {
    expect(hexDaCor("azul")).toBe("#3b6fd4");
    expect(hexDaCor("#ABCDEF")).toBe("#abcdef");
    expect(hexDaCor("x")).toBeNull();
    expect(estiloDeCores({ cor: "verde", borda: "#112233" })).toEqual({ background: "color-mix(in srgb, #3f9a5f 20%, var(--color-surface))", borderColor: "#112233" });
    expect(estiloDeCores(undefined)).toEqual({});
  });
  it("contas: estilos da célula — só o que vale, na grade do tamanho, e só existe se alguém tem estilo", () => {
    const c = sanearVisual("contas", { linhas: 2, colunas: 2, celulas: [["", ""], ["", ""]], estilos: [[{ n: true, f: "reais", t: "vermelho", a: "d", i: "sim", x: 1 }, { f: "hex", t: "#zzz", a: "x" }], "torto"] });
    expect(c.estilos).toEqual([[{ n: true, f: "reais", t: "vermelho", a: "d" }, {}], [{}, {}]]);
    expect(sanearVisual("contas", { linhas: 1, colunas: 1, celulas: [[""]], estilos: [[{}]] }).estilos).toBeUndefined();
    expect(redimensionarContas(c, 3, 3).estilos).toHaveLength(3);
    expect(redimensionarContas(c, 1, 1).estilos).toEqual([[{ n: true, f: "reais", t: "vermelho", a: "d" }]]);
  });
  it("contas: aplicarEstilo mexe só nas células pedidas e limpa o dado quando nada sobra", () => {
    const base = sanearVisual("contas", { linhas: 2, colunas: 2, celulas: [["1", "2"], ["3", "4"]] });
    const negrito = aplicarEstilo(base, (l) => l === 0, (e) => ({ ...e, n: true }));
    expect(negrito.estilos).toEqual([[{ n: true }, { n: true }], [{}, {}]]);
    const reais = aplicarEstilo(negrito, (l, c) => l === 0 && c === 1, (e) => ({ ...e, f: "reais" }));
    expect(reais.estilos?.[0][1]).toEqual({ n: true, f: "reais" });
    expect(aplicarEstilo(reais, () => true, () => ({})).estilos).toBeUndefined();
  });
});

describe("copiar e colar células de Contas", () => {
  const origem: DadosContas = { linhas: 2, colunas: 2, celulas: [["10", "x"], ["", ""]], cores: [["amarelo", ""], ["", ""]], estilos: [[{ n: true, f: "reais" }, {}], [{}, {}]] };
  const alvo: DadosContas = { linhas: 2, colunas: 2, celulas: [["a", "b"], ["c", "d"]], cores: [["azul", ""], ["", ""]], estilos: [[{ i: true }, {}], [{}, {}]] };
  const f = { l1: 0, l2: 0, c1: 0, c2: 0 };
  it("cola tudo: texto, cor e estilo iguais", () => {
    const r = colarCelulas(alvo, copiarCelulas(origem, f), 1, 1, "tudo");
    expect(r.celulas[1][1]).toBe("10"); expect(r.cores?.[1][1]).toBe("amarelo"); expect(r.estilos?.[1][1]).toEqual({ n: true, f: "reais" });
    expect(r.cores?.[0][0]).toBe("azul");
  });
  it("só texto mantém a formatação do destino", () => {
    const r = colarCelulas(alvo, copiarCelulas(origem, f), 0, 0, "texto");
    expect(r.celulas[0][0]).toBe("10"); expect(r.cores?.[0][0]).toBe("azul"); expect(r.estilos?.[0][0]).toEqual({ i: true });
  });
  it("só formatação mantém o texto e troca cor e estilo", () => {
    const r = colarCelulas(alvo, copiarCelulas(origem, f), 0, 0, "formato");
    expect(r.celulas[0][0]).toBe("a"); expect(r.cores?.[0][0]).toBe("amarelo"); expect(r.estilos?.[0][0]).toEqual({ n: true, f: "reais" });
  });
  it("formatação de célula sem cor limpa o destino", () => {
    const r = colarCelulas(alvo, copiarCelulas(origem, { l1: 1, l2: 1, c1: 1, c2: 1 }), 0, 0, "formato");
    expect(r.cores).toBeUndefined(); expect(r.estilos).toBeUndefined();
  });
  it("uma célula preenche toda a seleção e a tabela cresce se o bloco passa da borda", () => {
    const r = colarCelulas(alvo, copiarCelulas(origem, f), 0, 0, "tudo", { l1: 0, l2: 1, c1: 0, c2: 1 });
    expect(r.celulas).toEqual([["10", "10"], ["10", "10"]]);
    const g = colarCelulas(alvo, copiarCelulas(origem, { l1: 0, l2: 1, c1: 0, c2: 1 }), 1, 1, "tudo");
    expect(g.linhas).toBe(3); expect(g.colunas).toBe(3); expect(g.cores?.[1][1]).toBe("amarelo");
  });
});
