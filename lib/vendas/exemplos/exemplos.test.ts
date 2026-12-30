import { describe, expect, it } from "vitest";

import { LICOES, METODOS, metodosEmVigor, textoDaLicaoSchema, textoDe } from "../metodos";
import { SITUACOES } from "../situacoes";
import { sorteador, type RespostaDoTreino } from "../treino";
import { EXEMPLOS, cartasDoMetodo, opcoesDaCarta, quantasSabe } from "./index";

const cartas = METODOS.flatMap(cartasDoMetodo);
/** Em quantas a resposta certa é a mais comprida: perto de um terço é o acaso. */
const entregues = (xs: ReadonlyArray<(typeof cartas)[number] | Situacao>) =>
  xs.filter((x) => x.certa.texto.length > Math.max(...x.erradas.map((e) => e.texto.length)))
    .length / xs.length;
type Situacao = (typeof SITUACOES)[number]["momentos"][number];

describe("os exemplos dos métodos", () => {
  it("são dez por lição, em todas as lições, sem repetir cena nem chave", () => {
    expect(Object.keys(EXEMPLOS).sort()).toEqual(LICOES.map((l) => l.id).sort());
    for (const l of LICOES)
      expect(
        cartas.filter((c) => c.licao === l.id),
        l.id,
      ).toHaveLength(10);
    expect(new Set(cartas.map((c) => c.cena)).size).toBe(cartas.length);
    expect(new Set(cartas.map((c) => c.chave)).size).toBe(cartas.length);
  });
  it("cabem nos limites de uma lição, com três caminhos diferentes e sem travessão", () => {
    for (const c of cartas) {
      const base = textoDe(LICOES.find((l) => l.id === c.licao)!);
      const r = textoDaLicaoSchema.safeParse({
        ...base,
        cena: c.cena,
        certa: c.certa,
        erradas: [...c.erradas],
      });
      expect(r.success, c.cena).toBe(true);
      const caminhos = [c.certa, ...c.erradas];
      expect(new Set(caminhos.map((x) => x.texto)).size, c.cena).toBe(3);
      expect(JSON.stringify(c)).not.toContain("—");
    }
  });
  it("o tamanho da resposta não entrega a certa, nem aqui nem nas situações", () => {
    expect(entregues(cartas.filter((c) => c.chave.startsWith("exemplo:")))).toBeLessThan(0.45);
    expect(entregues(SITUACOES.flatMap((s) => s.momentos))).toBeLessThan(0.45);
  });
  it("a primeira carta é o exercício da lição, com o texto que a agência editou", () => {
    const l = LICOES[0]!;
    const editada = {
      ...textoDe(l),
      nome: "Cenário",
      certa: { texto: "Oi", porque: "Porque sim" },
    };
    const [primeira, segunda] = cartasDoMetodo(metodosEmVigor({ [l.id]: editada })[0]!);
    expect(primeira).toMatchObject({ chave: `licao:${l.id}`, rotulo: "SPIN · Cenário" });
    expect(primeira!.certa.texto).toBe("Oi");
    expect(segunda!.chave).toBe(`exemplo:${l.id}:2`);
  });
  it("embaralha as opções e conta o que a pessoa sabe", () => {
    const c = cartas[1]!;
    const onde = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((s) => opcoesDaCarta(c, sorteador(s)).findIndex((o) => o.certa)),
    );
    expect(onde.size).toBeGreaterThan(1);
    const r = (item: string, resultado: 0 | 2, em: string): RespostaDoTreino => ({
      jogo: "cartoes",
      item,
      tipo: null,
      resultado,
      em,
    });
    const respostas = [
      r(cartas[0]!.chave, 2, "2026-01-01T10:00:00Z"),
      r(c.chave, 2, "2026-01-01T10:00:00Z"),
      r(c.chave, 0, "2026-01-02T10:00:00Z"),
    ];
    expect(quantasSabe(cartas, respostas)).toBe(1);
  });
});

it("são 50 situações, sem repetir", () => {
  expect(SITUACOES).toHaveLength(50);
  expect(new Set(SITUACOES.map((s) => s.id)).size).toBe(50);
  expect(new Set(SITUACOES.map((s) => s.titulo)).size).toBe(50);
});
