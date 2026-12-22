/**
 * PATCH  /api/v1/marketing/conteudo/modelos-de-roteiro/[id] — muda o nome, a descrição ou o roteiro (manager+).
 * DELETE /api/v1/marketing/conteudo/modelos-de-roteiro/[id] — apaga; as peças feitas com ele não mudam (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { edicaoDoModeloSchema } from "@/lib/conteudo/modelos-de-roteiro";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoConteudo,
  type AcessoAoConteudo,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const idValido = (id: string) => z.string().uuid().safeParse(id).success;
const naoEncontrado = (a: AcessoAoConteudo) =>
  fail("not_found", a.t("Modelo não encontrado."), 404, { requestId: a.requestId });

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return naoEncontrado(a);
  const corpo = edicaoDoModeloSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { data, error } = await a.supabase
    .from("conteudo_modelos_de_roteiro")
    .update(corpo.data)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao salvar o modelo.");
  if (!data) return naoEncontrado(a);
  await audit({
    action: "conteudo_modelo.updated",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_modelos_de_roteiro",
    resourceId: id,
    metadata: { campos: Object.keys(corpo.data) },
    requestId: a.requestId,
  });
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
    .from("conteudo_modelos_de_roteiro")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao salvar o modelo.");
  if (!data) return naoEncontrado(a);
  await audit({
    action: "conteudo_modelo.deleted",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_modelos_de_roteiro",
    resourceId: id,
    requestId: a.requestId,
  });
  return ok({ id }, { requestId: a.requestId });
}
