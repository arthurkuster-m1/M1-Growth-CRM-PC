/**
 * PATCH  /api/v1/financas/recorrentes/[id]  muda o recorrente e os previstos que ele já criou (do mês atual em
 *        diante e ainda não pagos); os de antes do novo início somem
 * DELETE /api/v1/financas/recorrentes/[id]  remove, junto com os previstos futuros (o que já foi pago continua)
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { mapearRecorrente } from "@/lib/financas/mapear";
import { dataDoRecorrente } from "@/lib/financas/recorrentes";
import {
  COLUNAS_DO_RECORRENTE,
  autorizarFinancas,
  lerCorpo,
  mesDeHojeNoBrasil,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { recorrenteSchema } from "@/lib/financas/validacao";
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
    return fail("validation_failed", "Recorrente inválido.", 422, { requestId });
  const corpo = await lerCorpo(req, recorrenteSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const d = corpo.dados;
  const { data, error } = await supabase
    .from("fin_recurring")
    .update({ ...d, inicio_mes: `${d.inicio_mes}-01` })
    .eq("id", id)
    .eq("organization_id", orgId)
    .select(COLUNAS_DO_RECORRENTE)
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "recorrentes.mudar");
  if (!data) return fail("not_found", "Recorrente não encontrado.", 404, { requestId });

  const previstos = await supabase
    .from("fin_transactions")
    .select("id,recurring_mes")
    .eq("organization_id", orgId)
    .eq("recurring_id", id)
    .eq("status", "pendente")
    .gte("recurring_mes", `${mesDeHojeNoBrasil()}-01`);
  if (previstos.error)
    return respostaDeErroDoBanco(previstos.error, requestId, "recorrentes.previstos");
  const linhas = (previstos.data ?? []).map((t) => ({
    id: t.id as string,
    mes: String(t.recurring_mes).slice(0, 7),
  }));
  const antes = linhas.filter((t) => t.mes < d.inicio_mes).map((t) => t.id);
  if (antes.length > 0) {
    const r = await supabase
      .from("fin_transactions")
      .delete()
      .eq("organization_id", orgId)
      .in("id", antes);
    if (r.error) return respostaDeErroDoBanco(r.error, requestId, "recorrentes.previstos");
  }
  const mudancas = await Promise.all(
    linhas
      .filter((t) => t.mes >= d.inicio_mes)
      .map((t) =>
        supabase
          .from("fin_transactions")
          .update({
            data: dataDoRecorrente(t.mes, d.dia_do_mes),
            valor_cents: d.valor_cents,
            tipo: d.tipo,
            nota: d.descricao,
            category_id: d.category_id,
            account_id: d.account_id,
            // a fatura é refeita pelo banco a partir da data e do cartão novos
            fatura_mes: null,
          })
          .eq("organization_id", orgId)
          .eq("id", t.id),
      ),
  );
  const falhou = mudancas.find((r) => r.error)?.error;
  if (falhou) return respostaDeErroDoBanco(falhou, requestId, "recorrentes.previstos");
  await audit({
    action: "financas.recorrente_alterado",
    resourceType: "fin_recurring",
    resourceId: id,
    requestId,
    metadata: { previstos_alterados: linhas.length },
  });
  return ok(mapearRecorrente(data), { requestId });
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
    return fail("validation_failed", "Recorrente inválido.", 422, { requestId });
  const previstos = await supabase
    .from("fin_transactions")
    .delete()
    .eq("organization_id", orgId)
    .eq("recurring_id", id)
    .eq("status", "pendente")
    .gte("recurring_mes", `${mesDeHojeNoBrasil()}-01`);
  if (previstos.error)
    return respostaDeErroDoBanco(previstos.error, requestId, "recorrentes.previstos");
  const { data, error } = await supabase
    .from("fin_recurring")
    .delete()
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("id")
    .maybeSingle();
  if (error) return respostaDeErroDoBanco(error, requestId, "recorrentes.apagar");
  if (!data) return fail("not_found", "Recorrente não encontrado.", 404, { requestId });
  await audit({
    action: "financas.recorrente_removido",
    resourceType: "fin_recurring",
    resourceId: id,
    requestId,
  });
  return ok({ deleted: true }, { requestId });
}
