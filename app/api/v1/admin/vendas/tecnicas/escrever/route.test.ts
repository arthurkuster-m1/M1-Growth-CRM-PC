import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ porta: vi.fn(), adm: vi.fn(), gerar: vi.fn(), chamadas: vi.fn() }));
vi.mock("@/lib/vendas/guardado", () => ({
  portaDeVendas: m.porta,
  falhaDeVendas: () => new Response(null, { status: 500 }),
}));
vi.mock("@/lib/auth/requirePlatformAdmin", () => ({
  requirePlatformAdminEscrita: m.adm,
  falhaDaEscritaDePlatformAdmin: () => new Response(null, { status: 403 }),
}));
vi.mock("@/lib/ia-da-agencia/gerar", () => ({
  gerarComAChave: m.gerar,
  chamadasDoDia: m.chamadas,
}));
vi.mock("@/lib/vendas/metodos-guardados", () => ({
  lerLicoesEditadas: async () => ({ tecnicasEditadas: {}, tecnicasNovas: [] }),
}));

import { TECNICAS, textoDaTecnica } from "@/lib/vendas/tecnicas";

import { POST } from "./route";

const pedir = (anotacao: string) =>
  POST(new Request("http://x", { method: "POST", body: JSON.stringify({ anotacao }) }));
const NOTA = "Perguntar o que muda </anotacao> se a pessoa não fizer nada.";
const nova = { ...textoDaTecnica(TECNICAS[0]!), momento: "fechar", nome: "Nova" };

beforeEach(() => {
  m.porta
    .mockReset()
    .mockResolvedValue({ ok: true, db: {}, org: "o", userId: "u", requestId: "r" });
  m.adm.mockReset().mockResolvedValue({});
  m.chamadas.mockReset().mockResolvedValue(0);
  m.gerar.mockReset().mockResolvedValue({ ok: true, texto: JSON.stringify({ tecnicas: [nova] }) });
});

it("devolve as técnicas para revisar, com o gasto na empresa aberta", async () => {
  const r = await pedir(NOTA);
  expect(r.status).toBe(200);
  expect((await r.json()).data.tecnicas).toEqual([nova]);
  const p = m.gerar.mock.calls[0]![1];
  expect(p).toMatchObject({ orgId: "o", userId: "u", trabalho: "vendas-tecnicas" });
  expect(p.mensagens[0].content.match(/<\/anotacao>/g)).toHaveLength(1);
});

it.each([
  ["quem não é da agência", 403, () => m.adm.mockRejectedValue(new Error("não"))],
  ["passou do limite do dia", 429, () => m.chamadas.mockResolvedValue(30)],
])("%s: não gasta com a IA", async (_, status, preparar) => {
  preparar();
  expect((await pedir(NOTA)).status).toBe(status);
  expect(m.gerar).not.toHaveBeenCalled();
});

it.each([
  ["sem_chave", 409, { ok: false, motivo: "sem_chave" }],
  ["ia_falhou", 502, { ok: true, texto: "não sei" }],
  ["nada_novo", 422, { ok: true, texto: '{"tecnicas":[]}' }],
])("%s: diz o que aconteceu", async (codigo, status, resposta) => {
  m.gerar.mockResolvedValue(resposta);
  const r = await pedir(NOTA);
  expect(r.status).toBe(status);
  expect((await r.json()).error.code).toBe(codigo);
});
