import { beforeEach, describe, expect, it, vi } from "vitest";

import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { trocarSettings } from "@/lib/organizacao/trocar-settings";
import { createAdminClient } from "@/lib/supabase/admin";

import { POST } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: vi.fn() }));
vi.mock("@/lib/organizacao/trocar-settings", () => ({ trocarSettings: vi.fn() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));

const ORG = "11111111-1111-4111-8111-111111111111";
const TIPO = "22222222-2222-4222-8222-222222222222";

type Escrita = {
  tabela: string;
  op: "delete" | "update";
  valores?: unknown;
  filtros: Record<string, unknown>;
};
let escritas: Escrita[];

function banco({
  slug = "reuniao",
  usos = 0,
  erroDeUso = false,
}: { slug?: string; usos?: number; erroDeUso?: boolean } = {}) {
  vi.mocked(createAdminClient).mockReturnValue({
    from: (tabela: string) => {
      const filtros: Record<string, unknown> = {};
      let contando = false;
      const api = {
        select: (_c: string, o?: { count?: string }) => {
          contando = Boolean(o?.count);
          return api;
        },
        update: (valores: unknown) => {
          escritas.push({ tabela, op: "update", valores, filtros });
          return api;
        },
        delete: () => {
          escritas.push({ tabela, op: "delete", filtros });
          return api;
        },
        eq: (c: string, v: unknown) => {
          filtros[c] = v;
          return api;
        },
        maybeSingle: async () => ({
          data:
            filtros.organization_id === ORG && filtros.id === TIPO
              ? { id: TIPO, name: "Reunião", slug }
              : null,
          error: null,
        }),
        then: (resolver: (r: unknown) => unknown) =>
          Promise.resolve(
            contando
              ? { count: usos, error: erroDeUso ? { message: "x" } : null }
              : { data: null, error: null },
          ).then(resolver),
      };
      return api;
    },
  } as never);
}

const pedir = (corpo: unknown) =>
  POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(corpo) }));

beforeEach(() => {
  vi.clearAllMocks();
  escritas = [];
  vi.mocked(requireSupportWrite).mockResolvedValue(null as never);
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: "u" },
    org: { orgId: ORG },
  } as never);
  banco();
});

describe("POST /api/v1/agenda/tipos/excluir", () => {
  it("sem histórico, apaga a linha — só na empresa da sessão", async () => {
    const r = await pedir({ id: TIPO, organization_id: "outra" });
    expect(r.status).toBe(200);
    expect(escritas).toEqual([
      {
        tabela: "calendar_event_types",
        op: "delete",
        filtros: { organization_id: ORG, id: TIPO },
      },
    ]);
    expect(trocarSettings).toHaveBeenCalled();
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "agenda.tipo_excluido", organizationId: ORG }),
    );
  });

  it("com histórico, esconde em vez de apagar", async () => {
    banco({ usos: 3 });
    expect((await pedir({ id: TIPO })).status).toBe(200);
    expect(escritas.filter((e) => e.tabela === "calendar_event_types")).toEqual([
      expect.objectContaining({
        op: "update",
        valores: { is_active: false, slug: `excluido:${TIPO}` },
      }),
    ]);
  });

  it("sem conseguir ler o histórico, não mexe em nada", async () => {
    banco({ erroDeUso: true });
    expect((await pedir({ id: TIPO })).status).toBe(500);
    expect(escritas).toEqual([]);
  });

  it("o que não existe, ou já foi excluído, é 404", async () => {
    expect((await pedir({ id: "33333333-3333-4333-8333-333333333333" })).status).toBe(404);
    banco({ slug: `excluido:${TIPO}` });
    expect((await pedir({ id: TIPO })).status).toBe(404);
    expect(escritas).toEqual([]);
  });

  it("corpo ruim e papel insuficiente param antes do banco", async () => {
    expect((await pedir({})).status).toBe(422);
    vi.mocked(requireRole).mockResolvedValue({
      ok: false,
      response: new Response(null, { status: 403 }),
    } as never);
    expect((await pedir({ id: TIPO })).status).toBe(403);
    expect(requireRole).toHaveBeenLastCalledWith("manager", expect.anything());
    expect(escritas).toEqual([]);
  });
});
