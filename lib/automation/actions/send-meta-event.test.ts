import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAction } from "@/lib/automation/actions";
import type { ActionCtx } from "@/lib/automation/types";
import { chaveDoEventoDaAutomacao } from "@/lib/conversoes/evento-de-automacao";
import { processarConversao } from "@/lib/conversoes/envio.handler";
import { lerRegistro } from "@/lib/conversoes/registro-de-envio";
import { EVENTOS_DA_META } from "@/lib/conversoes/regras-meta";
import "@/lib/automation/actions/send-meta-event";

vi.mock("@/lib/conversoes/envio.handler", () => ({ processarConversao: vi.fn() }));
vi.mock("@/lib/conversoes/registro-de-envio", () => ({ lerRegistro: vi.fn() }));

const EVENTO = EVENTOS_DA_META[0]!.valor;

function ctxCom({ lead = { id: "l1" } as object | null, jaEnviado = false } = {}) {
  const filtros: Array<[string, unknown]> = [];
  const rpc = vi.fn(async () => ({ error: null }));
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => {
      filtros.push([c, v]);
      return q;
    },
    maybeSingle: async () => ({ data: { settings: {} }, error: null }),
    limit: async () => ({ data: jaEnviado ? [{ id: "d" }] : [], error: null }),
  };
  const ctx = {
    admin: { from: () => q, rpc },
    organizationId: "org-1",
    ruleId: "r1",
    event: { id: "e1", organization_id: "de-outro-lugar", entity_id: "x", payload: {} },
    context: lead ? { lead } : {},
  } as unknown as ActionCtx;
  return { ctx, filtros, rpc };
}
const rodar = (ctx: ActionCtx, config: object = { evento: EVENTO }) =>
  getAction("send_meta_event")!.execute(ctx, config as Record<string, unknown>);

describe("send_meta_event", () => {
  beforeEach(() => vi.clearAllMocks());

  it("envia pela rotina de sempre, na organização da automação", async () => {
    vi.mocked(processarConversao).mockResolvedValue({ status: "ok" } as never);
    const { ctx, filtros } = ctxCom();
    expect(await rodar(ctx)).toMatchObject({ status: "success" });
    expect(filtros).toContainEqual(["organization_id", "org-1"]);
    expect(processarConversao).toHaveBeenCalledWith(
      expect.objectContaining({ organization_id: "org-1", entity_id: "l1" }),
      expect.objectContaining({ evento: chaveDoEventoDaAutomacao(EVENTO), eventoMeta: EVENTO }),
    );
  });

  it("o mesmo evento conta uma vez por lead, mesmo que outra regra já o tenha mandado", async () => {
    const { ctx } = ctxCom({ jaEnviado: true });
    expect(await rodar(ctx)).toMatchObject({ status: "skipped", detail: { reason: "ja_enviada" } });
    expect(processarConversao).not.toHaveBeenCalled();
  });

  it("quem não veio de anúncio é pulado, com a explicação", async () => {
    vi.mocked(processarConversao).mockResolvedValue({
      status: "skipped",
      detail: "sem_atribuicao",
    } as never);
    const r = await rodar(ctxCom().ctx);
    expect(r).toMatchObject({ status: "skipped" });
    expect(String(r.detail?.explicacao)).toContain("anúncio da Meta");
  });

  it("instabilidade da Meta pede o reenvio em vez de perder o evento", async () => {
    vi.mocked(processarConversao).mockResolvedValue({
      status: "error",
      detail: "timeout",
    } as never);
    vi.mocked(lerRegistro).mockResolvedValue({
      event_occurred_at: "2026-12-01T00:00:00Z",
    } as never);
    const { ctx, rpc } = ctxCom();
    expect(await rodar(ctx)).toMatchObject({ status: "postponed" });
    expect(rpc).toHaveBeenCalledWith(
      "emit_event",
      expect.objectContaining({
        p_event_type: "ad_conversion.retry_requested",
        p_organization_id: "org-1",
      }),
    );
  });

  it("sem lead ou sem evento escolhido, não chama a Meta", async () => {
    expect(await rodar(ctxCom({ lead: null }).ctx)).toMatchObject({ status: "skipped" });
    expect(await rodar(ctxCom().ctx, { evento: "" })).toMatchObject({ status: "failed" });
    expect(processarConversao).not.toHaveBeenCalled();
  });
});
