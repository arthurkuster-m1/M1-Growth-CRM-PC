import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  generateText: vi.fn(),
  chave: vi.fn(),
  teto: vi.fn(),
  registrar: vi.fn(),
}));
vi.mock("ai", () => ({ generateText: m.generateText }));
vi.mock("@/lib/ia-da-agencia/servidor", () => ({ chaveDoCliente: m.chave }));
vi.mock("@/lib/ia-da-agencia/uso", () => ({
  tetoAtingido: m.teto,
  registrarUso: m.registrar,
  modeloDe: vi.fn(() => "modelo"),
  custoDaChamada: vi.fn(async () => 3),
}));
vi.mock("./guardado", () => ({
  lerLinhas: vi.fn(async () => ({ linhas: [], semBanco: false })),
  lerOfertas: vi.fn(async () => []),
  lerOuvidas: vi.fn(async () => []),
}));

import type { PedidoDaSimulacao } from "./simulacao";
import { simular, situacaoDaSimulacao } from "./simulacao-servidor";

let chamadas = 0;
let pagina: object | null = null;
/** Só o que o módulo pergunta: a contagem do dia e a página da oferta. */
const db = {
  from: (tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const f of ["select", "eq", "in", "gte", "not"]) q[f] = () => q;
    q.maybeSingle = async () => ({ data: pagina, error: null });
    q.then = (ok: (v: object) => void) =>
      ok(tabela === "guia_estudos_ia_uso" ? { count: chamadas, error: null } : { error: null });
    return q;
  },
} as never;

const pedido = (minhas: number, extra: Partial<PedidoDaSimulacao> = {}): PedidoDaSimulacao => ({
  acao: "responder",
  cenario: { cliente: "desconfiado", oferta: null, produto: "Plano mensal", objecoes: [] },
  conversa: Array.from({ length: minhas * 2 }, (_, i) =>
    i % 2
      ? { de: "vendedor" as const, texto: `Minha ${i}` }
      : { de: "cliente" as const, texto: `Dele ${i}` },
  ),
  ...extra,
});

beforeEach(() => {
  chamadas = 0;
  pagina = null;
  m.chave.mockReset().mockResolvedValue({
    chaveId: "c1",
    provider: "anthropic",
    apiKey: "x",
    modelo: null,
  });
  m.teto.mockReset().mockResolvedValue(false);
  m.registrar.mockReset();
  m.generateText.mockReset().mockResolvedValue({
    text: "E se não der certo?",
    usage: { inputTokens: 900, outputTokens: 20 },
  });
});

describe("quem não pode gastar não chama a IA", () => {
  it.each([
    ["sem_chave", () => m.chave.mockResolvedValue(null)],
    ["teto_do_mes", () => m.teto.mockResolvedValue(true)],
    ["limite_do_dia", () => void (chamadas = 60)],
  ])("%s", async (motivo, preparar) => {
    preparar();
    expect(await situacaoDaSimulacao(db, "org", "u")).toBe(motivo);
    expect(await simular(db, "org", "u", pedido(1))).toEqual({ ok: false, motivo });
    expect(m.generateText).not.toHaveBeenCalled();
  });
  it("oferta que saiu do ar", async () => {
    const p = pedido(1);
    p.cenario.oferta = "oferta:00000000-0000-4000-8000-000000000000";
    expect(await simular(db, "org", "u", p)).toEqual({ ok: false, motivo: "sem_oferta" });
    expect(m.generateText).not.toHaveBeenCalled();
  });
});

it("quem já começou termina a conversa, mas não passa do limite de cima", async () => {
  chamadas = 70;
  expect((await simular(db, "org", "u", pedido(4))).ok).toBe(true);
  chamadas = 90;
  expect(await simular(db, "org", "u", pedido(4))).toEqual({ ok: false, motivo: "limite_do_dia" });
});

it("responde como cliente e registra o gasto na conta da empresa", async () => {
  expect(await simular(db, "org", "u", pedido(2))).toEqual({
    ok: true,
    acao: "responder",
    texto: "E se não der certo?",
    fim: null,
  });
  const { messages } = m.generateText.mock.calls[0]![0];
  expect(messages.map((x: { role: string }) => x.role)).toEqual([
    "user",
    "assistant",
    "user",
    "assistant",
    "user",
  ]);
  expect(m.registrar).toHaveBeenCalledWith(
    db,
    expect.objectContaining({ orgId: "org", userId: "u", trabalho: "simulacao", custoCents: 3 }),
  );
});

it("a IA caiu: avisa e nada é registrado; avaliação ilegível também avisa, mas o gasto conta", async () => {
  m.generateText.mockRejectedValueOnce(new Error("fora"));
  expect(await simular(db, "org", "u", pedido(1))).toEqual({ ok: false, motivo: "ia_falhou" });
  expect(m.registrar).not.toHaveBeenCalled();
  expect(await simular(db, "org", "u", pedido(3, { acao: "avaliar" }))).toEqual({
    ok: false,
    motivo: "ia_falhou",
  });
  expect(m.registrar).toHaveBeenCalledTimes(1);
});
