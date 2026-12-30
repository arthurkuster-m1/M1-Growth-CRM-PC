import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  papel: vi.fn(),
  settings: {} as Record<string, unknown> | null,
  gravado: null as Record<string, unknown> | null,
  filtros: [] as unknown[][],
}));
const TIPO = "11111111-1111-4111-8111-111111111111";
const db = {
  from: (tabela: string) => {
    const q = {
      select: () => q,
      eq: (...a: unknown[]) => {
        m.filtros.push([tabela, ...a]);
        return q;
      },
      not: () => q,
      order: async () => ({ data: [{ id: TIPO, name: "Reunião", slug: "reuniao" }], error: null }),
      maybeSingle: async () => ({ data: m.settings && { settings: m.settings }, error: null }),
      update: (v: { settings: Record<string, unknown> }) => ({
        eq: async () => {
          m.gravado = v.settings;
          m.settings = v.settings;
          return { error: null };
        },
      }),
    };
    return q;
  },
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: m.papel }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));

import { GET, PUT as PUT_TIPO } from "../modelos-de-atendimento/route";

import { DELETE, PUT } from "./[id]/route";
import { POST } from "./route";

const pedido = (corpo: unknown) =>
  new Request("http://x", { method: "POST", body: JSON.stringify(corpo) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const roteiro = (nome: string, fala: string) => ({
  nome,
  metodo: null,
  documento: [{ type: "paragraph", content: [{ type: "text", text: fala }] }],
});
const blocos = { roteiro: true, anotacoes: true, oportunidade: true, ia: true };
const ler = async () => (await (await GET()).json()).data;

beforeEach(() => {
  m.papel.mockReset().mockResolvedValue({ ok: true, user: { id: "u" }, org: { orgId: "o1" } });
  m.settings = { fuso: "x" };
  m.gravado = null;
  m.filtros = [];
});

it("cria, liga ao tipo, edita e apaga: o tipo sempre mostra o texto do roteiro", async () => {
  const id = (await (await POST(pedido(roteiro("Meu", "Oi")))).json()).data.id as string;
  expect(m.papel).toHaveBeenCalledWith("manager", expect.anything());
  expect(m.filtros).toContainEqual(["calendar_event_types", "organization_id", "o1"]);
  const tela = { event_type_id: TIPO, modelo: "vendas", blocos, roteiro_id: id };
  expect((await PUT_TIPO(pedido(tela))).status).toBe(200);
  expect(m.gravado).toMatchObject({
    fuso: "x",
    atendimento_por_tipo: { [TIPO]: { modelo: "vendas", blocos, roteiro_id: id } },
  });
  expect((await PUT(pedido(roteiro("Meu", "Olá")), ctx(id))).status).toBe(200);
  expect(JSON.stringify((await ler()).modelos[TIPO].blocos_do_modelo)).toContain("Olá");
  expect((await DELETE(pedido(null), ctx(id))).status).toBe(200);
  expect(await ler()).toMatchObject({
    roteiros: [],
    modelos: { [TIPO]: { roteiro_id: "pronto-basico" } },
    tipos: [{ id: TIPO, nome: "Reunião" }],
  });
});

it("recusa sem gravar: sem nome, grande demais, que não existe, sem permissão ou sem conseguir ler", async () => {
  expect((await POST(pedido(roteiro(" ", "Oi")))).status).toBe(422);
  expect((await POST(pedido(roteiro("Livro", "a".repeat(130_000))))).status).toBe(422);
  expect((await PUT(pedido(roteiro("Meu", "Oi")), ctx("nada"))).status).toBe(404);
  expect((await DELETE(pedido(null), ctx("nada"))).status).toBe(404);
  const tela = { event_type_id: TIPO, modelo: "vendas", blocos, roteiro_id: "nada" };
  expect((await PUT_TIPO(pedido(tela))).status).toBe(404);
  const outro = { ...tela, event_type_id: "22222222-2222-4222-8222-222222222222" };
  expect((await PUT_TIPO(pedido({ ...outro, roteiro_id: null }))).status).toBe(404);
  m.settings = null;
  expect((await POST(pedido(roteiro("Meu", "Oi")))).status).toBe(500);
  m.papel.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await POST(pedido(roteiro("Meu", "Oi")))).status).toBe(403);
  expect(m.gravado).toBeNull();
});
