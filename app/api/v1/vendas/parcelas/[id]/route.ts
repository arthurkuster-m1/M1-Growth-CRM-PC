/**
 * PATCH /api/v1/vendas/parcelas/[id] — a confirmação da cobrança (agent+).
 *   { acao: "receber", amount_cents?, paid_on? }  — o lead pagou (pode confirmar o valor real);
 *   { acao: "negociar", amount_cents }            — o valor mudou; segue prevista;
 *   { acao: "adiar", due_on }                     — novo vencimento (o lembrete volta a valer);
 *   { acao: "editar", amount_cents?, due_on? }    — valor e vencimento de uma vez;
 *   { acao: "reabrir" }                           — desfaz o recebimento ou o cancelamento;
 *   { acao: "cancelar" }                          — esta parcela não vai acontecer.
 * O aviso de cobrança do cliente na Central acompanha na hora.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { concluirCompromissosDaVenda } from "@/lib/agenda/concluir-compromissos-da-venda";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { atualizarCobrancaDoCliente } from "@/lib/vendas-cobrancas-servidor";
import { faltaParaPagar, mensagemDaFalta } from "@/lib/vendas-pagamento";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const corpoSchema = z.discriminatedUnion("acao", [
  z.object({
    acao: z.literal("receber"),
    amount_cents: z.number().int().min(0).max(100_000_000_000).optional(),
    paid_on: dia.optional(),
    forma: z.string().trim().max(60).optional(),
  }),
  z.object({
    acao: z.literal("negociar"),
    amount_cents: z.number().int().min(0).max(100_000_000_000),
  }),
  z.object({ acao: z.literal("adiar"), due_on: dia }),
  z.object({
    acao: z.literal("editar"),
    amount_cents: z.number().int().min(1).max(100_000_000_000).optional(),
    due_on: dia.optional(),
  }),
  z.object({ acao: z.literal("reabrir") }),
  z.object({ acao: z.literal("cancelar") }),
  z.object({ acao: z.literal("forma"), forma: z.string().trim().max(60) }),
]);

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "crm_sales" });
  if (!authz.ok) return authz.response;
  const { id } = await ctx.params;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!z.string().uuid().safeParse(id).success || !corpo.success) {
    return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  }
  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const c = corpo.data;

  // Receber exige que a venda tenha produto, responsável e forma de pagamento.
  if (c.acao === "receber") {
    const { data: parcela } = await supabase
      .from("crm_sale_payments")
      .select("lead_id, forma")
      .eq("id", id)
      .eq("organization_id", orgId)
      .maybeSingle();
    const leadDaParcela = (parcela as { lead_id: string | null } | null)?.lead_id;
    if (leadDaParcela) {
      const [{ data: lead }, { count: itens }] = await Promise.all([
        supabase
          .from("crm_leads")
          .select("owner_user_id, payment_method")
          .eq("id", leadDaParcela)
          .eq("organization_id", orgId)
          .maybeSingle(),
        supabase
          .from("crm_sale_items")
          .select("id", { count: "exact", head: true })
          .eq("lead_id", leadDaParcela)
          .eq("organization_id", orgId),
      ]);
      const l = lead as { owner_user_id: string | null; payment_method: string | null } | null;
      const falta = faltaParaPagar({
        itens: itens ?? 0,
        responsavelId: l?.owner_user_id,
        forma: c.forma || (parcela as { forma: string | null }).forma || l?.payment_method,
      });
      if (falta.length > 0) {
        return fail("venda_incompleta", mensagemDaFalta(falta), 422, {
          requestId,
          details: { faltam: falta },
        });
      }
    }
  }

  const patch: Record<string, unknown> =
    c.acao === "receber"
      ? {
          status: "recebida",
          paid_on: c.paid_on ?? new Date().toISOString().slice(0, 10),
          confirmed_at: new Date().toISOString(),
          confirmed_by: authz.user.id,
          ...(c.amount_cents !== undefined ? { amount_cents: c.amount_cents } : {}),
          ...(c.forma ? { forma: c.forma } : {}),
        }
      : c.acao === "negociar"
        ? { amount_cents: c.amount_cents }
        : c.acao === "adiar"
          ? { due_on: c.due_on }
          : c.acao === "editar"
            ? {
                ...(c.amount_cents !== undefined ? { amount_cents: c.amount_cents } : {}),
                ...(c.due_on ? { due_on: c.due_on } : {}),
              }
            : c.acao === "reabrir"
              ? { status: "prevista", paid_on: null, confirmed_at: null, confirmed_by: null }
              : c.acao === "forma"
                ? { forma: c.forma || null }
                : { status: "cancelada" };
  if (Object.keys(patch).length === 0) {
    return fail("validation_failed", "Nada para alterar.", 422, { requestId });
  }

  const { data, error } = await supabase
    .from("crm_sale_payments")
    .update(patch)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("id, lead_id, venda:crm_leads(contact_id)")
    .maybeSingle();
  if (error) return fail("internal_error", "Erro ao atualizar a parcela.", 500, { requestId });
  if (!data) return fail("not_found", "Parcela não encontrada.", 404, { requestId });

  const { lead_id: leadId, venda } = data as unknown as {
    lead_id: string | null;
    venda: { contact_id: string | null } | null;
  };
  await audit({
    action: "vendas.parcela_alterada",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "crm_sale_payments",
    resourceId: id,
    metadata: c,
  });
  // O pagamento entrou: quem pagou compareceu (a venda puxa o compromisso).
  if (c.acao === "receber" && leadId) await concluirCompromissosDaVenda(supabase, orgId, leadId);
  if (c.acao !== "forma") await atualizarCobrancaDoCliente(orgId, venda?.contact_id ?? null);
  return ok({ id }, { requestId });
}

/**
 * DELETE /api/v1/vendas/parcelas/[id] — exclui uma parcela CANCELADA (o valor dela já voltou a
 * ser interesse; excluir tira de vez). Parcela prevista ou recebida não se exclui: cancele antes.
 */
export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "crm_sales" });
  if (!authz.ok) return authz.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return fail("not_found", "Parcela não encontrada.", 404, { requestId });
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_sale_payments")
    .delete()
    .eq("id", id)
    .eq("organization_id", authz.org.orgId)
    .eq("status", "cancelada")
    .select("id")
    .maybeSingle();
  if (error) return fail("internal_error", "Erro ao excluir a parcela.", 500, { requestId });
  if (!data) {
    return fail("not_found", "Só uma parcela cancelada pode ser excluída.", 404, { requestId });
  }
  return ok({ id }, { requestId });
}
