/**
 * O QUE O CRM MEDIU nos últimos 30 dias (MQL e ticket: 90), para o Caminho (`caminho.ts`). Só contagens, nunca dado de
 * lead. Quem chama passa o client de SESSÃO (a RLS vale) e a org já validada. Leitura que falha vira
 * `null`: o Caminho trata como "não medido", nunca como zero.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { comColunasNovas } from "@/lib/financas/servidor";

import { ler } from "./coletar-sinais";
import type { MedidoNoCrm } from "./caminho";
import { resumirVendas, type OportunidadeGanha } from "./vendas-do-crm";

const DIA = 86_400_000;

export async function lerMedidoNoCrm(
  supabase: SupabaseClient,
  orgId: string,
  agora: Date = new Date(),
): Promise<MedidoNoCrm> {
  const desde = new Date(agora.getTime() - 30 * DIA).toISOString();
  const [contatos, vendas, anuncios, bons] = await Promise.all([
    ler(async () => {
      const r = await supabase
        .from("crm_leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .gte("created_at", desde);
      if (r.error) throw r.error;
      return r.count ?? 0;
    }),
    ler(() => lerVendas(supabase, orgId, agora)),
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
    ler(() => contarMqls(supabase, orgId, new Date(agora.getTime() - 90 * DIA).toISOString())),
  ]);
  return {
    contatos: contatos.ok ? contatos.valor : null,
    vendas: vendas.ok ? vendas.valor.vendas : null,
    ticketCents: vendas.ok ? vendas.valor.ticketCents : null,
    recebidoCents: vendas.ok ? vendas.valor.recebidoCents : null,
    mensalidadesCents: vendas.ok ? vendas.valor.mensalidadesCents : null,
    ficaMeses: vendas.ok ? vendas.valor.ficaMeses : null,
    contatosDeAnuncio: anuncios.ok ? anuncios.valor.leads : null,
    gastoCents: anuncios.ok ? anuncios.valor.gastoCents : null,
    avaliados: bons.ok ? bons.valor.avaliados : null,
    mqls: bons.ok ? bons.valor.mqls : null,
  };
}

/**
 * Dos contatos que chegaram (os da prospecção entram quando são abordados), quantos já foram
 * classificados e quantos são bons. Quem ainda não foi olhado fica fora: contá-lo como ruim derrubaria a
 * taxa de uma lista recém-importada.
 */
async function contarMqls(
  supabase: SupabaseClient,
  orgId: string,
  desde: string,
): Promise<{ avaliados: number; mqls: number }> {
  const base = () =>
    supabase
      .from("crm_leads")
      .select(
        "id, contato:contacts!inner(is_mql), etapa:crm_stages!crm_leads_stage_id_fkey!inner(tipo)",
        {
          count: "exact",
          head: true,
        },
      )
      .eq("organization_id", orgId)
      .gte("created_at", desde);
  const [marcados, comprou, perdidos, desqualificados] = await Promise.all([
    base().eq("contato.is_mql", true),
    // Comprou sem ninguém ter marcado: era bom.
    base().eq("contato.is_mql", false).eq("status", "won"),
    base().eq("contato.is_mql", false).eq("status", "lost"),
    base().eq("contato.is_mql", false).eq("status", "open").eq("etapa.tipo", "desqualificado"),
  ]);
  for (const x of [marcados, comprou, perdidos, desqualificados]) if (x.error) throw x.error;
  // Se ninguém marca MQL nesta empresa, não há taxa a medir.
  const mqls = marcados.count ? marcados.count + (comprou.count ?? 0) : 0;
  return {
    mqls,
    avaliados: mqls === 0 ? 0 : mqls + (perdidos.count ?? 0) + (desqualificados.count ?? 0),
  };
}

/** As vendas são as oportunidades ganhas; o dinheiro mora nas parcelas. */
async function lerVendas(supabase: SupabaseClient, orgId: string, agora: Date) {
  const desde90 = new Date(agora.getTime() - 90 * DIA).toISOString();
  const COLUNAS =
    "value_cents, closed_at, is_recurring, recurrence_active, parcelas:crm_sale_payments(amount_cents, status, due_on, paid_on)";
  const [ganhas, recebidas] = await Promise.all([
    comColunasNovas(`recurrence_months, ${COLUNAS}`, COLUNAS, (colunas) =>
      supabase
        .from("crm_leads")
        .select(colunas)
        .eq("organization_id", orgId)
        // As recentes dizem o ticket; as recorrentes, de qualquer data, a mensalidade e quanto tempo ficam.
        .or(`and(status.eq.won,closed_at.gte.${desde90}),is_recurring.eq.true`)
        .order("created_at", { ascending: false })
        .limit(2_000),
    ),
    supabase
      .from("crm_sale_payments")
      .select("amount_cents")
      .eq("organization_id", orgId)
      .eq("status", "recebida")
      .gte("paid_on", new Date(agora.getTime() - 30 * DIA).toISOString().slice(0, 10))
      .limit(10_000),
  ]);
  if (ganhas.error) throw ganhas.error;
  if (recebidas.error) throw recebidas.error;
  return {
    ...resumirVendas((ganhas.data ?? []) as unknown as OportunidadeGanha[], agora),
    recebidoCents: (recebidas.data ?? []).reduce((a, p) => a + Number(p.amount_cents ?? 0), 0),
  };
}
