/**
 * PATCH/DELETE /api/v1/admin/ia-chaves/[id] — liga/desliga, renomeia, muda o teto ou apaga uma chave
 * da agência. Só platform admin com escrita plena. O texto da chave nunca muda: cadastra-se outra.
 */
import { randomUUID } from "node:crypto";

import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { alterarChaveSchema } from "@/lib/ia-da-agencia/tipos";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const idSchema = z.string().uuid();

export async function PATCH(req: Request, { params }: Ctx): Promise<Response> {
  const requestId = randomUUID();
  let ctx: Awaited<ReturnType<typeof requirePlatformAdminEscrita>>;
  try {
    ctx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const chave = idSchema.safeParse((await params).id);
  if (!chave.success) return fail("validation_error", "Chave inválida.", 422, { requestId });
  const chaveId = chave.data;
  const json: unknown = await req.json().catch(() => null);
  const corpo = alterarChaveSchema.safeParse(json);
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const c = corpo.data;
  const mudanca: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (c.ativa !== undefined) mudanca.is_active = c.ativa;
  if (c.label !== undefined) mudanca.label = c.label;
  if (c.tetoMensalCents !== undefined) mudanca.teto_mensal_cents = c.tetoMensalCents;
  if (c.modelo !== undefined) mudanca.modelo = c.modelo;
  const { data, error } = await createAdminClient()
    .from("plataforma_ia_chaves")
    .update(mudanca)
    .eq("id", chaveId)
    .select("id")
    .maybeSingle();
  if (error?.code === "23505")
    return fail("conflict", "Já existe uma chave com esse nome.", 409, { requestId });
  if (error) return fail("internal_error", "Não deu para alterar.", 500, { requestId });
  if (!data) return fail("not_found", "Chave não encontrada.", 404, { requestId });
  void audit({
    action: "ia_agencia.chave_alterada",
    actorUserId: ctx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_ia_chaves",
    resourceId: chaveId,
    metadata: { campos: Object.keys(c) },
  });
  return ok({ id: chaveId }, { requestId });
}

export async function DELETE(_req: Request, { params }: Ctx): Promise<Response> {
  const requestId = randomUUID();
  let ctx: Awaited<ReturnType<typeof requirePlatformAdminEscrita>>;
  try {
    ctx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const chave = idSchema.safeParse((await params).id);
  if (!chave.success) return fail("validation_error", "Chave inválida.", 422, { requestId });
  const chaveId = chave.data;
  const { error } = await createAdminClient()
    .from("plataforma_ia_chaves")
    .delete()
    .eq("id", chaveId);
  if (error) return fail("internal_error", "Não deu para apagar.", 500, { requestId });
  void audit({
    action: "ia_agencia.chave_removida",
    actorUserId: ctx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_ia_chaves",
    resourceId: chaveId,
    metadata: {},
  });
  return ok({ id: chaveId }, { requestId });
}
