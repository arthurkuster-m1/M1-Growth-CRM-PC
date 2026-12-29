import { beforeEach, describe, expect, it, vi } from "vitest";

import { statusDoCompromisso } from "@/components/agenda/PaginaDoCompromisso";
import { cruzaBloqueio, intervaloDoBloqueio } from "@/lib/agenda/bloqueios";
import { ehConflitoDeHorario } from "@/lib/agenda/conflito";
import { ehProfissionalSemAcesso } from "@/lib/agenda/profissionais";
import {
  comPausa,
  diaComErro,
  horariosDaSemana,
  semanaParaEditar,
} from "@/lib/agenda/semana-de-trabalho";

const h = vi.hoisted(() => ({
  papel: { ok: true } as Record<string, unknown>,
  escrita: null as Response | null,
  requireRole: vi.fn(),
  vinculo: null as { user_id: string } | null,
  usuario: null as Record<string, unknown> | null,
  marcados: 0,
  filtros: [] as Array<[string, string, unknown]>,
  gravou: [] as Array<{ tabela: string; op: string }>,
  updateUser: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/lib/auth/require-role", () => ({ requireRole: h.requireRole }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => h.escrita }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: h.usuario } }),
        updateUserById: h.updateUser,
      },
    },
    from: (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "in", "gt"])
        q[m] = (coluna: string, valor: unknown) => {
          if (m === "eq") h.filtros.push([tabela, coluna, valor]);
          return q;
        };
      for (const op of ["update", "delete"])
        q[op] = () => {
          h.gravou.push({ tabela, op });
          return q;
        };
      q.maybeSingle = async () => ({ data: h.vinculo });
      q.then = (ok: (v: unknown) => unknown) => ok({ data: [], count: h.marcados, error: null });
      return q;
    },
  }),
}));

import { DELETE, PATCH } from "@/app/api/v1/agenda/profissionais/[id]/route";

const ORG = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const ctx = (id = ID) => ({ params: Promise.resolve({ id }) });
const pedido = (corpo?: unknown) =>
  new Request("http://x/api", { method: "PATCH", body: JSON.stringify(corpo ?? {}) });

beforeEach(() => {
  h.requireRole.mockResolvedValue({ ok: true, user: { id: "gerente" }, org: { orgId: ORG } });
  h.escrita = null;
  h.vinculo = { user_id: ID };
  h.usuario = { app_metadata: { profissional_sem_acesso: true } };
  h.marcados = 0;
  h.filtros = [];
  h.gravou = [];
  h.updateUser.mockClear();
});

describe("status do Essencial", () => {
  it("são cinco palavras simples, com ou sem venda", () => {
    const nomes = (["pending", "confirmed", "completed", "no_show", "cancelled"] as const).map(
      (status) => statusDoCompromisso({ status }, true, true).rotulo,
    );
    expect(nomes).toEqual(["Marcado", "Confirmado", "Compareceu", "Faltou", "Cancelado"]);
  });
});

