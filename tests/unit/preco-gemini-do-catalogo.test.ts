import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { precoDoModelo } from "@/lib/agent-engine/edge/llm/pricing";
import { MODELO_PADRAO } from "@/lib/guia/estudos";

/**
 * Modelo Gemini no catálogo sem preço no `pricing.ts` grava `cost_cents` nulo: o gasto
 * aparece zerado e o teto mensal nunca dispara. Era o caso de TODOS até a 0722.
 */
const baseline = readFileSync(join(process.cwd(), "supabase", "baseline.sql"), "utf8");
const precos = new Map<string, [number, number]>();
for (const bloco of baseline.split(/\ninsert into /).slice(1)) {
  if (!bloco.startsWith("public.ai_pricing")) continue;
  for (const m of bloco.matchAll(/\('(gemini-[^']+)',\s*(\d+),\s*(\d+),/g)) {
    if (m[1]!.includes("embedding")) continue;
    precos.set(m[1]!, [Number(m[2]), Number(m[3])]);
  }
}

describe("todo Gemini do catálogo tem preço no motor", () => {
  it("lê o catálogo de verdade", () => {
    expect(precos.has("gemini-3.8-flash")).toBe(true);
  });

  it.each([...precos])("%s cobra no motor o mesmo que no catálogo", (modelo, [entrada, saida]) => {
    const p = precoDoModelo(modelo);
    expect(p, `${modelo} sem preço em pricing.ts`).toBeDefined();
    expect([Math.round(p!.input * 100), Math.round(p!.output * 100)]).toEqual([entrada, saida]);
  });

  it("o modelo dos estudos com Google tem preço", () => {
    expect(precoDoModelo(MODELO_PADRAO.google!)).toBeDefined();
  });
});
