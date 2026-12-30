import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** A rota do Comercial de ponta a ponta com um banco de mentira que anota cada consulta. */
const ORG = "11111111-1111-4111-8111-111111111111";
const estado = vi.hoisted(() => ({
  papel: "agent",
  tabelas: {} as Record<string, unknown[]>,
  consultas: [] as Array<{ tabela: string; filtros: Array<[string, unknown]> }>,
  gravado: null as Record<string, unknown> | null,
}));

function banco() {
  return {
    from(tabela: string) {
      const consulta = { tabela, filtros: [] as Array<[string, unknown]> };
      estado.consultas.push(consulta);
      let faixa: [number, number] | null = null;
      const linhas = () => {
        const l = (estado.tabelas[tabela] ?? []).filter((r) =>
          consulta.filtros.every(([c, v]) => {
            const x = (r as Record<string, unknown>)[c];
            return x === undefined || x === v;
          }),
        );
        return faixa ? l.slice(faixa[0], faixa[1] + 1) : l;
      };
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "neq", "gte", "lte", "lt", "gt", "order", "not", "is"]) {
        q[m] = () => q;
      }
      q.eq = (c: string, v: unknown) => (consulta.filtros.push([c, v]), q);
      q.range = (a: number, b: number) => ((faixa = [a, b]), q);
      q.update = (v: Record<string, unknown>) => ((estado.gravado = v), q);
      q.maybeSingle = async () => ({ data: linhas()[0] ?? null, error: null });
      q.then = (ok: (v: unknown) => unknown) => ok({ data: linhas(), error: null });
      return q;
    },
    auth: { admin: { getUserById: async () => ({ data: { user: null } }) } },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async () => ({
    ok: true,
    user: { id: "u1" },
    org: { orgId: "11111111-1111-4111-8111-111111111111", role: estado.papel },
  }),
}));
vi.mock("@/lib/agencia/cliente-da-requisicao", () => ({
  clienteDaRequisicao: async () => null,
  ehRecusa: () => false,
}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(), isServiceRoleConfigured: () => false }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => banco() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => banco() }));

import { GET, PUT } from "@/app/api/v1/dashboards/comercial/route";

const lead = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  contact_id: `contato-${id}`,
  pipeline_id: null,
  demand_campaign_id: null,
  owner_user_id: null,
  owner_kind: null,
  source: "manual",
  status: "open",
  value_cents: 0,
  lost_reason: null,
  created_at: "2026-06-10T13:00:00Z",
  closed_at: null,
  proxima_acao: "",
  proxima_acao_em: null,
  stage: { tipo: null },
  ...extra,
});
const ler = async (extra = "") => {
  const r = await GET(
    new NextRequest(`http://x/api/v1/dashboards/comercial?de=2026-06-01&ate=2026-06-30${extra}`),
  );
  return { status: r.status, dados: (await r.json()).data };
};

beforeEach(() => {
  estado.papel = "agent";
  estado.consultas = [];
  estado.gravado = null;
  estado.tabelas = {
    organizations: [
      { timezone: "America/Sao_Paulo", settings: { outra: 1, dashboards: { ocultos: ["x"] } } },
    ],
    crm_leads: [
      lead("ganho", { status: "won", value_cents: 300_000, closed_at: "2026-06-20T13:00:00Z" }),
      lead("parado"),
      lead("frio", { source: "prospecting" }),
    ],
    messages: [
      {
        contact_id: "contato-ganho",
        direction: "outbound",
        sent_at: "2026-06-10T13:04:00Z",
        sent_via: "user",
      },
      {
        contact_id: "contato-ganho",
        direction: "inbound",
        sent_at: "2026-06-10T14:00:00Z",
        sent_via: "crm",
      },
    ],
    contacts: [{ id: "contato-parado", name: "Pessoa Inventada", display_name: null }],
  };
});

describe("GET /api/v1/dashboards/comercial", () => {
  it("entrega a jornada, as vendas do período e o dinheiro na mesa", async () => {
    const { status, dados } = await ler();
    expect(status).toBe(200);
    expect(dados.atual).toMatchObject({
      leads: 2,
      abordados: 1,
      responderam: 1,
      vendas: 1,
      parados: 1,
      tempoAteAbordar: 4,
    });
    // A prospecção ativa fica fora por padrão, e a tela diz quantos.
    expect(dados.foraDaOrigem).toBe(1);
    expect(dados.vendas.fechamento).toMatchObject({ vendas: 1, fechado: 3000 });
    expect(dados.vendas.cicloMediano).toBe(10);
    expect(dados.dias).toHaveLength(30);
    expect((await ler("&origem=todos")).dados.atual.leads).toBe(3);
  });

  it("toda consulta filtra a empresa", async () => {
    await ler();
    const semFiltro = estado.consultas.filter(
      (c) =>
        !c.filtros.some(
          ([coluna, v]) =>
            v === ORG && coluna === (c.tabela === "organizations" ? "id" : "organization_id"),
        ),
    );
    expect(semFiltro.map((c) => c.tabela)).toEqual([]);
  });

  it("o nome de quem resgatar só vai para quem atende", async () => {
    const doAtendente = (await ler()).dados.resgate;
    expect(doAtendente.lista).toEqual([
      expect.objectContaining({ nome: "Pessoa Inventada", motivo: "sem_abordagem" }),
    ]);
    estado.papel = "viewer";
    const doLeitor = (await ler()).dados.resgate;
    expect(doLeitor.lista).toEqual([]);
    expect(doLeitor.totais).toEqual(doAtendente.totais);
  });

  it("recusa período invertido", async () => {
    const r = await GET(
      new NextRequest("http://x/api/v1/dashboards/comercial?de=2026-06-30&ate=2026-06-01"),
    );
    expect(r.status).toBe(422);
  });
});

describe("PUT /api/v1/dashboards/comercial", () => {
  const salvar = (corpo: unknown) =>
    PUT(
      new NextRequest("http://x/api/v1/dashboards/comercial", {
        method: "PUT",
        body: JSON.stringify(corpo),
      }),
    );

  it("grava o valor de uma venda sem apagar as outras configurações", async () => {
    expect((await salvar({ valor_cents: 150_000 })).status).toBe(200);
    expect(estado.gravado).toEqual({
      settings: { outra: 1, dashboards: { ocultos: ["x"], valor_da_venda_cents: 150_000 } },
    });
  });

  it("recusa valor inválido", async () => {
    expect((await salvar({ valor_cents: -1 })).status).toBe(422);
    expect(estado.gravado).toBeNull();
  });
});
