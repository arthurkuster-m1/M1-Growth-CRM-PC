// @vitest-environment node
/** Os arquivos do roteiro de uma peça e do compromisso: na empresa certa, e só para quem é dela. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const SESSAO = "11111111-1111-4111-8111-111111111111";
const CLIENTE = "22222222-2222-4222-8222-222222222222";
const ESTRANHA = "33333333-3333-4333-8333-333333333333";
const FOTO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa-foto.png";
const PAGINA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa-pagina.html";

const cena = vi.hoisted(() => ({ caminhos: [] as string[], papeis: [] as string[] }));

vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async (papel: string) => {
    cena.papeis.push(papel);
    return { ok: true, org: { orgId: SESSAO }, user: { id: "u", idioma: "pt" } };
  },
}));
vi.mock("@/lib/agencia/acesso", () => ({ clientesDaAgencia: async () => [{ id: CLIENTE }] }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/ai/dispatcher/rate-limit", () => ({
  checkRateLimit: async () => ({ allowed: true }),
}));
vi.mock("@/lib/conteudo/servidor", () => ({
  autorizarConteudo: async () => ({
    ok: true,
    orgId: CLIENTE,
    userId: "u",
    requestId: "r",
    t: (s: string) => s,
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        upload: async (caminho: string) => {
          cena.caminhos.push(caminho);
          return { error: null };
        },
        download: async (caminho: string) => {
          cena.caminhos.push(caminho);
          return { data: new Blob(["x"]), error: null };
        },
      }),
    },
  }),
}));

import { POST as enviarNoCompromisso } from "@/app/api/v1/agenda/arquivos/route";
import { GET } from "@/app/api/v1/marketing/conteudo/arquivos/[org]/[arquivo]/route";
import { POST as enviarNaPeca } from "@/app/api/v1/marketing/conteudo/arquivos/route";
import { NextRequest } from "next/server";

const ler = (org: string, arquivo: string) =>
  GET(new NextRequest("http://x/"), { params: Promise.resolve({ org, arquivo }) });
const pedido = () => {
  const form = new FormData();
  form.set("file", new File(["x"], "Foto Nova.PNG"));
  return new NextRequest("http://x/", { method: "POST", body: form });
};

beforeEach(() => {
  cena.caminhos = [];
  cena.papeis = [];
});

describe("arquivos do roteiro", () => {
  it("entrega o da empresa da sessão e o de um cliente atendido; de outra, não", async () => {
    expect((await ler(SESSAO, FOTO)).headers.get("content-type")).toBe("image/png");
    expect((await ler(CLIENTE, FOTO)).status).toBe(200);
    expect((await ler(ESTRANHA, FOTO)).status).toBe(404);
    expect(cena.caminhos).toEqual([`${SESSAO}/${FOTO}`, `${CLIENTE}/${FOTO}`]);
  });
  it("página da internet disfarçada só baixa, nunca abre; nome torto não chega ao armazenamento", async () => {
    const r = await ler(SESSAO, PAGINA);
    expect(r.headers.get("content-type")).toBe("application/octet-stream");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment/);
    cena.caminhos = [];
    expect((await ler(SESSAO, "../outra/foto.png")).status).toBe(404);
    expect(cena.caminhos).toEqual([]);
  });
  it("na peça, guarda na empresa que está sendo editada", async () => {
    const r = await enviarNaPeca(pedido());
    expect(r.status).toBe(201);
    expect(cena.caminhos[0]).toMatch(new RegExp(`^${CLIENTE}/[0-9a-f-]{36}-foto-nova\\.png$`));
  });
  it("no compromisso, quem atende também envia, para a empresa da sessão", async () => {
    expect((await enviarNoCompromisso(pedido())).status).toBe(201);
    expect(cena.papeis).toEqual(["agent"]);
    expect(cena.caminhos[0]!.startsWith(`${SESSAO}/`)).toBe(true);
  });
});
