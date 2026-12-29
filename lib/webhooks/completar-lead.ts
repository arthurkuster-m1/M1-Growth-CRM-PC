import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { primeiraEtapaDoFunil } from "@/lib/marketing/origem-da-campanha-servidor";
import { etapaDeMql } from "@/lib/webhooks/qualificacao-da-captacao";
import type { MappedLead } from "@/lib/webhooks/inbound";

/**
 * O FORMULÁRIO QUE CHEGA EM PARTES. A página manda o que a pessoa já respondeu quando ela sai no meio
 * e, se ela volta e termina, manda o resto com o MESMO `external_id` e `"atualizar": true`. Sem o
 * `atualizar`, o reenvio continua ignorado, como sempre foi (é o retry das ferramentas).
 *
 * Só completa lead que nasceu desta mesma fonte. Quem terminou qualificado vai para a etapa de MQL,
 * se ninguém tiver tirado o lead da primeira etapa.
 *
 * Devolve `false` se o banco recusou: quem enviou precisa tentar de novo.
 */
export async function completarLeadDaCaptacao(
  db: SupabaseClient,
  p: {
    organizationId: string;
    webhookSourceId: string;
    leadId: string;
    mapeado: Pick<MappedLead, "name" | "phone" | "email" | "custom_fields" | "source_metadata">;
    qualificado: boolean;
  },
): Promise<boolean> {
  const { data: lead, error: erroDaLeitura } = await db
    .from("crm_leads")
    .select("id, title, status, contact_id, pipeline_id, stage_id, custom_fields, source_metadata")
    .eq("organization_id", p.organizationId)
    .eq("id", p.leadId)
    .maybeSingle();
  if (erroDaLeitura) return false;
  const metadados = (lead?.source_metadata as Record<string, unknown> | null) ?? {};
  if (!lead || metadados.webhook_source_id !== p.webhookSourceId) return true;

  const patch: Record<string, unknown> = {
    custom_fields: { ...((lead.custom_fields as object | null) ?? {}), ...p.mapeado.custom_fields },
    source_metadata: { ...metadados, ...p.mapeado.source_metadata },
    last_activity_at: new Date().toISOString(),
  };
  const semNome = [p.mapeado.phone, p.mapeado.email, "Lead sem nome"].includes(String(lead.title));
  if (p.mapeado.name && semNome) patch.title = p.mapeado.name;
  if (p.qualificado && lead.status === "open") {
    const funil = lead.pipeline_id as string;
    const [primeira, mql] = await Promise.all([
      primeiraEtapaDoFunil(db, p.organizationId, funil),
      etapaDeMql(db, p.organizationId, funil),
    ]);
    if (mql && lead.stage_id === primeira) {
      patch.stage_id = mql;
      patch.source_metadata = {
        ...(patch.source_metadata as object),
        qualificado_na_captacao: true,
      };
    }
  }
  const { error } = await db
    .from("crm_leads")
    .update(patch)
    .eq("organization_id", p.organizationId)
    .eq("id", p.leadId);
  if (error) {
    logger.warn("[webhooks.in] não completou o lead", {
      organization_id: p.organizationId,
      lead_id: p.leadId,
      error: error.message.slice(0, 120),
    });
    return false;
  }
  if (lead.contact_id) {
    await completarContato(db, p.organizationId, lead.contact_id as string, p.mapeado);
  }
  return true;
}

/**
 * O que a pessoa só disse no fim. Nunca troca nome ou e-mail que o contato já tem (quem chegou só com
 * o telefone tem o próprio telefone como nome). E-mail que já é de outro contato é recusado pelo
 * banco, e o valor continua nas respostas do lead.
 */
async function completarContato(
  db: SupabaseClient,
  organizationId: string,
  contactId: string,
  mapeado: Pick<MappedLead, "name" | "phone" | "email">,
): Promise<void> {
  const { data: contato } = await db
    .from("contacts")
    .select("name, email")
    .eq("organization_id", organizationId)
    .eq("id", contactId)
    .maybeSingle();
  if (!contato) return;
  const gravar = (patch: Record<string, string>) =>
    db.from("contacts").update(patch).eq("organization_id", organizationId).eq("id", contactId);
  const semNome = !contato.name || contato.name === mapeado.phone;
  if (mapeado.name && semNome) await gravar({ name: mapeado.name });
  if (mapeado.email && !contato.email) await gravar({ email: mapeado.email });
}
