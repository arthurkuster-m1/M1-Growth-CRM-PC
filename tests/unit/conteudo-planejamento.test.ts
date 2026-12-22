import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "11111111-1111-4111-8111-111111111111";
const HOJE = "2026-12-22";
const cena = vi.hoisted(() => ({
  gerente: true,
  chamadas: [] as Array<[string, ...unknown[]]>,
  linha: null as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: async () => undefined }));
vi.mock("@/lib/agencia/cliente-da-requisicao", () => ({
  clienteDaRequisicao: async () => null,
  ehRecusa: () => false,
}));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async (papel: string) =>
    papel === "manager" && !cena.gerente
      ? { ok: false, response: new Response(null, { status: 403 }) }
      : {
          ok: true,
          user: { id: "u", full_name: "Ana", idioma: "pt-BR", is_platform_admin: false },
          org: { orgId: ORG, role: "manager" },
        },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (tabela: string) => {
      const q: Record<string, unknown> = {
        then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
      };
      const um = async () => ({
        data: tabela === "organizations" ? { timezone: "America/Sao_Paulo" } : cena.linha,
        error: null,
      });
      q.single = um;
      q.maybeSingle = um;
      for (const m of ["select", "eq", "gte", "order", "limit", "upsert", "delete"])
        q[m] = (...args: unknown[]) => {
          if (tabela === "conteudo_planos") cena.chamadas.push([m, ...args]);
          return q;
        };
      return q;
    },
  }),
}));

import { DELETE } from "@/app/api/v1/marketing/conteudo/planejamento/[id]/route";
import { GET, PUT } from "@/app/api/v1/marketing/conteudo/planejamento/route";

const ID = "22222222-2222-4222-8222-222222222222";
const ITEM = { id: ID, dia: 1, formato: "video_curto", linha_id: null, canais: ["instagram"] };
const salvar = (corpo: unknown) =>
  PUT(
    new Request("http://x/", { method: "PUT", body: JSON.stringify(corpo) }) as Parameters<
      typeof PUT
    >[0],
  );
const cancelar = (id: string) =>
  DELETE(new Request("http://x/") as Parameters<typeof DELETE>[0], {
    params: Promise.resolve({ id }),
  });
const chamou = (m: string) => cena.chamadas.filter(([x]) => x === m);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${HOJE}T15:00:00Z`), toFake: ["Date"] });
  cena.gerente = true;
  cena.chamadas = [];
  cena.linha = { id: ID, inicio: HOJE, nome: null, itens: [ITEM] };
});

describe("planejamento", () => {
  it("o cliente não lê, não salva e não cancela", async () => {
    cena.gerente = false;
    const plano = { inicio: HOJE, nome: "", itens: [ITEM] };
    const respostas = [await GET(), await salvar(plano), await cancelar(ID)];
    expect(respostas.map((r) => r.status)).toEqual([403, 403, 403]);
    expect(cena.chamadas).toEqual([]);
  });

  it("salva de hoje em diante, sempre na empresa de quem está logado", async () => {
    const plano = { inicio: HOJE, nome: "Dois por dia", itens: [ITEM] };
    const deOutra = { ...plano, organization_id: "33333333-3333-4333-8333-333333333333" };
    expect((await salvar(deOutra)).status).toBe(422);
    expect(chamou("upsert")).toEqual([]);
    expect((await salvar(plano)).status).toBe(200);
    expect(chamou("upsert")[0]![1]).toMatchObject({ organization_id: ORG, inicio: HOJE });
  });

  it("não muda o passado", async () => {
    const r = await salvar({ inicio: "2026-12-21", nome: "", itens: [ITEM] });
    expect(r.status).toBe(409);
    expect(chamou("upsert")).toEqual([]);
  });

  it("cancela só o que começa de hoje em diante, e só o da empresa", async () => {
    expect((await cancelar(ID)).status).toBe(200);
    expect(chamou("eq")).toContainEqual(["eq", "organization_id", ORG]);
    expect(chamou("gte")).toEqual([["gte", "inicio", HOJE]]);
    cena.linha = null;
    expect((await cancelar(ID)).status).toBe(404);
    expect((await cancelar("x")).status).toBe(404);
  });
});
