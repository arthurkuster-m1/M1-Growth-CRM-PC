import { describe, expect, it } from "vitest";

import { passoPorId } from "./catalogo";
import {
  ACOES,
  AREAS_DA_FASE,
  FASES_DA_TRILHA,
  MOTORES,
  acaoPorId,
  acoesDaFase,
  type FaseDaTrilha,
} from "./trilha";

describe("catálogo da trilha (o plano em código)", () => {
  it("não repete id de ação nem de configuração", () => {
    const ids = ACOES.flatMap((x) => [x.id, ...(x.configuracoes ?? []).map((c) => c.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("o id diz a fase e a área da ação, e a área existe na fase", () => {
    for (const x of ACOES) {
      expect(x.id, x.id).toMatch(/^F[123]\.(ON|PO|MK|VE|FI|MO|CS|GT)\.\d{2}$/);
      expect(x.id.startsWith(`F${x.fase}.`), x.id).toBe(true);
      expect(AREAS_DA_FASE[x.fase], x.id).toContain(x.area);
    }
  });

  it("toda ação aponta para um passo do Guia que existe (ou nenhum)", () => {
    for (const x of ACOES) {
      if (x.passo) expect(passoPorId(x.passo), `${x.id} → ${x.passo}`).toBeDefined();
      for (const c of x.configuracoes ?? []) {
        if (c.passo) expect(passoPorId(c.passo), `${c.id} → ${c.passo}`).toBeDefined();
      }
    }
  });

  it("o prazo faz sentido: dias começam em 1 e não andam para trás", () => {
    for (const x of ACOES) {
      if ("dias" in x.prazo) {
        const [ini, fim] = x.prazo.dias;
        expect(ini, x.id).toBeGreaterThanOrEqual(1);
        expect(fim, x.id).toBeGreaterThanOrEqual(ini);
      }
    }
  });

  it("todo motor citado existe", () => {
    const motores = new Set<string>(MOTORES.map((m) => m.id));
    for (const x of ACOES) if (x.motor) expect(motores.has(x.motor), x.id).toBe(true);
  });

  it("a lista de cada fase só tem áreas daquela fase, na ordem do plano", () => {
    for (const fase of FASES_DA_TRILHA) {
      const ordem = AREAS_DA_FASE[fase];
      const vistas = acoesDaFase(fase).map((x) => ordem.indexOf(x.area));
      expect(vistas.includes(-1)).toBe(false);
      expect([...vistas].sort((a, b) => a - b)).toEqual(vistas);
    }
  });

  it("guarda a contagem aprovada de ações por fase (barra perda acidental)", () => {
    const contagem = (f: FaseDaTrilha) => acoesDaFase(f).length;
    expect([contagem(1), contagem(2), contagem(3)]).toEqual([37, 52, 42]);
  });

  it("acaoPorId acha a ação e devolve undefined para id que não existe", () => {
    expect(acaoPorId("F1.ON.01")?.titulo).toMatch(/Raio-X/);
    expect(acaoPorId("F9.XX.99")).toBeUndefined();
  });

  it("a validação da oferta em conversa é opcional (decisão do Arthur)", () => {
    expect(acaoPorId("F1.PO.09")?.opcional).toBe(true);
  });

  it("nunca pede senha: acesso de rede social é pelo Business Manager", () => {
    const textos = ACOES.flatMap((x) => [x.titulo, ...(x.configuracoes ?? []).map((c) => c.texto)]);
    expect(textos.some((t) => /senha de acesso/i.test(t))).toBe(false);
    expect(textos.some((t) => /Business Manager/.test(t))).toBe(true);
  });
});
