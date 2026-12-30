import { expect, it, vi } from "vitest";

const from = vi.fn();
vi.mock("@/lib/vendas/guardado", async (original) => ({
  ...(await original<object>()),
  portaDeVendas: async () => ({
    ok: true,
    requestId: "r",
    org: "o",
    userId: "u",
    gerente: false,
    db: { from },
  }),
}));

import { GET } from "./route";

it("vendedor não vê o treino dos colegas: recusa antes de ler qualquer coisa", async () => {
  expect((await GET()).status).toBe(403);
  expect(from).not.toHaveBeenCalled();
});
