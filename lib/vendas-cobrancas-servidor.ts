import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { lerTodas } from "@/lib/financas/servidor";
import { logger } from "@/lib/logger";
import { STATUS_OPERANTE } from "@/lib/organizacao/operante";
import { createAdminClient } from "@/lib/supabase/admin";
import { cobrancasPorCliente, type ParcelaACobrar } from "@/lib/vendas-cobrancas";
import { somarDias } from "@/lib/vendas-recorrentes";

/** Marca estes avisos na Central: um aberto por cliente (`ref_id` = o contato). */
export const REF_DA_COBRANCA = "cobranca_do_cliente";

const chaveDe = (o: string, contato: string | null) => `${o}:${contato}`;

/**
 * Abre, atualiza e resolve os avisos de cobrança. Idempotente: UM aviso aberto por cliente com
 * parcela vencida ou que vence até amanhã, sempre com a lista de hoje; quando não sobra nenhuma, o
 * aviso é resolvido. Com `so`, cuida de um cliente só (depois de mexer nas parcelas dele). Vendas
 * perdidas e empresas que não operam não contam. Toda escrita filtra `organization_id`.
 */
export async function atualizarCobrancas(
  admin: SupabaseClient,
  so?: { organizationId: string; contactId: string },
): Promise<{ abertos: number; atualizados: number; resolvidos: number }> {
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10); // dia em São Paulo
  const { data: linhas, error } = await lerTodas<Record<string, unknown>>((de, ate) => {
    let q = admin
      .from("crm_sale_payments")
      .select(
        "id, organization_id, due_on, amount_cents, organizations!inner(status), venda:crm_leads!inner(contact_id, status, title, nome_da_venda)",
      )
      .eq("status", "prevista")
      .lte("due_on", somarDias(hoje, 1))
      .gt("amount_cents", 0)
      .neq("venda.status", "lost")
      .eq("organizations.status", STATUS_OPERANTE)
      .not("venda.contact_id", "is", null)
      .order("id")
      .range(de, ate);
    if (so) q = q.eq("organization_id", so.organizationId).eq("venda.contact_id", so.contactId);
    return q as unknown as PromiseLike<{ data: Record<string, unknown>[] | null; error: null }>;
  });
  // Leitura que falhou não pode parecer "ninguém deve nada": os avisos ficam como estão.
  if (error) throw new Error("cobrancas_indisponiveis");
  const cobrancas = cobrancasPorCliente(
    linhas.map((l): ParcelaACobrar => {
      const venda = l.venda as {
        contact_id: string;
        title: string | null;
        nome_da_venda: string | null;
      };
      return {
        organization_id: l.organization_id as string,
        contact_id: venda.contact_id,
        venda: venda.nome_da_venda?.trim() || venda.title?.trim() || "Venda",
        due_on: l.due_on as string,
        amount_cents: Number(l.amount_cents) || 0,
      };
    }),
    hoje,
  );

  interface Aberto {
    id: string;
    organization_id: string;
    ref_id: string | null;
    title: string;
    body: string | null;
  }
  const { data: abertos, error: erroDosAbertos } = await lerTodas<Aberto>((de, ate) => {
    let q = admin
      .from("agent_inbox_items")
      .select("id, organization_id, ref_id, title, body")
      .eq("ref_kind", REF_DA_COBRANCA)
      .eq("status", "open")
      .order("id")
      .range(de, ate);
    if (so) q = q.eq("organization_id", so.organizationId).eq("ref_id", so.contactId);
    return q;
  });
  if (erroDosAbertos) throw new Error("avisos_indisponiveis");
  const abertoDe = new Map(abertos.map((a) => [chaveDe(a.organization_id, a.ref_id), a]));

  let novos = 0;
  let atualizados = 0;
  for (const c of cobrancas) {
    const chave = chaveDe(c.organization_id, c.contact_id);
    const atual = abertoDe.get(chave);
    abertoDe.delete(chave);
    const texto = { title: c.titulo, body: c.corpo, severity: c.gravidade };
    if (!atual) {
      const { error: erro } = await admin.from("agent_inbox_items").insert({
        ...texto,
        organization_id: c.organization_id,
        kind: "other",
        ref_kind: REF_DA_COBRANCA,
        ref_id: c.contact_id,
        status: "open",
      });
      if (erro) logger.warn("[cobrancas] aviso não aberto", { code: erro.code });
      else novos += 1;
    } else if (atual.title !== c.titulo || atual.body !== c.corpo) {
      await admin
        .from("agent_inbox_items")
        .update(texto)
        .eq("id", atual.id)
        .eq("organization_id", c.organization_id);
      atualizados += 1;
    }
  }

  // O que sobrou no mapa não tem mais o que cobrar.
  const resolvido = { status: "resolved", resolved_at: new Date().toISOString() };
  for (const a of abertoDe.values()) {
    await admin
      .from("agent_inbox_items")
      .update(resolvido)
      .eq("id", a.id)
      .eq("organization_id", a.organization_id);
  }
  if (!so) await resolverAvisosAntigos(admin, resolvido);
  return { abertos: novos, atualizados, resolvidos: abertoDe.size };
}

/**
 * Os avisos do formato anterior (um por empresa, "Parcelas vencidas", e um por parcela, "Cobrança:
 * …") dizem o mesmo que os de agora: fecham na primeira rodada.
 */
async function resolverAvisosAntigos(admin: SupabaseClient, resolvido: Record<string, unknown>) {
  const antigos = () =>
    admin.from("agent_inbox_items").update(resolvido).eq("kind", "other").eq("status", "open");
  await antigos().eq("ref_kind", "parcelas_vencidas");
  await antigos().eq("ref_kind", "lead").like("title", "Cobrança: %");
}

/**
 * Depois de receber, adiar, mudar ou cancelar uma parcela, o aviso do cliente acompanha na hora.
 * Falhar aqui não desfaz o que a pessoa gravou: a rotina diária acerta.
 */
export async function atualizarCobrancaDoCliente(
  organizationId: string,
  contactId: string | null,
): Promise<void> {
  if (!contactId) return;
  try {
    await atualizarCobrancas(createAdminClient(), { organizationId, contactId });
  } catch {
    logger.warn("[cobrancas] aviso do cliente não atualizado", { organizationId });
  }
}
