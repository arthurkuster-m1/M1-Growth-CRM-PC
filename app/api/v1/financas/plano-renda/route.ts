/**
 * GET  /api/v1/financas/plano-renda  a lista
 * POST /api/v1/financas/plano-renda  cria
 * Piso `manager`; a empresa é a da sessão, nunca do corpo.
 */
import type { NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  COLUNAS_DO_PLANO_DE_RENDA,
  autorizarFinancas,
  lerCorpo,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { novaLinhaDoPlanoSchema } from "@/lib/financas/validacao";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { data, error } = await supabase
    .from("fin_income_plan")
    .select(COLUNAS_DO_PLANO_DE_RENDA)
    .eq("organization_id", orgId)
    .order("ordem")
    .order("created_at");
  if (error) return respostaDeErroDoBanco(error, requestId, "plano-renda.ler");
  return ok(data ?? [], { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const corpo = await lerCorpo(req, novaLinhaDoPlanoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { data, error } = await supabase
    .from("fin_income_plan")
    .insert({ ...corpo.dados, organization_id: orgId })
    .select(COLUNAS_DO_PLANO_DE_RENDA)
    .single();
  if (error) return respostaDeErroDoBanco(error, requestId, "plano-renda.criar");
  await audit({
    action: "financas.plano_renda_alterado",
    resourceType: "fin_income_plan",
    resourceId: data.id as string,
    requestId,
  });
  return ok(data, { requestId, status: 201 });
}
