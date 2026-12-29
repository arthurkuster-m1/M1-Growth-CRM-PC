import { randomUUID } from "node:crypto";
import { z } from "zod";

import { ehProfissionalSemAcesso } from "@/lib/agenda/profissionais";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpo = z.object({ nome: z.string().trim().min(2).max(80) });

/**
 * Só vale para profissional SEM acesso e desta empresa. Quem tem login cuida do próprio nome no perfil
 * e entra e sai pela tela Equipe.
 */
async function profissionalDaEmpresa(
  admin: ReturnType<typeof createAdminClient>,
  org: string,
  id: string,
): Promise<boolean> {
  if (!z.uuid().safeParse(id).success) return false;
  const { data: vinculo } = await admin
    .from("user_organizations")
    .select("user_id")
    .eq("organization_id", org)
    .eq("user_id", id)
    .is("revoked_at", null)
    .maybeSingle();
  if (!vinculo) return false;
  const { data } = await admin.auth.admin.getUserById(id);
  return ehProfissionalSemAcesso(data.user);
}

const NAO_ACHADO = "Profissional não encontrado.";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = corpo.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return fail("validation_failed", "Escreva o nome do profissional.", 422, { requestId });
  const admin = createAdminClient();
  if (!(await profissionalDaEmpresa(admin, auth.org.orgId, id)))
    return fail("not_found", NAO_ACHADO, 404, { requestId });
  const { error } = await admin.auth.admin.updateUserById(id, {
    user_metadata: { full_name: body.data.nome },
  });
  if (error) return fail("internal_error", "Não foi possível salvar o nome.", 500, { requestId });
  void audit({
    action: "agenda.profissional_alterado",
    actorUserId: auth.user.id,
    organizationId: auth.org.orgId,
    resourceType: "membership",
    resourceId: id,
    requestId,
    metadata: { campos: ["nome"] },
  });
  return ok({ user_id: id }, { requestId });
}

/** Tira da agenda. O que ele já atendeu continua no histórico; com horário marcado adiante, recusa. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const org = auth.org.orgId;
  const admin = createAdminClient();
  if (!(await profissionalDaEmpresa(admin, org, id)))
    return fail("not_found", NAO_ACHADO, 404, { requestId });
  const { count, error: erroDaConta } = await admin
    .from("calendar_appointments")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("owner_user_id", id)
    .in("status", ["pending", "confirmed"])
    .gt("ends_at", new Date().toISOString());
  if (erroDaConta)
    return fail("internal_error", "Não foi possível conferir a agenda.", 500, { requestId });
  if ((count ?? 0) > 0)
    return fail(
      "state_conflict",
      `Este profissional ainda tem ${count} horário(s) marcado(s). Passe para outra pessoa ou cancele antes de remover.`,
      409,
      { requestId },
    );
  const agora = new Date().toISOString();
  const { error } = await admin
    .from("user_organizations")
    .update({ revoked_at: agora, updated_at: agora })
    .eq("organization_id", org)
    .eq("user_id", id);
  if (error) return fail("internal_error", "Não foi possível remover.", 500, { requestId });
  // Deixa de ser o profissional dos serviços; a revogação acima já o tira das listas.
  await Promise.all([
    admin
      .from("calendar_event_type_attendants")
      .delete()
      .eq("organization_id", org)
      .eq("user_id", id),
    admin
      .from("calendar_event_types")
      .update({ default_owner_user_id: null })
      .eq("organization_id", org)
      .eq("default_owner_user_id", id),
  ]);
  void audit({
    action: "agenda.profissional_removido",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "membership",
    resourceId: id,
    requestId,
  });
  return ok({ user_id: id }, { requestId });
}
