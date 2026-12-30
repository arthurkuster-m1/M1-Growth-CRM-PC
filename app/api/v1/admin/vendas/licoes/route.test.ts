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

import { LICOES, textoDe } from "@/lib/vendas/metodos";
import { TECNICAS, textoDaTecnica } from "@/lib/vendas/tecnicas";

import { PUT } from "./route";

const pedir = (corpo: unknown) =>
  PUT(new Request("http://x/api", { method: "PUT", body: JSON.stringify(corpo) }));
const { id } = LICOES[0]!;
const texto = textoDe(LICOES[0]!);

beforeEach(() => {
  vi.clearAllMocks();
  escrita.mockResolvedValue({ user: { id: "u1" } });
  suporte.mockResolvedValue(null);
  upsert.mockResolvedValue({ error: null });
  eq.mockResolvedValue({ error: null });
});

it("salva a lição em JSON, e null volta ao original", async () => {
  expect((await pedir({ id, texto })).status).toBe(200);
  expect(JSON.parse(upsert.mock.calls[0]![0].texto)).toEqual(texto);
  expect((await pedir({ id, texto: null })).status).toBe(200);
  expect(eq).toHaveBeenCalledWith("id", id);
});

it("recusa quem não é da agência, id que não é de lição e texto incompleto", async () => {
  expect((await pedir({ id: "persona", texto })).status).toBe(422);
  expect((await pedir({ id, texto: { ...texto, fale: " " } })).status).toBe(422);
  escrita.mockRejectedValue(new Error("não"));
  expect((await pedir({ id, texto })).status).toBe(403);
  expect(upsert).not.toHaveBeenCalled();
});

it("a técnica se salva com os campos dela, e uma não passa pelo formato da outra", async () => {
  const t = TECNICAS[0]!;
  expect((await pedir({ id: t.id, texto: textoDaTecnica(t) })).status).toBe(200);
  expect(JSON.parse(upsert.mock.calls[0]![0].texto)).toEqual(textoDaTecnica(t));
  expect((await pedir({ id: t.id, texto: null })).status).toBe(200);
  expect((await pedir({ id: t.id, texto })).status).toBe(422);
  expect((await pedir({ id, texto: textoDaTecnica(t) })).status).toBe(422);
});
