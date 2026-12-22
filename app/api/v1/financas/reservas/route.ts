/**
 * GET  /api/v1/financas/reservas  a lista
 * POST /api/v1/financas/reservas  cria
 * Piso `manager`; a empresa é a da sessão, nunca do corpo.
 */
import type { NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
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

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { data, error } = await supabase
    .from("fin_reservas")
    .select(COLUNAS_DA_RESERVA)
    .eq("organization_id", orgId)
    .order("nome");
  if (error) return respostaDeErroDoBanco(error, requestId, "reservas.ler");
  return ok(data ?? [], { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const corpo = await lerCorpo(req, reservaSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { data, error } = await supabase
    .from("fin_reservas")
    .insert({ ...corpo.dados, organization_id: orgId })
    .select(COLUNAS_DA_RESERVA)
    .single();
  if (error) return respostaDeErroDoBanco(error, requestId, "reservas.criar");
  await audit({
    action: "financas.reserva_criada",
    resourceType: "fin_reserva",
    resourceId: data.id as string,
    requestId,
  });
  return ok(data, { requestId, status: 201 });
}
