/**
 * Avisa o sistema que o contato ganhou tag (`contact.tag_added`): é o evento que as automações escutam. Quem grava
 * `contacts.tags` por fora do cadastro (em lote, pela agenda, pela cadência) precisa chamar isto, senão a tag
 * aparece na ficha e nenhuma automação começa. Nunca lança: a tag já está gravada.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

export async function avisarTagNova(
  admin: SupabaseClient,
  entrada: {
    organizationId: string;
    contactId: string;
    antes: readonly string[];
    depois: readonly string[];
    requestId?: string;
  },
): Promise<void> {
  const tinha = new Set(entrada.antes);
  const added = entrada.depois.filter((t) => !tinha.has(t));
  if (added.length === 0) return;
  try {
    const { error } = await admin.rpc("emit_event", {
      p_event_type: "contact.tag_added",
      p_entity_kind: "contact",
      p_entity_id: entrada.contactId,
      p_payload: { added_tags: added, tags: entrada.depois },
      p_metadata: entrada.requestId ? { request_id: entrada.requestId } : {},
      p_organization_id: entrada.organizationId,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    logger.warn("[tags] evento de tag nova não saiu", {
      organization_id: entrada.organizationId,
      contact_id: entrada.contactId,
      error: e instanceof Error ? e.message : String(e),
    });
  }
}
