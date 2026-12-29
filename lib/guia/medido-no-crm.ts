/**
 * O QUE O CRM MEDIU nos últimos 30 dias (MQL, ticket e funil: 90; tempo de venda: 180), para o Caminho
 * (`caminho.ts`). Só contagens, nunca dado de lead. Quem chama passa o client de SESSÃO (a RLS vale) e a org já validada. Leitura que falha vira
 * `null`: o Caminho trata como "não medido", nunca como zero.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerHorario, minutosAteResponder } from "@/lib/dashboards/atendimento";
import { comColunasNovas } from "@/lib/financas/servidor";

import { ler } from "./coletar-sinais";
import type { MedidoNoCrm } from "./caminho";
import {
  PRAZOS_SEM_COMPRAR,
  type FunilDoCrm,
  type ParadosDoCrm,
  type PrazoSemComprar,
} from "./funil-e-parados";
import { diasDoMeio, doMeio, resumirVendas, type OportunidadeGanha } from "./vendas-do-crm";

const DIA = 86_400_000;
const FUSO_PADRAO = "America/Sao_Paulo";

export async function lerMedidoNoCrm(
  supabase: SupabaseClient,
  orgId: string,
  agora: Date = new Date(),
): Promise<MedidoNoCrm> {
  const desde = new Date(agora.getTime() - 30 * DIA).toISOString();
  const [contatos, vendas, anuncios, bons, tempo, funil, resposta, parados] = await Promise.all([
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
    ler(() => lerTempoDeVenda(supabase, orgId, agora)),
    ler(() => lerFunil(supabase, orgId, agora)),
    ler(() => lerTempoDeResposta(supabase, orgId, agora)),
    ler(() => lerParados(supabase, orgId, agora)),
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
    diasAteFechar: tempo.ok ? tempo.valor : null,
    funil: funil.ok
      ? { ...funil.valor, minutosAteResponder: resposta.ok ? resposta.valor : null }
      : null,
    parados: parados.ok ? parados.valor : null,
  };
}

/** Quantos dias entre o contato entrar no CRM e a venda fechar, nas vendas dos últimos 180 dias. */
async function lerTempoDeVenda(supabase: SupabaseClient, orgId: string, agora: Date) {
  const r = await supabase
    .from("crm_leads")
    .select("created_at, closed_at")
    .eq("organization_id", orgId)
    .eq("status", "won")
    .gte("closed_at", new Date(agora.getTime() - 180 * DIA).toISOString())
    .order("closed_at", { ascending: false })
    .limit(500);
  if (r.error) throw r.error;
  return diasDoMeio((r.data ?? []) as Array<{ created_at: string; closed_at: string | null }>);
}

/** Quantos contatos cabem num pedido por ids, e no funil inteiro (os mais novos primeiro). */
const POR_PEDIDO = 150;
const LIMITE_DO_FUNIL = 1_500;

/** Até onde foram as pessoas que chegaram nos últimos 90 dias: resposta, agenda, proposta e venda. */
async function lerFunil(supabase: SupabaseClient, orgId: string, agora: Date): Promise<FunilDoCrm> {
  const desde = new Date(agora.getTime() - 90 * DIA).toISOString();
  const leads: Array<{ contact_id: string | null; status: string }> = [];
  // O banco devolve no máximo 1.000 linhas por vez.
  for (let i = 0; i < LIMITE_DO_FUNIL; i += 500) {
    const r = await supabase
      .from("crm_leads")
      .select("contact_id, status")
      .eq("organization_id", orgId)
      .gte("created_at", desde)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(i, i + 499);
    if (r.error) throw r.error;
    leads.push(...((r.data ?? []) as typeof leads));
    if ((r.data ?? []).length < 500) break;
  }
  const pessoas = [...new Set(leads.flatMap((l) => l.contact_id ?? []))];
  const grupos: string[][] = [];
  for (let i = 0; i < pessoas.length; i += POR_PEDIDO)
    grupos.push(pessoas.slice(i, i + POR_PEDIDO));
  const lidos = await Promise.all(
    grupos.map(async (ids) => {
      const [conversas, agenda, propostas] = await Promise.all([
        supabase
          .from("conversations")
          .select("contact_id, last_outbound_at")
          .eq("organization_id", orgId)
          .in("contact_id", ids)
          .not("last_inbound_at", "is", null),
        supabase
          .from("calendar_appointments")
          .select("contact_id, status")
          .eq("organization_id", orgId)
          .in("contact_id", ids)
          .neq("status", "cancelled")
          .gte("created_at", desde),
        supabase
          .from("crm_proposals")
          .select("contact_id")
          .eq("organization_id", orgId)
          .in("contact_id", ids)
          .not("sent_at", "is", null)
          .gte("sent_at", desde),
      ]);
      for (const x of [conversas, agenda, propostas]) if (x.error) throw x.error;
      return { conversas, agenda, propostas };
    }),
  );
  const quais = (linhas: unknown[] | null, vale: (x: Record<string, unknown>) => boolean) =>
    ((linhas ?? []) as Array<Record<string, unknown>>).filter(vale).map((x) => x.contact_id);
  const contar = (de: (x: (typeof lidos)[number]) => unknown[]) =>
    new Set(lidos.flatMap(de).filter(Boolean)).size;
  const compraram = new Set(
    leads.filter((l) => l.status === "won").flatMap((l) => l.contact_id ?? []),
  );
  const veio = (status: string) => contar((x) => quais(x.agenda.data, (a) => a.status === status));
  return {
    contatos: pessoas.length,
    conversas: contar((x) => quais(x.conversas.data, () => true)),
    respondidos: contar((x) => quais(x.conversas.data, (c) => c.last_outbound_at !== null)),
    agendaram: contar((x) => quais(x.agenda.data, () => true)),
    compareceram: veio("completed"),
    faltaram: veio("no_show"),
    propostas: contar((x) => quais(x.propostas.data, () => true)),
    vendas: compraram.size,
    vendasComAgenda: contar((x) =>
      quais(x.agenda.data, (a) => compraram.has(String(a.contact_id))),
    ),
  };
}