describe("bloqueio", () => {
  const FUSO = "America/Sao_Paulo";
  const banco = (linhas: unknown[], error: unknown = null) => {
    const q: Record<string, unknown> = {};
    for (const m of ["from", "select", "eq", "gte", "lte"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) => ok({ data: linhas, error });
    return q as never;
  };
  const almoco = { exception_date: "2027-03-10", start_minute: 720, end_minute: 780 };
  const pergunta = (de: string, ate: string) => ({
    donoId: ID,
    inicio: new Date(`2027-03-10T${de}:00-03:00`),
    fim: new Date(`2027-03-10T${ate}:00-03:00`),
    fuso: FUSO,
  });

  it("é lido no fuso da empresa, e o dia todo vira a noite (inclusive no fim do ano)", () => {
    expect(intervaloDoBloqueio(almoco, FUSO).inicio.toISOString()).toBe("2027-03-10T15:00:00.000Z");
    const dia = { exception_date: "2027-12-31", start_minute: 0, end_minute: 1440 };
    expect(intervaloDoBloqueio(dia, FUSO).fim.toISOString()).toBe("2028-01-01T03:00:00.000Z");
  });

  it("pega quem encosta por dentro e solta quem só encosta na borda", async () => {
    const cruza = (de: string, ate: string) =>
      cruzaBloqueio(banco([almoco]), ORG, pergunta(de, ate));
    expect(await cruza("11:45", "12:15")).toBe(true);
    expect(await cruza("12:10", "12:40")).toBe(true);
    expect(await cruza("11:30", "12:00")).toBe(false);
    expect(await cruza("13:00", "13:30")).toBe(false);
  });

  it("sem resposta do banco, lança em vez de dizer que está livre", async () => {
    await expect(
      cruzaBloqueio(banco([], { message: "fora" }), ORG, pergunta("12:00", "12:30")),
    ).rejects.toThrow("fora");
  });

  it("só horário ocupado conta como conflito", () => {
    expect(ehConflitoDeHorario({ code: "23P01" })).toBe(true);
    expect(ehConflitoDeHorario({ code: "23505" })).toBe(true);
    expect(ehConflitoDeHorario({ code: "42501" })).toBe(false);
    expect(ehConflitoDeHorario(null)).toBe(false);
  });
});

describe("semana de trabalho", () => {
  const horarios = [
    { dow: 2, start: "13:00", end: "18:00" },
    { dow: 2, start: "09:00", end: "12:00" },
    { dow: 0, start: "09:00", end: "12:00" },
  ];

  it("começa na segunda, junta manhã e tarde e volta igual", () => {
    const semana = semanaParaEditar(horarios);
    expect(semana[0]!.dow).toBe(1);
    expect(semana[1]!.faixas.map((f) => f.start)).toEqual(["09:00", "13:00"]);
    expect(horariosDaSemana(semana)).toHaveLength(3);
  });

  it("acusa horário invertido e período por cima de outro", () => {
    const dia = (...faixas: Array<{ start: string; end: string }>) => [{ dow: 3, faixas }];
    expect(diaComErro(dia({ start: "18:00", end: "09:00" }))).toBe(3);
    expect(
      diaComErro(dia({ start: "09:00", end: "13:00" }, { start: "12:00", end: "18:00" })),
    ).toBe(3);
    expect(
      diaComErro(dia({ start: "09:00", end: "12:00" }, { start: "12:00", end: "18:00" })),
    ).toBeNull();
  });

  it("só oferece pausa quando o dia atravessa o almoço", () => {
    expect(comPausa({ start: "09:00", end: "18:00" })).toHaveLength(2);
    expect(comPausa({ start: "13:00", end: "18:00" })).toBeNull();
  });
});

describe("mexer em um profissional", () => {
  it("só reconhece como sem acesso quem o servidor marcou", () => {
    expect(ehProfissionalSemAcesso({ app_metadata: { profissional_sem_acesso: true } })).toBe(true);
    // `user_metadata` a própria pessoa edita: não vale como prova.
    expect(
      ehProfissionalSemAcesso({
        app_metadata: {},
        user_metadata: { profissional_sem_acesso: true },
      } as never),
    ).toBe(false);
  });

  it("de outra empresa, ou com login próprio: não acha e não grava", async () => {
    h.vinculo = null;
    expect((await PATCH(pedido({ nome: "Novo nome" }), ctx())).status).toBe(404);
    expect((await DELETE(pedido(), ctx())).status).toBe(404);
    h.vinculo = { user_id: ID };
    h.usuario = { app_metadata: {} };
    expect((await PATCH(pedido({ nome: "Novo nome" }), ctx())).status).toBe(404);
    expect((await DELETE(pedido(), ctx())).status).toBe(404);
    expect(h.updateUser).not.toHaveBeenCalled();
    expect(h.gravou).toEqual([]);
  });

  it("com horário marcado adiante, não remove", async () => {
    h.marcados = 2;
    expect((await DELETE(pedido(), ctx())).status).toBe(409);
    expect(h.gravou).toEqual([]);
  });

  it("remove filtrando sempre pela empresa da sessão", async () => {
    expect((await DELETE(pedido(), ctx())).status).toBe(200);
    expect(h.gravou.map((g) => g.tabela)).toContain("user_organizations");
    for (const tabela of new Set(h.filtros.map(([t]) => t)))
      expect(h.filtros).toContainEqual([tabela, "organization_id", ORG]);
  });

  it("quem não é gerente é barrado antes de qualquer leitura", async () => {
    h.requireRole.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await DELETE(pedido(), ctx())).status).toBe(403);
    expect(h.requireRole).toHaveBeenCalledWith("manager", expect.anything());
    expect(h.filtros).toEqual([]);
  });
});
