/**
 * PUT /api/v1/admin/ia-chaves/atribuicoes — escolhe qual chave da agência uma empresa-cliente usa
 * (ou tira a escolha com `chaveId: null`). Só platform admin com escrita plena.
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { atribuicaoSchema } from "@/lib/ia-da-agencia/tipos";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function PUT(req: Request): Promise<Response> {
  const requestId = randomUUID();
  let ctx: Awaited<ReturnType<typeof requirePlatformAdminEscrita>>;
  try {
    ctx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const json: unknown = await req.json().catch(() => null);
  const corpo = atribuicaoSchema.safeParse(json);
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { organizationId, chaveId } = corpo.data;
  const admin = createAdminClient();
  const { data: org } = await admin
    .from("organizations")
    .select("id")
    .eq("id", organizationId)
    .maybeSingle();
  if (!org) return fail("not_found", "Empresa não encontrada.", 404, { requestId });
  if (chaveId === null) {
    const { error } = await admin
      .from("plataforma_ia_chaves_clientes")
      .delete()
      .eq("organization_id", organizationId);
    if (error) return fail("internal_error", "Não deu para tirar a chave.", 500, { requestId });
  } else {
    const { data: chave } = await admin
      .from("plataforma_ia_chaves")
      .select("id")
      .eq("id", chaveId)
      .maybeSingle();
    if (!chave) return fail("not_found", "Chave não encontrada.", 404, { requestId });
    const { error } = await admin.from("plataforma_ia_chaves_clientes").upsert({
      organization_id: organizationId,
      chave_id: chaveId,
      atribuida_por: ctx.user.id,
      atribuida_em: new Date().toISOString(),
    });
    if (error) return fail("internal_error", "Não deu para atribuir a chave.", 500, { requestId });
  }
  void audit({
    action: "ia_agencia.chave_atribuida",
    actorUserId: ctx.user.id,
    organizationId,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "organizations",
    resourceId: organizationId,
    metadata: { chaveId },
  });
  return ok({ organizationId, chaveId }, { requestId });
}
