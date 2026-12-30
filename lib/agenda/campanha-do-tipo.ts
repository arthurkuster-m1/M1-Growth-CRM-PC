import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A CAMPANHA DE CADA TIPO DE AGENDAMENTO (migration 0753): "Reunião de prospecção" é da campanha de
 * prospecção. Lida à parte, nunca no `select` principal da agenda: enquanto a migration não estiver no
 * banco a coluna não existe, e a agenda tem de seguir funcionando como se nada estivesse ligado.
 */
export const colunaNaoExiste = (codigo: string | undefined): boolean =>
  codigo === "42703" || codigo === "PGRST204";

/** Tipo → campanha. Só os ligados aparecem. */
export async function campanhaDeCadaTipo(
  db: SupabaseClient,
  orgId: string,
): Promise<Map<string, string>> {
  const { data, error } = await db
    .from("calendar_event_types")
    .select("id, demand_campaign_id")
    .eq("organization_id", orgId)
    .not("demand_campaign_id", "is", null);
  if (error) return new Map();
  return new Map(
    ((data ?? []) as Array<{ id: string; demand_campaign_id: string | null }>).flatMap((t) =>
      t.demand_campaign_id ? [[t.id, t.demand_campaign_id] as const] : [],
    ),
  );
}

/**
 * O tipo que a marcação já deixa escolhido para o lead desta campanha: o ligado a ela (o primeiro da
 * lista, quando há mais de um). `null` = nenhum ligado.
 */
export function tipoDaCampanha<T extends { id: string }>(
  tipos: readonly T[],
  campanhaPorTipo: ReadonlyMap<string, string>,
  campanhaId: string | null,
): T | null {
  if (!campanhaId) return null;
  return tipos.find((t) => campanhaPorTipo.get(t.id) === campanhaId) ?? null;
}
