/**
 * O que as condições do gatilho leem. É o contexto do motor de regras, mais duas coisas que a tela promete: o
 * negócio da pessoa quando o evento só trouxe o contato, e «as tags» sendo as mesmas da ficha (a da pessoa e a do
 * negócio juntas), onde quer que tenham sido gravadas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { buildContext } from "@/lib/automation/engine";
import { unirTags } from "@/lib/automation/foto-do-lead";
import type { EventRow } from "@/lib/event-log/dispatcher";

type Linha = Record<string, unknown>;

export function comTagsUnidas(contexto: Record<string, unknown>): Record<string, unknown> {
  const contact = contexto.contact as Linha | undefined;
  const lead = contexto.lead as Linha | undefined;
  if (!contact || !lead) return contexto;
  const tags = unirTags(contact.tags, lead.tags);
  return { ...contexto, contact: { ...contact, tags }, lead: { ...lead, tags } };
}

export async function contextoDasCondicoes(
  admin: SupabaseClient,
  row: EventRow,
): Promise<Record<string, unknown>> {
  const contexto = await buildContext(admin, row);
  const contatoId = (contexto.contact as { id?: string } | undefined)?.id;
  if (contexto.lead || !contatoId) return comTagsUnidas(contexto);
  const { data, error } = await admin
    .from("crm_leads")
    .select("*")
    .eq("organization_id", row.organization_id)
    .eq("contact_id", contatoId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return comTagsUnidas(data ? { ...contexto, lead: data } : contexto);
}
