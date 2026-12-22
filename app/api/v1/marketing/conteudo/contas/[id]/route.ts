/**
 * DELETE /api/v1/marketing/conteudo/contas/[id] — desconecta (manager+): a chave é apagada. Os posts
 * e os números já lidos ficam; só param de se atualizar.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { autorizarConteudo, erroDoConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  const naoTem = () =>
    fail("not_found", a.t("Esta conta já não está conectada."), 404, { requestId: a.requestId });
  if (!z.string().uuid().safeParse(id).success) return naoTem();
  const { data, error } = await createAdminClient()
    .from("conteudo_contas")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id, rede, nome")
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao desconectar a conta.");
  if (!data) return naoTem();
  await audit({
    action: "conteudo_conta.disconnected",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_contas",
    resourceId: id,
    metadata: { rede: data.rede, nome: data.nome },
    requestId: a.requestId,
    bypassedRls: true,
  });
  return ok({ id }, { requestId: a.requestId });
}
