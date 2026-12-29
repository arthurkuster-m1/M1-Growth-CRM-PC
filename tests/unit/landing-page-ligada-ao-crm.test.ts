// @vitest-environment node
//
// O WEBHOOK DA PÁGINA É DO SERVIDOR: a ficha salva `tecnico` inteiro a cada pausa na digitação. Se o
// PATCH gravasse o que chega, a página perderia o webhook (ou apontaria para o de outra) sem aviso.

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PAGINA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const WEBHOOK = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const FUNIL = "11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ETAPA = "22222222-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CAMPANHA = "33333333-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const h = vi.hoisted(() => ({
  tecnico: {} as Record<string, unknown>,
  gravados: [] as Record<string, unknown>[],
  campanha: null as Record<string, unknown> | null,
  naCampanha: [] as Record<string, unknown>[],
  criar: vi.fn(),
  destino: vi.fn(),
  ativa: vi.fn(),
}));

const db = {
  from: (tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
    q.update = (p: Record<string, unknown>) => {
      h.gravados.push(p);
      if (p.tecnico) h.tecnico = p.tecnico as Record<string, unknown>;
      return q;
    };
    q.maybeSingle = async () => ({
      data:
        tabela === "landing_pages"
          ? { id: PAGINA, name: "Oferta", code: "LP-001", tecnico: h.tecnico }
          : tabela === "webhook_sources"
            ? {
                id: WEBHOOK,
                path_token: "abc",
                is_active: true,
                default_pipeline_id: FUNIL,
                default_stage_id: ETAPA,
                demand_campaign_id: null,
              }
            : tabela === "demand_campaigns"
              ? h.campanha
              : (h.naCampanha[0] ?? null),
      error: null,
    });
    q.insert = (linha: Record<string, unknown>) => {
      h.naCampanha.push(linha);
      return q;
    };
    q.then = (r: (v: unknown) => void) => r({ data: null, count: 0, error: null });
    return q;
  },
};

vi.mock("@/lib/marketing/campanhas-servidor", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  autorizarCampanhas: async () => ({
    ok: true,
    supabase: db,
    orgId: ORG,
    userId: "u",
    podeEditar: true,
    t: (x: string) => x,
    requestId: "r",
  }),
}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/webhooks/destino-do-lead", () => ({
  funilDeClientesComEtapa: async () => ({ pipelineId: "funil", stageId: "etapa" }),
}));
vi.mock("@/lib/operacao/entradas-automaticas", () => ({
  criarEntradaAutomatica: h.criar,
  mudarDestinoDaEntrada: h.destino,
  definirEntradaAtiva: h.ativa,
}));
vi.mock("@/lib/marketing/origem-da-campanha-servidor", () => ({
  primeiraEtapaDoFunil: async (_db: unknown, _org: string, funil: string) => `1a-de-${funil}`,
}));

import {
  PATCH as mudar,
  POST as ligar,
} from "@/app/api/v1/marketing/landing-pages/[id]/entrada/route";
import { PATCH } from "@/app/api/v1/marketing/landing-pages/[id]/route";

const ctx = { params: Promise.resolve({ id: PAGINA }) };
const pedido = (method: string, corpo: unknown = {}) =>
  new NextRequest("http://localhost/x", { method, body: JSON.stringify(corpo) });
const FICHA = {
  estilo: "typeform",
  detalhes_do_estilo: "",
  repositorio: "",
  projeto: "",
  destino_dos_leads: "",
  conferido: [],
};

beforeEach(() => {
  h.tecnico = {};
  h.gravados.length = 0;
  h.criar.mockReset().mockResolvedValue({ id: WEBHOOK });
  h.destino.mockReset();
  h.ativa.mockReset();
  h.campanha = null;
  h.naCampanha.length = 0;
});

describe("a landing page ligada ao CRM", () => {
  it("ligar cria o webhook no funil de clientes; ligar de novo não cria outro", async () => {
    expect((await ligar(pedido("POST"), ctx)).status).toBe(201);
    expect(h.criar).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: ORG }),
      expect.objectContaining({
        name: "Site: LP-001 Oferta",
        default_pipeline_id: "funil",
        default_stage_id: "etapa",
      }),
    );
    expect(h.tecnico.webhook_id).toBe(WEBHOOK);
    await ligar(pedido("POST"), ctx);
    expect(h.criar).toHaveBeenCalledTimes(1);
  });

  it("salvar a ficha mantém o webhook, e o navegador não consegue trocá-lo", async () => {
    h.tecnico = { webhook_id: WEBHOOK };
    const outro = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const r = await PATCH(pedido("PATCH", { tecnico: { ...FICHA, webhook_id: outro } }), ctx);
    expect(r.status).toBe(200);
    expect(h.gravados.at(-1)).toEqual({ tecnico: { ...FICHA, webhook_id: WEBHOOK } });
  });

  it("escolher a campanha leva o funil dela e põe a página na lista, uma vez só", async () => {
    h.tecnico = { webhook_id: WEBHOOK };
    h.campanha = { id: CAMPANHA, pipeline_id: "funil-da-campanha" };
    for (let i = 0; i < 2; i++) {
      expect((await mudar(pedido("PATCH", { campanha_id: CAMPANHA }), ctx)).status).toBe(200);
    }
    expect(h.destino).toHaveBeenLastCalledWith(expect.objectContaining({ organizationId: ORG }), {
      id: WEBHOOK,
      pipelineId: "funil-da-campanha",
      stageId: "1a-de-funil-da-campanha",
      campanhaId: CAMPANHA,
    });
    expect(h.naCampanha).toEqual([
      expect.objectContaining({
        organization_id: ORG,
        campaign_id: CAMPANHA,
        landing_page_id: PAGINA,
      }),
    ]);
  });

  it("criar já com a campanha escolhida liga as duas coisas", async () => {
    h.campanha = { id: CAMPANHA, pipeline_id: null };
    expect((await ligar(pedido("POST", { campanha_id: CAMPANHA }), ctx)).status).toBe(201);
    // Campanha sem funil próprio: o lead fica no funil da página.
    expect(h.destino).toHaveBeenCalledWith(expect.anything(), {
      id: WEBHOOK,
      pipelineId: FUNIL,
      stageId: ETAPA,
      campanhaId: CAMPANHA,
    });
  });

  it("recusa campanha que não é da empresa e página sem webhook", async () => {
    expect((await mudar(pedido("PATCH", { ativa: false }), ctx)).status).toBe(409);
    h.tecnico = { webhook_id: WEBHOOK };
    expect((await mudar(pedido("PATCH", { campanha_id: CAMPANHA }), ctx)).status).toBe(404);
    expect(h.destino).not.toHaveBeenCalled();
    expect(h.naCampanha).toEqual([]);
  });

  it("desligar mexe só no liga e desliga", async () => {
    h.tecnico = { webhook_id: WEBHOOK };
    expect((await mudar(pedido("PATCH", { ativa: false }), ctx)).status).toBe(200);
    expect(h.ativa).toHaveBeenCalledWith(expect.anything(), { id: WEBHOOK, ativa: false });
    expect(h.destino).not.toHaveBeenCalled();
  });
});
