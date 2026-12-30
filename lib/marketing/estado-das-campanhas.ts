import type { SupabaseClient } from "@supabase/supabase-js";

import { origemDosLeads } from "@/lib/agencia/campanhas";
import type { EstadoDaCampanha } from "@/lib/marketing/campanhas";

/**
 * O "estado atual" das campanhas de UMA empresa: investido e leads no período de cada uma. A tela de Campanhas e o
 * Modo agência leem daqui, para os números baterem. Cliente sem Inbox/CRM: os leads são as conversas iniciadas que o
 * Meta informa, dia a dia.
 */
export async function estadoDasCampanhas(
  db: SupabaseClient,
  org: { id: string; timezone: string | null; settings: unknown },
  campanhaIds: readonly string[],
): Promise<Map<string, EstadoDaCampanha>> {
  if (campanhaIds.length === 0) return new Map();
  const { data } = await db.rpc("fn_demand_campaigns_estado", {
    p_org: org.id,
    p_tz: org.timezone || "America/Sao_Paulo",
  });
  const saida = new Map<string, EstadoDaCampanha>();
  for (const e of (data ?? []) as Array<{
    campaign_id: string;
    de: string;
    ate: string;
    spend: number | string;
    leads: number;
  }>) {
    saida.set(e.campaign_id, {
      de: e.de,
      ate: e.ate,
      investido: Number(e.spend) || 0,
      leads: Number(e.leads) || 0,
    });
  }
  // O dia de hoje ainda está correndo: quem calcula o ritmo precisa separar o gasto dele.
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: org.timezone || "America/Sao_Paulo",
  }).format(new Date());
  const { data: deHoje } = await db
    .from("demand_campaign_days")
    .select("campaign_id, spend")
    .eq("organization_id", org.id)
    .in("campaign_id", [...campanhaIds])
    .eq("day", hoje);
  for (const e of saida.values()) if (e.ate === hoje) e.investidoHoje = 0;
  for (const d of (deHoje ?? []) as Array<{ campaign_id: string; spend: number | string }>) {
    const e = saida.get(d.campaign_id);
    if (e?.investidoHoje !== undefined) e.investidoHoje += Number(d.spend) || 0;
  }
  if (origemDosLeads(org.settings) !== "meta") return saida;

  const { data: dias } = await db
    .from("demand_campaign_days")
    .select("campaign_id, day, leads")
    .eq("organization_id", org.id)
    .in("campaign_id", [...campanhaIds])
    .limit(50000);
  for (const e of saida.values()) e.leads = 0;
  for (const d of (dias ?? []) as Array<{ campaign_id: string; day: string; leads: number }>) {
    const e = saida.get(d.campaign_id);
    if (e && d.day >= e.de && d.day <= e.ate) e.leads += Number(d.leads) || 0;
  }
  return saida;
}
