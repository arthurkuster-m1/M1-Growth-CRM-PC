/**
 * DELETE /api/v1/marketing/conteudo/planejamento/[id] — cancela um plano que começa hoje ou depois
 * (manager+). Volta a valer o anterior. Plano que já valeu em algum dia passado não se apaga.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { autorizarConteudo, erroDoConteudo, hojeNaEmpresa } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  const naoDa = () =>
    fail("not_found", a.t("Este plano já valeu ou não existe mais."), 404, {
      requestId: a.requestId,
    });
  if (!z.string().uuid().safeParse(id).success) return naoDa();
  const { data, error } = await a.supabase
    .from("conteudo_planos")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .gte("inicio", await hojeNaEmpresa(a))
    .select("id, inicio")
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao cancelar o plano.");
  if (!data) return naoDa();
  await audit({
    action: "conteudo_plano.deleted",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_planos",
    resourceId: id,
    metadata: { inicio: data.inicio },
    requestId: a.requestId,
  });
  return ok({ id }, { requestId: a.requestId });
}
