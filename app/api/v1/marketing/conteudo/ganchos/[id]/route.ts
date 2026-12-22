/**
 * PATCH  /api/v1/marketing/conteudo/ganchos/[id] — muda campos ou a ordem (manager+).
 * DELETE /api/v1/marketing/conteudo/ganchos/[id] — apaga; as peças continuam como estão (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { edicaoDoGanchoSchema } from "@/lib/conteudo/playbook";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoCadastro,
  type AcessoAoConteudo,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const idValido = (id: string) => z.string().uuid().safeParse(id).success;
const naoEncontrado = (a: AcessoAoConteudo) =>
  fail("not_found", a.t("Gancho não encontrado."), 404, { requestId: a.requestId });

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return naoEncontrado(a);
  const corpo = edicaoDoGanchoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { data, error } = await a.supabase
    .from("conteudo_ganchos")
    .update(corpo.data)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return erroDoCadastro(a, error);
  if (!data) return naoEncontrado(a);
  // Arrastar muda só a ordem, e muitas vezes: não enche a auditoria.
  const campos = Object.keys(corpo.data).filter((c) => c !== "position");
  if (campos.length > 0) {
    await audit({
      action: "conteudo_gancho.updated",
      actorUserId: a.userId,
      organizationId: a.orgId,
      resourceType: "conteudo_ganchos",
      resourceId: id,
      metadata: { campos },
      requestId: a.requestId,
    });
  }
  return ok({ id }, { requestId: a.requestId });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return naoEncontrado(a);
  const { data, error } = await a.supabase
    .from("conteudo_ganchos")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return erroDoCadastro(a, error);
  if (!data) return naoEncontrado(a);
  await audit({
    action: "conteudo_gancho.deleted",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_ganchos",
    resourceId: id,
    requestId: a.requestId,
  });
  return ok({ id }, { requestId: a.requestId });
}