/** Conversas da amostra e quantas cabem num pedido: as mensagens delas têm de caber nas 1.000 linhas. */
const AMOSTRA_DE_CONVERSAS = 120;
const CONVERSAS_POR_PEDIDO = 20;
/** Com menos conversas do que isto, o tempo de resposta ainda é sorte. */
const MINIMO_DE_CONVERSAS = 5;

/** Quanto se demora para responder pela primeira vez, nas conversas mais novas dos últimos 30 dias. */
async function lerTempoDeResposta(
  supabase: SupabaseClient,
  orgId: string,
  agora: Date,
): Promise<number | null> {
  const [org, conversas] = await Promise.all([
    supabase.from("organizations").select("timezone, settings").eq("id", orgId).maybeSingle(),
    supabase
      .from("conversations")
      .select("id, is_group")
      .eq("organization_id", orgId)
      .gte("created_at", new Date(agora.getTime() - 30 * DIA).toISOString())
      .not("last_inbound_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(AMOSTRA_DE_CONVERSAS),
  ]);
  if (org.error) throw org.error;
  if (conversas.error) throw conversas.error;
  const fuso = (org.data?.timezone as string | null) || FUSO_PADRAO;
  const horario = lerHorario(
    ((org.data?.settings ?? {}) as Record<string, unknown>).horario_de_atendimento,
  );
  const ids = ((conversas.data ?? []) as Array<{ id: string; is_group: boolean | null }>)
    .filter((c) => c.is_group !== true)
    .map((c) => c.id);
  const pedidos: string[][] = [];
  for (let i = 0; i < ids.length; i += CONVERSAS_POR_PEDIDO)
    pedidos.push(ids.slice(i, i + CONVERSAS_POR_PEDIDO));
  const lidas = await Promise.all(
    pedidos.map(async (grupo) => {
      const r = await supabase
        .from("messages")
        .select("conversation_id, direction, created_at")
        .eq("organization_id", orgId)
        .in("conversation_id", grupo)
        .order("created_at", { ascending: true })
        .limit(1_000);
      if (r.error) throw r.error;
      return (r.data ?? []) as Array<{
        conversation_id: string;
        direction: string;
        created_at: string;
      }>;
    }),
  );
  const chegou = new Map<string, Date>();
  const tempos = new Map<string, number>();
  for (const m of lidas.flat()) {
    const quando = new Date(m.created_at);
    const entrada = chegou.get(m.conversation_id);
    if (m.direction === "inbound" && !entrada) chegou.set(m.conversation_id, quando);
    if (m.direction === "outbound" && entrada && !tempos.has(m.conversation_id))
      tempos.set(m.conversation_id, minutosAteResponder(entrada, quando, horario, fuso));
  }
  return tempos.size < MINIMO_DE_CONVERSAS ? null : doMeio([...tempos.values()]);
}

/** Quem está cadastrado e parado: nunca comprou, ou comprou e sumiu. */
async function lerParados(
  supabase: SupabaseClient,
  orgId: string,
  agora: Date,
): Promise<ParadosDoCrm> {
  const pessoas = () =>
    supabase
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("kind", "person")
      .eq("is_personal", false)
      .eq("is_blocked", false)
      .eq("is_anonymized", false)
      .is("is_merged_into", null);
  const haMeses = (m: number) => {
    const d = new Date(agora);
    d.setUTCMonth(d.getUTCMonth() - m);
    return d.toISOString().slice(0, 10);
  };
  const [nunca, propostas, ...sumidos] = await Promise.all([
    pessoas()
      .is("first_purchase_on", null)
      .or("ciclo_de_vida.is.null,ciclo_de_vida.not.in.(ativo,desqualificado)"),
    supabase
      .from("crm_proposals")
      .select("total_cents")
      .eq("organization_id", orgId)
      .eq("status", "enviada")
      .limit(1_000),
    ...PRAZOS_SEM_COMPRAR.map((m) =>
      pessoas()
        .lte("last_purchase_on", haMeses(m))
        // Quem tem assinatura ativa continua pagando, mesmo que a última venda seja antiga.
        .or("ciclo_motivo.is.null,ciclo_motivo.neq.Assinatura ativa"),
    ),
  ]);
  for (const x of [nunca, propostas, ...sumidos]) if (x.error) throw x.error;
  const enviadas = (propostas.data ?? []) as Array<{ total_cents: number | string | null }>;
  return {
    nuncaCompraram: nunca.count ?? 0,
    semComprar: Object.fromEntries(
      PRAZOS_SEM_COMPRAR.map((m, i) => [m, sumidos[i]!.count ?? 0]),
    ) as Record<PrazoSemComprar, number>,
    propostas: enviadas.length,
    propostasCents: enviadas.reduce((a, p) => a + Number(p.total_cents ?? 0), 0),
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
