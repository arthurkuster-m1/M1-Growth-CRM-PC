/**
 * POST /api/v1/financas/reservas/sincronizar — recalcula os previstos das reservas (mês atual + 12). O banco já faz
 * isso a cada lançamento gravado; as telas chamam ao abrir, para o mês novo já nascer com o previsto dele.
 * Sem linha de auditoria: não é decisão de ninguém, é recontar o que já está lá.
 */

import { ok } from "@/lib/api/wrappers";
import { autorizarFinancas, respostaDeErroDoBanco } from "@/lib/financas/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const { error } = await supabase.rpc("fn_fin_reservas_sincronizar", { p_org: orgId });
  if (error) return respostaDeErroDoBanco(error, requestId, "reservas.sincronizar");
  return ok({ sincronizado: true }, { requestId });
}
