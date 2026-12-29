import type { SupabaseClient } from "@supabase/supabase-js";

import type { ServicoDoSite } from "./site";

/** Os serviços ligados na Agenda desta empresa, na ordem do nome. */
export async function servicosDoSite(db: SupabaseClient, orgId: string): Promise<ServicoDoSite[]> {
  const { data, error } = await db
    .from("calendar_event_types")
    .select("id, name, duration_minutes, default_price_cents")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .order("name", { ascending: true })
    .limit(100);
  if (error) throw new Error(`site da empresa: ${error.message}`);
  return (data ?? []).map((s) => ({
    id: s.id as string,
    nome: s.name as string,
    minutos: s.duration_minutes as number,
    preco_centavos: s.default_price_cents as number | null,
  }));
}
