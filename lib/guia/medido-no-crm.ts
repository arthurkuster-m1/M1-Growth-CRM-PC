/**
 * O QUE O CRM MEDIU nos últimos 30 dias, para o Caminho (`caminho.ts`). Só contagens, nunca dado de
 * lead. Quem chama passa o client de SESSÃO (a RLS vale) e a org já validada. Leitura que falha vira
 * `null`: o Caminho trata como "não medido", nunca como zero.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { ler } from "./coletar-sinais";
import type { MedidoNoCrm } from "./caminho";

const DIA = 86_400_000;

export async function lerMedidoNoCrm(
  supabase: SupabaseClient,
  orgId: string,
  agora: Date = new Date(),
): Promise<MedidoNoCrm> {
  const desde = new Date(agora.getTime() - 30 * DIA).toISOString();
  const [contatos, vendas, anuncios] = await Promise.all([
    ler(async () => {
      const r = await supabase
        .from("crm_leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .gte("created_at", desde);
      if (r.error) throw r.error;
      return r.count ?? 0;
    }),
    ler(async () => {
      const r = await supabase
        .from("crm_sales")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .in("status", ["comprometida", "concluida"])
        .gte("created_at", desde);
      if (r.error) throw r.error;
      return r.count ?? 0;
    }),
    ler(async () => {
      const r = await supabase
        .from("demand_campaign_days")
        .select("leads,spend")
        .eq("organization_id", orgId)
        .gte("day", desde.slice(0, 10))
        .limit(10_000);
      if (r.error) throw r.error;
      const dias = (r.data ?? []) as Array<{ leads: number; spend: number | string }>;
      return {
        leads: dias.reduce((a, d) => a + Number(d.leads ?? 0), 0),
        gastoCents: Math.round(100 * dias.reduce((a, d) => a + Number(d.spend ?? 0), 0)),
      };
    }),
  ]);
  return {
    contatos: contatos.ok ? contatos.valor : null,
    vendas: vendas.ok ? vendas.valor : null,
    contatosDeAnuncio: anuncios.ok ? anuncios.valor.leads : null,
    gastoCents: anuncios.ok ? anuncios.valor.gastoCents : null,
  };
}
