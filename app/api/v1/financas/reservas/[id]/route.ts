/**
 * PATCH  /api/v1/financas/reservas/[id]  muda
 * DELETE /api/v1/financas/reservas/[id]  remove (o banco leva junto os previstos que ela criou)
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  COLUNAS_DA_RESERVA,
  autorizarFinancas,
  lerCorpo,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { reservaSchema } from "@/lib/financas/validacao";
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
    return fail("validation_failed", "Reserva inválida.", 422, { requestId });
  const corpo = await lerCorpo(req, reservaSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { data, error } = await supabase
    .from("fin_reservas")
    .update(corpo.dados)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select(COLUNAS_DA_RESERVA)
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "reservas.mudar");
  if (!data) return fail("not_found", "Reserva não encontrada.", 404, { requestId });
  await audit({
    action: "financas.reserva_alterada",
    resourceType: "fin_reserva",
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
    return fail("validation_failed", "Reserva inválida.", 422, { requestId });
  const { data, error } = await supabase
    .from("fin_reservas")
    .delete()
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("id")
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "reservas.apagar");
  if (!data) return fail("not_found", "Reserva não encontrada.", 404, { requestId });
  await audit({
    action: "financas.reserva_removida",
    resourceType: "fin_reserva",
    resourceId: id,
    requestId,
  });
  return ok({ deleted: true }, { requestId });
}
