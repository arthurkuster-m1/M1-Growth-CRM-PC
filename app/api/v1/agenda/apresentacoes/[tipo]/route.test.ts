import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  papel: vi.fn(),
  tipo: { id: "t" } as { id: string } | null,
  settings: {} as Record<string, unknown>,
  gravado: null as Record<string, unknown> | null,
  filtros: [] as unknown[][],
  apagar: vi.fn(async () => ({ error: null })),
}));
const db = {
  from: (tabela: string) => {
    const q = {
      select: () => q,
      eq: (...a: unknown[]) => {
        m.filtros.push([tabela, ...a]);
        return q;
      },
      maybeSingle: async () => ({
        data: tabela === "organizations" ? { settings: m.settings } : m.tipo,
        error: null,
      }),
      update: (v: { settings: Record<string, unknown> }) => ({
        eq: async () => {
          m.gravado = v.settings;
          return { error: null };
        },
      }),
    };
    return q;
  },
  storage: { from: () => ({ remove: m.apagar }) },
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: m.papel }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));
vi.mock("@/lib/ai/dispatcher/rate-limit", () => ({ checkRateLimit: vi.fn() }));

import { GET, PUT } from "./route";

const TIPO = "11111111-1111-4111-8111-111111111111";
const arq = (n: number) => `00000000-0000-4000-8000-00000000000${n}-slide-00${n}.webp`;
const ap = (...ns: number[]) => ({
  nome: "Proposta",
  slides: ns.map((n) => ({ arquivo: arq(n), etapa: null })),
});
const contexto = { params: Promise.resolve({ tipo: TIPO }) };
const put = (corpo: unknown) =>
  PUT(new Request("http://x", { method: "PUT", body: JSON.stringify(corpo) }), contexto);

beforeEach(() => {
  m.papel.mockReset().mockResolvedValue({ ok: true, user: { id: "u" }, org: { orgId: "o1" } });
  m.apagar.mockClear();
  m.tipo = { id: TIPO };
  m.settings = { fuso: "x", apresentacao_por_tipo: { outro: ap(9), [TIPO]: ap(1, 2) } };
  m.gravado = null;
  m.filtros = [];
});

it("grava só a deste tipo, na empresa da sessão, e apaga os slides que saíram", async () => {
  expect((await put({ apresentacao: ap(2, 3) })).status).toBe(200);
  expect(m.papel).toHaveBeenCalledWith("manager", expect.anything());
  expect(m.gravado).toEqual({
    fuso: "x",
    apresentacao_por_tipo: { outro: ap(9), [TIPO]: ap(2, 3) },
  });
  expect(m.apagar).toHaveBeenCalledWith([`o1/${arq(1)}`]);
  expect(m.filtros).toContainEqual(["calendar_event_types", "organization_id", "o1"]);
});

it("tirar limpa só a deste tipo", async () => {
  await put({ apresentacao: null });
  expect(m.gravado).toEqual({ fuso: "x", apresentacao_por_tipo: { outro: ap(9) } });
  expect(m.apagar).toHaveBeenCalledWith([`o1/${arq(1)}`, `o1/${arq(2)}`]);
});

it("dado torto, tipo de outra empresa ou sem permissão: não grava nem apaga", async () => {
  expect((await put({ apresentacao: { nome: "x", slides: [] } })).status).toBe(422);
  m.tipo = null;
  expect((await put({ apresentacao: ap(3) })).status).toBe(404);
  m.papel.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await put({ apresentacao: ap(3) })).status).toBe(403);
  expect(m.gravado).toBeNull();
  expect(m.apagar).not.toHaveBeenCalled();
});

it("quem atende lê a do tipo; sem nenhuma, vem vazio", async () => {
  const ler = async () =>
    (await (await GET(new Request("http://x"), contexto)).json()).data.apresentacao;
  expect(await ler()).toEqual(ap(1, 2));
  expect(m.papel).toHaveBeenCalledWith("agent", expect.anything());
  m.settings = {};
  expect(await ler()).toBeNull();
});
