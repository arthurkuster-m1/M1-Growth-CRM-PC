/**
 * Ação `add_tag`: põe as tags na PESSOA e no NEGÓCIO, sem repetir as que já existem.
 *
 * Nos dois lugares porque cada tela lê de um: a ficha, a lista de clientes e os filtros leem `contacts.tags`; o
 * card do funil e as condições de lead leem `crm_leads.tags`. Gravar só no negócio fazia a ação dizer "feito" e a
 * tag não aparecer na ficha. Emite o próprio evento com `caused_by_rule`, que é o que impede o laço.
 */
import { originFromAutomationEvent } from "@/lib/atendimento/origem-automacao";
import { registerAction } from "@/lib/automation/actions";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";
import { normalizarTags } from "@/lib/contacts/tag-normalizada";

interface Alvo {
  table: "contacts" | "crm_leads";
  row: { id: string; tags?: string[] | null };
  event: string;
  kind: string;
}

async function execute(
  ctx: ActionCtx,
  config: Record<string, unknown>,
): Promise<ActionResultDetail> {
  const tags = normalizarTags(Array.isArray(config.tags) ? config.tags.map(String) : []);
  if (!tags.length) return { type: "add_tag", status: "skipped", detail: { reason: "no_tags" } };

  const lead = ctx.context.lead as (Alvo["row"] & { contact_id?: string }) | undefined;
  const contact = ctx.context.contact as Alvo["row"] | undefined;
  const alvos: Alvo[] = [
    ...(contact
      ? [{ table: "contacts", row: contact, event: "contact.tag_added", kind: "contact" } as const]
      : []),
    ...(lead
      ? [{ table: "crm_leads", row: lead, event: "lead.tag_added", kind: "crm_lead" } as const]
      : []),
  ];
  if (!alvos.length) return { type: "add_tag", status: "skipped", detail: { reason: "no_target" } };

  const contactId = lead?.contact_id ?? contact?.id;
  const serviceOrigin = contactId ? await originFromAutomationEvent(ctx, contactId) : null;
  const postas = new Set<string>();
  for (const alvo of alvos) {
    const antes = alvo.row.tags ?? [];
    const jaTem = new Set(antes.map((t) => t.toLowerCase()));
    const added = tags.filter((t) => !jaTem.has(t.toLowerCase()));
    if (!added.length) continue;
    const merged = [...antes, ...added];
    const { error } = await ctx.admin
      .from(alvo.table)
      .update({ tags: merged, updated_at: new Date().toISOString() })
      .eq("id", alvo.row.id)
      .eq("organization_id", ctx.organizationId);
    if (error) return { type: "add_tag", status: "failed", error: error.message };
    for (const t of added) postas.add(t);
    await ctx.admin.rpc("emit_event", {
      p_event_type: alvo.event,
      p_entity_kind: alvo.kind,
      p_entity_id: alvo.row.id,
      p_payload: { added_tags: added, tags: merged, service_origin: serviceOrigin },
      p_metadata: { caused_by_rule: ctx.ruleId },
      p_organization_id: ctx.organizationId,
    });
  }
  return { type: "add_tag", status: "success", detail: { added: [...postas] } };
}

registerAction({ type: "add_tag", execute });
