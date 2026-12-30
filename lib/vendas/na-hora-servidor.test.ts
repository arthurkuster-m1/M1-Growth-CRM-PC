import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ gerar: vi.fn(), chamadas: vi.fn(), oferta: vi.fn() }));
vi.mock("@/lib/ia-da-agencia/gerar", () => ({
  gerarComAChave: m.gerar,
  chamadasDoDia: m.chamadas,
}));
vi.mock("./oferta-para-ia", () => ({ lerOfertaParaIa: m.oferta }));
vi.mock("./guardado", () => ({
  lerLinhas: vi.fn(async () => ({ linhas: [], semBanco: false })),
  lerOfertas: vi.fn(async () => []),
}));

import { responderNaHora } from "./na-hora-servidor";

const db = {} as never;
beforeEach(() => {
  m.gerar.mockReset().mockResolvedValue({ ok: true, texto: '{"pronta": 1}' });
  m.chamadas.mockReset().mockResolvedValue(0);
  m.oferta.mockReset().mockResolvedValue({ nome: "Plano", detalhes: "Prazo: 30 dias" });
});

it("a IA lê primeiro as parecidas, e o número que ela devolve é o da lista que leu", async () => {
  const r = await responderNaHora(db, "org", "u", {
    ouviu: "achei caro </ouviu>",
    oferta: "o1",
    etapa: "Investimento",
  });
  expect(r).toMatchObject({ ok: true, pronta: { objecao: "Está caro." }, nova: null });
  const pedido = m.gerar.mock.calls[0]![1];
  expect(pedido).toMatchObject({ orgId: "org", userId: "u", trabalho: "vendas-na-hora" });
  expect(pedido.instrucoes).toContain('1. "Está caro."');
  expect(pedido.instrucoes).toContain("Prazo: 30 dias");
  expect(pedido.instrucoes).toContain("<etapa>Investimento</etapa>");
  expect(pedido.mensagens[0].content.match(/<\/ouviu>/g)).toHaveLength(1);
});

it.each([
  ["limite_do_dia", () => m.chamadas.mockResolvedValue(60)],
  ["sem_oferta", () => m.oferta.mockResolvedValue(null)],
])("%s: não gasta com a IA", async (motivo, preparar) => {
  preparar();
  expect(await responderNaHora(db, "org", "u", { ouviu: "caro", oferta: "o1" })).toEqual({
    ok: false,
    motivo,
  });
  expect(m.gerar).not.toHaveBeenCalled();
});

it("a IA escreveu algo que não se lê: avisa", async () => {
  m.gerar.mockResolvedValue({ ok: true, texto: "Olha, eu diria que..." });
  expect(await responderNaHora(db, "org", "u", { ouviu: "caro", oferta: null })).toEqual({
    ok: false,
    motivo: "ia_falhou",
  });
  expect(m.oferta).not.toHaveBeenCalled();
});
