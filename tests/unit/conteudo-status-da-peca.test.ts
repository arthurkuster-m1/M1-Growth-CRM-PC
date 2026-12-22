/** A rota que muda a peça de etapa: quem pode, sobre qual versão e em qual empresa. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "11111111-1111-4111-8111-111111111111";
const PECA = "22222222-2222-4222-8222-222222222222";

const cena = vi.hoisted(() => ({
  agencia: false,
  papelPedido: "" as string,
  peca: null as Record<string, unknown> | null,
  gravaOk: true,
  updates: [] as Array<{ tabela: string; valores: Record<string, unknown>; filtros: unknown[][] }>,
  inserts: [] as Array<{ tabela: string; valores: Record<string, unknown> }>,
}));

vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/conteudo/servidor", async () => {
  const { fail } = await import("@/lib/api/wrappers");
  return {
    autorizarConteudo: async (papel: string) => {
      cena.papelPedido = papel;
      if (papel === "manager" && !cena.agencia) {
        return { ok: false, response: fail("forbidden", "não", 403) };
      }
      return {
        ok: true,
        requestId: "r",
        t: (s: string) => s,
        userId: "u",
        autor: "Pessoa",
        orgId: ORG,
        podeEditar: cena.agencia,
      };
    },
    carregarPeca: async () => ({ peca: cena.peca, erro: null }),
    pecaNaoEncontrada: () => fail("not_found", "x", 404),
    dadosInvalidos: () => fail("validation_failed", "x", 422),
    erroDoConteudo: () => fail("internal_error", "x", 500),
  };
});
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const filtros: unknown[][] = [];
      let gravando = false;
      const q = {
        select: () => q,
        eq: (...f: unknown[]) => (filtros.push(f), q),
        update: (valores: Record<string, unknown>) => {
          gravando = true;
          cena.updates.push({ tabela, valores, filtros });
          return q;
        },
        insert: async (valores: Record<string, unknown>) => {
          cena.inserts.push({ tabela, valores });
          return { error: null };
        },
        maybeSingle: async () => ({
          data: gravando
            ? cena.gravaOk
              ? { id: PECA }
              : null
            : { ...cena.peca, titulo: "gravado", updated_at: "2026-12-22T00:00:00Z" },
          error: null,
        }),
      };
      return q;
    },
  }),
}));

import { POST } from "@/app/api/v1/marketing/conteudo/pecas/[id]/status/route";

const pedir = (corpo: unknown) =>
  POST(
    new Request("http://x/", { method: "POST", body: JSON.stringify(corpo) }) as Parameters<
      typeof POST
    >[0],
    { params: Promise.resolve({ id: PECA }) },
  );

beforeEach(() => {
  cena.agencia = false;
  cena.gravaOk = true;
  cena.updates = [];
  cena.inserts = [];
  cena.peca = {
    id: PECA,
    status: "em_revisao",
    versao: 3,
    titulo: "t",
    blocos: [{ id: "b", tipo: "texto", texto: "oi" }],
    criativos: [],
    enviado_em: null,
  };
});

describe("mudar a etapa da peça", () => {
  it("o cliente aprova a versão que viu, na empresa da sessão, e fica registrado", async () => {
    expect((await pedir({ acao: "aprovar", versao: 3 })).status).toBe(200);
    expect(cena.updates).toHaveLength(1);
    const { valores, filtros } = cena.updates[0]!;
    expect(valores).toMatchObject({ status: "aprovado", aprovado_pela_agencia: false });
    expect(filtros).toEqual(
      expect.arrayContaining([
        ["organization_id", ORG],
        ["id", PECA],
        ["status", "em_revisao"],
        ["versao", 3],
      ]),
    );
    expect(cena.inserts[0]!.valores).toMatchObject({
      tipo: "aprovacao",
      organization_id: ORG,
      pela_agencia: false,
    });
  });

  it("recusa aprovar uma versão antiga, sem gravar nada", async () => {
    expect((await pedir({ acao: "aprovar", versao: 2 })).status).toBe(409);
    expect(cena.updates).toEqual([]);
  });

  it("se a peça mudou no meio do caminho, recusa e não registra", async () => {
    cena.gravaOk = false;
    expect((await pedir({ acao: "aprovar", versao: 3 })).status).toBe(409);
    expect(cena.inserts).toEqual([]);
  });

  it("ajuste sem comentário é recusado; com comentário, guarda o que foi pedido", async () => {
    expect((await pedir({ acao: "pedir_ajuste", versao: 3 })).status).toBe(422);
    expect(cena.updates).toEqual([]);
    expect(
      (await pedir({ acao: "pedir_ajuste", versao: 3, comentario: "trocar a capa" })).status,
    ).toBe(200);
    expect(cena.inserts[0]!.valores).toMatchObject({ tipo: "ajuste", comentario: "trocar a capa" });
  });

  it("o cliente não envia, não põe no ar e não volta para rascunho", async () => {
    for (const acao of ["enviar", "por_no_ar", "voltar_para_rascunho", "virar_peca"]) {
      expect((await pedir({ acao })).status).toBe(403);
      expect(cena.papelPedido).toBe("manager");
    }
    expect(cena.updates).toEqual([]);
  });

  it("a agência que aprova fica registrada como em nome do cliente", async () => {
    cena.agencia = true;
    expect((await pedir({ acao: "aprovar", versao: 3 })).status).toBe(200);
    expect(cena.updates[0]!.valores).toMatchObject({ aprovado_pela_agencia: true });
    expect(cena.inserts[0]!.valores).toMatchObject({ pela_agencia: true });
  });

  it("enviar sobe a versão, limpa o ok antigo e guarda a cópia do que está gravado", async () => {
    cena.agencia = true;
    cena.peca!.status = "ajuste_pedido";
    expect((await pedir({ acao: "enviar" })).status).toBe(200);
    expect(cena.updates[0]!.valores).toMatchObject({
      status: "em_revisao",
      versao: 4,
      aprovado_em: null,
    });
    expect(cena.updates[0]!.filtros).toContainEqual(["updated_at", "2026-12-22T00:00:00Z"]);
    expect(cena.inserts[0]!.valores).toMatchObject({ versao: 4, copia: { titulo: "gravado" } });
  });

  it("não envia peça em branco", async () => {
    cena.agencia = true;
    Object.assign(cena.peca!, { status: "rascunho", blocos: [], criativos: [] });
    expect((await pedir({ acao: "enviar" })).status).toBe(422);
    expect(cena.updates).toEqual([]);
  });

  it("na lista, a agência põe a peça em qualquer etapa; o cliente não", async () => {
    expect((await pedir({ para: "no_ar" })).status).toBe(403);
    cena.agencia = true;
    cena.peca!.status = "rascunho";
    expect((await pedir({ para: "no_ar" })).status).toBe(200);
    expect(cena.updates[0]!.valores).toEqual({ status: "no_ar" });
    expect(cena.inserts).toEqual([]);
  });

  it("na lista, pôr em revisão é um envio de verdade: versão nova e a cópia do cliente", async () => {
    cena.agencia = true;
    cena.peca!.status = "no_ar";
    expect((await pedir({ para: "em_revisao" })).status).toBe(200);
    expect(cena.updates[0]!.valores).toMatchObject({ versao: 4, aprovado_em: null });
    expect(cena.inserts[0]!.valores).toMatchObject({ tipo: "envio", versao: 4 });
  });

  it("voltar para aprovado não troca quem aprovou; aprovar sem ok fica como da agência", async () => {
    cena.agencia = true;
    cena.peca = { ...cena.peca, status: "no_ar", aprovado_em: "2026-12-01T00:00:00Z" };
    await pedir({ para: "aprovado" });
    expect(cena.updates[0]!.valores).toEqual({ status: "aprovado" });
    cena.peca = { ...cena.peca, status: "rascunho", aprovado_em: null };
    await pedir({ para: "aprovado" });
    expect(cena.updates[1]!.valores).toMatchObject({ aprovado_pela_agencia: true });
    expect(cena.inserts).toHaveLength(1);
  });
});
