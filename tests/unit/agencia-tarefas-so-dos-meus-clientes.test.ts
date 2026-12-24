/** As rotas de tarefas do Modo agência só leem e gravam nos clientes que a pessoa administra. */
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const MEU = "11111111-1111-4111-8111-111111111111";
const ALHEIO = "22222222-2222-4222-8222-222222222222";
const TAREFA = "33333333-3333-4333-8333-333333333333";

type Chamada = { metodo: string; args: unknown[] };
const h = vi.hoisted(() => ({
  chamadas: [] as { metodo: string; args: unknown[] }[],
  clientes: [] as { id: string }[],
  linha: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async () => ({ ok: true, user: { id: "u1", organizations: [] }, org: {} }),
}));
vi.mock("@/lib/agencia/acesso", () => ({ clientesDaAgencia: async () => h.clientes }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: async () => undefined }));
vi.mock("@/lib/tarefas/atividade", () => ({ registraAtividadeDaTarefa: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const consulta: unknown = new Proxy(
      {},
      {
        get: (_alvo, metodo: string) => {
          if (metodo === "then") {
            return (certo: (v: unknown) => void) =>
              certo({ data: h.linha ? [h.linha] : [], error: null });
          }
          return (...args: unknown[]) => {
            h.chamadas.push({ metodo, args });
            if (metodo === "single" || metodo === "maybeSingle") {
              return Promise.resolve({ data: h.linha, error: null });
            }
            return consulta;
          };
        },
      },
    );
    // O cliente em si não pode ser "thenable": o `await createClient()` da rota o consumiria.
    return {
      from: (...args: unknown[]) => {
        h.chamadas.push({ metodo: "from", args });
        return consulta;
      },
    };
  },
}));

import { DELETE, PATCH } from "@/app/api/v1/agencia/tarefas/[id]/route";
import { GET, POST } from "@/app/api/v1/agencia/tarefas/route";

const pedido = (corpo: unknown) =>
  new Request("http://x/api", { method: "POST", body: JSON.stringify(corpo) }) as NextRequest;
const ctx = { params: Promise.resolve({ id: TAREFA }) };
const chamadas = (metodo: string): Chamada[] => h.chamadas.filter((c) => c.metodo === metodo);

beforeEach(() => {
  h.chamadas = [];
  h.clientes = [{ id: MEU }];
  h.linha = { id: TAREFA, organization_id: MEU, title: "x", status: "pending" };
});

describe("tarefas do Modo agência: só dos meus clientes", () => {
  it("quem não administra nenhum cliente recebe 403, sem consulta", async () => {
    h.clientes = [];
    expect((await GET()).status).toBe(403);
    expect(h.chamadas).toHaveLength(0);
  });

  it("a leitura é recortada pela lista da pessoa, em toda consulta", async () => {
    expect((await GET()).status).toBe(200);
    const recortes = chamadas("in").filter((c) => c.args[0] === "organization_id");
    expect(recortes).toHaveLength(chamadas("from").length);
    for (const r of recortes) expect(r.args[1]).toEqual([MEU]);
  });

  it("criar, mudar e apagar em cliente alheio: 403, e nada chega ao banco", async () => {
    const criar = await POST(pedido({ cliente_id: ALHEIO, title: "x" }));
    const mudar = await PATCH(pedido({ cliente_id: ALHEIO, mudancas: { title: "y" } }), ctx);
    const apagar = await DELETE(new Request(`http://x/api?cliente=${ALHEIO}`) as NextRequest, ctx);
    expect([criar.status, mudar.status, apagar.status]).toEqual([403, 403, 403]);
    expect(h.chamadas).toHaveLength(0);
  });

  it("a mudança casa a tarefa E o cliente; o corpo não troca a organização", async () => {
    const certo = await PATCH(pedido({ cliente_id: MEU, mudancas: { title: "y" } }), ctx);
    expect(certo.status).toBe(200);
    expect(chamadas("update")[0]!.args[0]).toEqual({ title: "y" });
    expect(chamadas("eq").filter((c) => c.args[0] === "organization_id")).toHaveLength(2);

    const troca = { cliente_id: MEU, mudancas: { organization_id: ALHEIO } };
    expect((await PATCH(pedido(troca), ctx)).status).toBe(422);
  });

  it("a tarefa nova nasce no cliente escolhido, em nome de quem criou", async () => {
    expect((await POST(pedido({ cliente_id: MEU, title: "Nova" }))).status).toBe(201);
    expect(chamadas("insert")[0]!.args[0]).toMatchObject({
      organization_id: MEU,
      created_by: "u1",
      title: "Nova",
    });
  });
});
