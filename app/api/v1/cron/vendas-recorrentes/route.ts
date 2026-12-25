/**
 * GET /api/v1/cron/vendas-recorrentes
 *
 * Duas tarefas, uma vez por dia:
 *  1. GERA as parcelas dos próximos meses de toda recorrência ativa, mantendo `recurrence_ahead`
 *     (padrão 1) previstas à frente (nascem "prevista" — nunca pagas sozinhas). Contrato com prazo
 *     (`recurrence_months`) nunca passa do prazo e é encerrado quando termina;
 *  2. AVISA na Central, um aviso por cliente, das parcelas que vencem até amanhã ou já venceram:
 *     "pagou? houve negociação do valor?" (`atualizarCobrancas`).
 *
 * Auth: `Authorization: Bearer <INTERNAL_CRON_SECRET>` (fail-closed).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { autorizaCron } from "@/lib/auth/cron-auth";
import { logger } from "@/lib/logger";
import { ehOperante, statusDaOrgEmbutida } from "@/lib/organizacao/operante";
import { createAdminClient } from "@/lib/supabase/admin";
import { comColunasNovas } from "@/lib/financas/servidor";
import { rotinaDaRecorrencia } from "@/lib/vendas-contrato";
import { atualizarCobrancas } from "@/lib/vendas-cobrancas-servidor";
import { somarMesesNaData } from "@/lib/vendas-recorrentes";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const LIMITE = 500;

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  if (!autorizaCron(req)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }
  const admin = createAdminClient();
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10); // dia em São Paulo

  // ── 1. Gerar a parcela do próximo mês ────────────────────────────────────────────────────
  let geradas = 0;
  let encerradas = 0;
  const COLUNAS =
    "id, organization_id, value_cents, closed_at, recurrence_ahead, organizations!inner(status)";
  const { data: vendas } = await comColunasNovas(
    `recurrence_months, ${COLUNAS}`,
    COLUNAS,
    (colunas) =>
      admin
        .from("crm_leads")
        .select(colunas)
        .eq("recurrence_active", true)
        .in("status", ["open", "won"])
        .limit(LIMITE),
  );
  for (const v of (vendas ?? []) as unknown as Array<Record<string, unknown>>) {
    if (!ehOperante(statusDaOrgEmbutida(v.organizations as never))) continue;
    const { data: parcelas } = await admin
      .from("crm_sale_payments")
      .select("number, due_on, amount_cents, status")
      .eq("lead_id", v.id as string)
      .order("due_on", { ascending: false });
    const lista = (parcelas ?? []) as Array<{
      number: number;
      due_on: string;
      amount_cents: number;
      status: string;
    }>;
    // Completa só o que falta: as previstas à frente ou, no contrato, até o prazo dele.
    const { gerar: faltam, acabou } = rotinaDaRecorrencia(lista, {
      meses: Number(v.recurrence_months) || null,
      aFrente: Number(v.recurrence_ahead) || 1,
      hoje,
    });
    if (acabou) {
      await admin
        .from("crm_leads")
        .update({ recurrence_active: false })
        .eq("id", v.id as string)
        .eq("organization_id", v.organization_id as string);
      encerradas += 1;
      continue;
    }
    if (faltam <= 0) continue;
    // A lista vem da mais recente para a mais antiga, e há ao menos uma válida quando falta gerar.
    const ultima = lista.find((p) => p.status !== "cancelada")!;
    let numero = Math.max(...lista.map((p) => p.number));
    let base = ultima.due_on ?? hoje;
    const valor = Number(ultima.amount_cents) || Number(v.value_cents) || 0;
    for (let k = 0; k < faltam; k += 1) {
      numero += 1;
      base = somarMesesNaData(base, 1);
      const { error } = await admin.from("crm_sale_payments").insert({
        organization_id: v.organization_id,
        lead_id: v.id,
        number: numero,
        due_on: base,
        amount_cents: valor,
        status: "prevista",
      });
      if (error) {
        logger.warn("[vendas-recorrentes] parcela não gerada", {
          sale: v.id,
          error: error.message,
        });
        break;
      }
      geradas += 1;
    }
  }

  // ── 2. Avisar: pagou? houve negociação? (um aviso por cliente, na Central) ───────────────
  // Falhar aqui não pode parar o resto da rodada (ciclo de vida, lixeira): amanhã tenta de novo.
  const avisos = await atualizarCobrancas(admin).catch((e: unknown) => {
    logger.warn("[vendas-recorrentes] avisos de cobrança não atualizados", {
      error: e instanceof Error ? e.message : String(e),
    });
    return null;
  });

  // ── 3. Ciclo de vida: quem saiu da janela de "ativo" hoje vira ex-cliente ────────────────
  let ciclos = 0;
  const { data: recalculados } = await admin.rpc("fn_ciclo_recalcula_todos" as never, {} as never);
  if (typeof recalculados === "number") ciclos = recalculados;

  // ── 3b. Parcelas vencidas entram na linha do tempo do lead (uma vez cada) ─────────────────
  let atrasadas = 0;
  const { data: marcadas } = await admin.rpc("fn_registrar_parcelas_atrasadas" as never, {} as never);
  if (typeof marcadas === "number") atrasadas = marcadas;

  // ── 4. Lixeira: o que passou de 7 dias é apagado de vez ────────────────────────────────
  let lixeira = 0;
  const { data: esvaziados } = await admin.rpc("fn_lixeira_esvaziar" as never, {} as never);
  if (typeof esvaziados === "number") lixeira = esvaziados;

  return ok({ geradas, encerradas, avisos, ciclos, atrasadas, lixeira }, { requestId });
}
