/**
 * GET  /api/v1/financas/recorrentes  a lista
 * POST /api/v1/financas/recorrentes  cria
 * Piso `manager`; a empresa é a da sessão, nunca do corpo.
 */
import type { NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { mapearRecorrente } from "@/lib/financas/mapear";
import {
  COLUNAS_DO_RECORRENTE,
  autorizarFinancas,
  lerCorpo,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { recorrenteSchema } from "@/lib/financas/validacao";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { data, error } = await supabase
    .from("fin_recurring")
    .select(COLUNAS_DO_RECORRENTE)
    .eq("organization_id", orgId)
    .order("descricao");
  if (error) return respostaDeErroDoBanco(error, requestId, "recorrentes.ler");
  return ok((data ?? []).map(mapearRecorrente), { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const corpo = await lerCorpo(req, recorrenteSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { data, error } = await supabase
    .from("fin_recurring")
    .insert({ ...corpo.dados, inicio_mes: `${corpo.dados.inicio_mes}-01`, organization_id: orgId })
    .select(COLUNAS_DO_RECORRENTE)
    .single();
  if (error) return respostaDeErroDoBanco(error, requestId, "recorrentes.criar");
  await audit({
    action: "financas.recorrente_criado",
    resourceType: "fin_recurring",
    resourceId: data.id as string,
    requestId,
  });
  return ok(mapearRecorrente(data), { requestId, status: 201 });
}
