/** A imagem de uma peça: guardada na empresa que está sendo editada e lida só por quem é dela. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const SESSAO = "11111111-1111-4111-8111-111111111111";
const CLIENTE = "22222222-2222-4222-8222-222222222222";
const ESTRANHA = "33333333-3333-4333-8333-333333333333";

const cena = vi.hoisted(() => ({ suporte: null as unknown, clientes: [] as string[] }));
const entregarImagem = vi.hoisted(() => vi.fn(async () => new Response("ok")));
const receberImagem = vi.hoisted(() =>
  vi.fn(async (_req: unknown, _a: { orgId: string }) => new Response("ok")),
);

vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async () => ({
    ok: true,
    org: { orgId: SESSAO },
    user: { id: "u", support: cena.suporte },
  }),
}));
vi.mock("@/lib/agencia/acesso", () => ({
  clientesDaAgencia: async () => cena.clientes.map((id) => ({ id })),
}));
vi.mock("@/lib/marketing/entregar-imagem", () => ({ entregarImagem }));
vi.mock("@/lib/marketing/receber-imagem", () => ({ receberImagem }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/conteudo/servidor", () => ({
  autorizarConteudo: async () => ({ ok: true, orgId: CLIENTE, userId: "u", requestId: "r" }),
}));

import { GET } from "@/app/api/v1/marketing/conteudo/imagens/[org]/[arquivo]/route";
import { POST } from "@/app/api/v1/marketing/conteudo/imagens/route";

type Pedido = Parameters<typeof GET>[0];
const ler = (org: string) =>
  GET(new Request("http://x/") as Pedido, {
    params: Promise.resolve({ org, arquivo: "a.png" }),
  });

beforeEach(() => {
  cena.suporte = null;
  cena.clientes = [CLIENTE];
  entregarImagem.mockClear();
});

describe("imagens das peças", () => {
  it("entrega a da empresa da sessão e a de um cliente que a pessoa atende", async () => {
    expect((await ler(SESSAO)).status).toBe(200);
    expect((await ler(CLIENTE)).status).toBe(200);
  });
  it("não entrega a de outra empresa", async () => {
    expect((await ler(ESTRANHA)).status).toBe(404);
    expect(entregarImagem).not.toHaveBeenCalled();
  });
  it("em suporte, só a da empresa da sessão", async () => {
    cena.suporte = { id: "s" };
    expect((await ler(CLIENTE)).status).toBe(404);
  });
  it("o envio guarda na empresa que está sendo editada", async () => {
    await POST(new Request("http://x/", { method: "POST" }) as Pedido);
    expect(receberImagem.mock.calls[0]![1].orgId).toBe(CLIENTE);
  });
});
