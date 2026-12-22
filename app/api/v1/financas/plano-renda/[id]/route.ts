/**
 * PATCH  /api/v1/financas/plano-renda/[id]  muda
 * DELETE /api/v1/financas/plano-renda/[id]  remove
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  COLUNAS_DO_PLANO_DE_RENDA,
  autorizarFinancas,
  lerCorpo,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { mudancaDaLinhaDoPlanoSchema } from "@/lib/financas/validacao";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Contexto = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Contexto): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success)
    return fail("validation_failed", "Linha inválida.", 422, { requestId });
  const corpo = await lerCorpo(req, mudancaDaLinhaDoPlanoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  if (Object.keys(corpo.dados).length === 0)
    return fail("validation_failed", "Nada para mudar.", 422, { requestId });
  const { data, error } = await supabase
    .from("fin_income_plan")
    .update(corpo.dados)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select(COLUNAS_DO_PLANO_DE_RENDA)
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "plano-renda.mudar");
  if (!data) return fail("not_found", "Linha não encontrada.", 404, { requestId });
  await audit({
    action: "financas.plano_renda_alterado",
    resourceType: "fin_income_plan",
    resourceId: id,
    requestId,
    metadata: { campos: Object.keys(corpo.dados) },
  });
  return ok(data, { requestId });
}

export async function DELETE(_req: NextRequest, { params }: Contexto): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success)
    return fail("validation_failed", "Linha inválida.", 422, { requestId });
  const { data, error } = await supabase
    .from("fin_income_plan")
    .delete()
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("id")
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "plano-renda.apagar");
  if (!data) return fail("not_found", "Linha não encontrada.", 404, { requestId });
  await audit({
    action: "financas.plano_renda_alterado",
    resourceType: "fin_income_plan",
    resourceId: id,
    requestId,
    metadata: { removida: true },
  });
  return ok({ deleted: true }, { requestId });
}
