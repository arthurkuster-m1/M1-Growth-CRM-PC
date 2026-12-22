import { describe, expect, it } from "vitest";
import { CORES_DOS_CARDS, corDaNota, ehCorDeCard } from "@/lib/anotacoes/cartao";

describe("cor do card", () => {
  it("sem escolha, a cor é sempre a mesma para a mesma página", () => {
    expect(corDaNota("abc123")).toEqual(corDaNota("abc123"));
    expect(corDaNota("abc123", null)).toEqual(corDaNota("abc123"));
  });
  it("a cor escolhida vale no lugar da automática", () => {
    const rosa = CORES_DOS_CARDS.find((c) => c.nome === "rosa")!;
    expect(corDaNota("abc123", "rosa")).toEqual([...rosa.par]);
  });
  it("nome desconhecido (ou lixo) volta para a automática", () => {
    expect(corDaNota("abc123", "xyz")).toEqual(corDaNota("abc123"));
    expect(ehCorDeCard("xyz")).toBe(false);
    expect(ehCorDeCard("azul")).toBe(true);
  });
  it("todas as cores têm nome único e um par de cores", () => {
    expect(new Set(CORES_DOS_CARDS.map((c) => c.nome)).size).toBe(CORES_DOS_CARDS.length);
    for (const c of CORES_DOS_CARDS) expect(c.par).toHaveLength(2);
  });
});
