/**
 * POST /api/v1/financas/recorrentes/gerar — cria os lançamentos PREVISTOS dos recorrentes que faltam: do mês de
 * início até 12 meses à frente (e vai estendendo conforme os meses passam). As telas chamam ao abrir.
 * Pode rodar quantas vezes quiser: o banco recusa o mês repetido e cada recorrente guarda até onde já criou.
 */

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { mapearRecorrente } from "@/lib/financas/mapear";
import { dataDoRecorrente, mesesAGerar } from "@/lib/financas/recorrentes";
import {
  COLUNAS_DO_RECORRENTE,
  autorizarFinancas,
  mesDeHojeNoBrasil,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a.ctx;
  const lidos = await supabase
    .from("fin_recurring")
    .select(COLUNAS_DO_RECORRENTE)
    .eq("organization_id", orgId)
    .eq("ativo", true);
  if (lidos.error) return respostaDeErroDoBanco(lidos.error, requestId, "recorrentes.gerar");
  const mes = mesDeHojeNoBrasil();
  let criados = 0;
  for (const r of (lidos.data ?? []).map(mapearRecorrente)) {
    const meses = mesesAGerar(r, mes);
    if (meses.length === 0) continue;
    const feitos = await supabase
      .from("fin_transactions")
      .upsert(
        meses.map((m) => ({
          organization_id: orgId,
          created_by: userId,
          data: dataDoRecorrente(m, r.dia_do_mes),
          valor_cents: r.valor_cents,
          tipo: r.tipo,
          status: "pendente",
          nota: r.descricao,
          category_id: r.category_id,
          account_id: r.account_id,
          recurring_id: r.id,
          recurring_mes: `${m}-01`,
        })),
        { onConflict: "recurring_id,recurring_mes", ignoreDuplicates: true },
      )
      .select("id");
    if (feitos.error) return respostaDeErroDoBanco(feitos.error, requestId, "recorrentes.gerar");
    criados += (feitos.data ?? []).length;
    const marcado = await supabase
      .from("fin_recurring")
      .update({ gerado_ate: `${meses[meses.length - 1]}-01` })
      .eq("id", r.id)
      .eq("organization_id", orgId);
    if (marcado.error) return respostaDeErroDoBanco(marcado.error, requestId, "recorrentes.gerar");
  }
  if (criados > 0) {
    await audit({
      action: "financas.recorrentes_gerados",
      resourceType: "fin_recurring",
      resourceId: orgId,
      requestId,
      metadata: { criados },
    });
  }
  return ok({ criados }, { requestId });
}
