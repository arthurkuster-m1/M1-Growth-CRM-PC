import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  ator: "aaaaaaaa-0000-4000-8000-000000000001",
  linhaDoAdmin: null as Record<string, unknown> | null,
  org: null as Record<string, unknown> | null,
  membros: [] as Array<Record<string, unknown>>,
  minhas: [] as Array<Record<string, unknown>>,
  rpc: vi.fn(),
  audit: vi.fn(),
  deleteUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`redirect:${destino}`);
  },
}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/auth/server", () => ({ mfaEmDivida: async () => false }));
vi.mock("@/lib/audit", () => ({ audit: h.audit }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: h.ator } } }),
      mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2" } }) },
    },
    from: () => {
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.eq = () => c;
      c.is = () => c;
      c.maybeSingle = async () => ({ data: h.linhaDoAdmin, error: null });
      return c;
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      let porUsuario = false;
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.eq = (coluna: string) => {
        if (tabela !== "user_organizations") return c;
        if (coluna === "user_id") porUsuario = true;
        // por empresa → membros; por usuário → "minhas" (com .is/.order/.limit) ou a contagem (head)
        return Object.assign(
          Promise.resolve({ data: porUsuario ? h.minhas : h.membros, error: null, count: 0 }),
          c,
        );
      };
      c.is = () => c;
      c.order = () => c;
      c.limit = async () => ({ data: h.minhas, error: null });
      c.maybeSingle = async () => ({
        data: tabela === "organizations" ? h.org : null,
        error: null,
      });
      return c;
    },
    rpc: (...args: unknown[]) => h.rpc(...args),
    auth: { admin: { deleteUser: (...a: unknown[]) => h.deleteUser(...a) } },
  }),
}));

import { DELETE } from "./route";

const TENANT = "bbbbbbbb-0000-4000-8000-000000000001";
const ctx = { params: Promise.resolve({ id: TENANT }) };
const pedido = (body: unknown) =>
  new NextRequest(`http://localhost/api/v1/admin/tenants/${TENANT}`, {
    method: "DELETE",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
const admin = (scope: string) => ({
  user_id: h.ator,
  scope,
  mfa_required: false,
  revoked_at: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.linhaDoAdmin = admin("full");
  h.org = { id: TENANT, slug: "empresa-exemplo", display_name: "Empresa Exemplo" };
  h.membros = [{ user_id: "cccccccc-0000-4000-8000-000000000001", revoked_at: null }];
  h.minhas = [{ organization_id: "dddddddd-0000-4000-8000-000000000009" }];
  h.rpc.mockResolvedValue({ data: { deleted: true }, error: null });
  h.deleteUser.mockResolvedValue({ error: null });
});

describe("DELETE /admin/tenants/[id]", () => {
  it("support_readonly: 403 e nada apagado", async () => {
    h.linhaDoAdmin = admin("support_readonly");
    const res = await DELETE(pedido({ confirm_name: "Empresa Exemplo" }), ctx);
    expect(res.status).toBe(403);
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("nome errado: 400 e nada apagado", async () => {
    const res = await DELETE(pedido({ confirm_name: "Outra" }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("confirmation_mismatch");
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("a empresa principal do super-admin (a da agência) não pode ser apagada", async () => {
    h.minhas = [{ organization_id: TENANT }];
    const res = await DELETE(pedido({ confirm_name: "Empresa Exemplo" }), ctx);
    expect(res.status).toBe(403);
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("o super-admin PODE apagar uma empresa onde é membro, se não for a principal", async () => {
    h.membros = [
      { user_id: h.ator, revoked_at: null },
      { user_id: "cccccccc-0000-4000-8000-000000000001", revoked_at: null },
    ];
    const res = await DELETE(pedido({ confirm_name: "Empresa Exemplo" }), ctx);
    expect(res.status).toBe(200);
    expect(h.rpc).toHaveBeenCalledWith("fn_excluir_organizacao", { p_org: TENANT });
  });

  it("nome certo: apaga pela função, remove o usuário órfão e audita sem organization_id", async () => {
    const res = await DELETE(pedido({ confirm_name: " empresa exemplo " }), ctx);
    expect(res.status).toBe(200);
    expect(h.rpc).toHaveBeenCalledWith("fn_excluir_organizacao", { p_org: TENANT });
    expect(h.deleteUser).toHaveBeenCalledWith("cccccccc-0000-4000-8000-000000000001");
    expect(h.audit.mock.calls[0]?.[0]).toMatchObject({
      action: "tenant.deleted_by_platform_admin",
      organizationId: null,
      resourceId: TENANT,
    });
  });

  it("a função falhou: 500 e nenhum usuário removido", async () => {
    h.rpc.mockResolvedValue({ data: null, error: { code: "23001" } });
    const res = await DELETE(pedido({ confirm_name: "Empresa Exemplo" }), ctx);
    expect(res.status).toBe(500);
    expect(h.deleteUser).not.toHaveBeenCalled();
  });
});
