import { beforeEach, expect, it, vi } from "vitest";

const escrita = vi.fn();
const suporte = vi.fn();
const upsert = vi.fn();
const eq = vi.fn();
vi.mock("@/lib/auth/requirePlatformAdmin", () => ({
  requirePlatformAdminEscrita: () => escrita(),
  falhaDaEscritaDePlatformAdmin: () => Response.json({ error: {} }, { status: 403 }),
}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: () => suporte() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ upsert, delete: () => ({ eq }) }) }),
}));

import { audit } from "@/lib/audit";

import { PUT } from "./route";

const pedir = (corpo: unknown) =>
  PUT(new Request("http://x/api", { method: "PUT", body: JSON.stringify(corpo) }));
const TEXTO = "Um texto da agência com bem mais de quarenta caracteres.";

beforeEach(() => {
  vi.clearAllMocks();
  escrita.mockResolvedValue({ user: { id: "u1" } });
  suporte.mockResolvedValue(null);
  upsert.mockResolvedValue({ error: null });
  eq.mockResolvedValue({ error: null });
});

it("salva o texto e registra quem mudou, sem guardar o texto no registro", async () => {
  expect((await pedir({ id: "persona", texto: ` ${TEXTO} ` })).status).toBe(200);
  expect(upsert.mock.calls[0]![0]).toMatchObject({ id: "persona", texto: TEXTO, updated_by: "u1" });
  expect(JSON.stringify(vi.mocked(audit).mock.calls)).not.toContain("quarenta");
});

it("texto null apaga a edição (volta ao padrão)", async () => {
  expect((await pedir({ id: "persona", texto: null })).status).toBe(200);
  expect(eq).toHaveBeenCalledWith("id", "persona");
  expect(upsert).not.toHaveBeenCalled();
});

it("quem não é da agência não grava", async () => {
  escrita.mockRejectedValue(new Error("não"));
  expect((await pedir({ id: "persona", texto: TEXTO })).status).toBe(403);
  expect(upsert).not.toHaveBeenCalled();
});

it("acompanhamento só de leitura não grava", async () => {
  suporte.mockResolvedValue(Response.json({ error: {} }, { status: 403 }));
  expect((await pedir({ id: "persona", texto: TEXTO })).status).toBe(403);
  expect(upsert).not.toHaveBeenCalled();
});

it("recusa prompt que não existe e texto curto demais", async () => {
  expect((await pedir({ id: "nao-existe", texto: TEXTO })).status).toBe(422);
  expect((await pedir({ id: "persona", texto: "oi" })).status).toBe(422);
});

it("sem a migration 0739, diz o que falta", async () => {
  upsert.mockResolvedValue({ error: { code: "PGRST205", message: "schema cache" } });
  const r = await pedir({ id: "persona", texto: TEXTO });
  expect(r.status).toBe(503);
  expect(JSON.stringify(await r.json())).toContain("0739");
});
