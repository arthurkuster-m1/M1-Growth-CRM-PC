import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ custo: vi.fn(), cambio: vi.fn() }));
vi.mock("@/lib/ai/cost", () => ({ computeCost: m.custo }));
vi.mock("@/lib/dashboards/cambio", () => ({ resolverCambio: m.cambio }));

import { custoDaChamada, tetoAtingido } from "./uso";

beforeEach(() => {
  m.custo.mockReset().mockResolvedValue(100);
  m.cambio.mockReset().mockResolvedValue({ taxa: 5, origem: "automatica", iofPct: 10 });
});

it("o custo é em reais, com IOF", async () => {
  expect(await custoDaChamada("x", 1, 1)).toBeCloseTo(550);
});

it("sem cotação ou sem preço no catálogo, o custo nunca é zero", async () => {
  m.custo.mockResolvedValue(0);
  m.cambio.mockResolvedValue({ taxa: null, origem: "indisponivel", iofPct: 0 });
  expect(await custoDaChamada("claude-sonnet-5-5", 1_000_000, 0)).toBeCloseTo(200 * 6.5);
  expect(await custoDaChamada("outro", 1_000_000, 0)).toBeCloseTo(300 * 6.5);
});

it("o teto soma além das primeiras 1.000 chamadas", async () => {
  const linhas = Array.from({ length: 1500 }, () => ({ custo_cents: "1" }));
  const admin = (teto: number | null) =>
    ({
      from: () => {
        const q: Record<string, unknown> = {};
        for (const f of ["select", "eq", "gte", "order"]) q[f] = () => q;
        q.maybeSingle = async () => ({ data: { teto_mensal_cents: teto } });
        q.range = async (de: number, ate: number) => ({
          data: linhas.slice(de, ate + 1),
          error: null,
        });
        return q;
      },
    }) as never;
  expect(await tetoAtingido(admin(1500), "c")).toBe(true);
  expect(await tetoAtingido(admin(1501), "c")).toBe(false);
  expect(await tetoAtingido(admin(null), "c")).toBe(false);
});
