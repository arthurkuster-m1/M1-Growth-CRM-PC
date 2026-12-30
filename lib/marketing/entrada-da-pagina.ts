import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { funilDeClientesComEtapa } from "@/lib/webhooks/destino-do-lead";
import { paginaDoFormulario } from "@/lib/marketing/origem-da-campanha";
import { primeiraEtapaDoFunil } from "@/lib/marketing/origem-da-campanha-servidor";
import {
  criarEntradaAutomatica,
  definirEntradaAtiva,
  mudarDestinoDaEntrada,
  type DepsDaOperacao,
} from "@/lib/operacao/entradas-automaticas";
import type { EntradaDaPagina } from "@/lib/marketing/landing-pages-central";

/**
 * O WEBHOOK DE CADA PÁGINA: a porta por onde os leads dela entram no CRM. É o mesmo objeto de
 * Conexões › Webhooks (`webhook_sources`); a página só guarda qual é o dela em `tecnico.webhook_id`.
 * Esse campo é do SERVIDOR: o que o navegador manda em `tecnico` nunca o troca (ver o PATCH).
 */
type Db = SupabaseClient;

export const webhookDaPagina = (tecnico: unknown): string | null => {
  const id = (tecnico as { webhook_id?: unknown } | null)?.webhook_id;
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
};

const nomeDe = (v: unknown) =>
  ((Array.isArray(v) ? v[0] : v) as { name?: string } | null)?.name ?? null;

/** Como está o webhook da página. `null` = ela não tem um, ou ele foi apagado em Conexões. */
export async function lerEntradaDaPagina(
  db: Db,
  organizationId: string,
  tecnico: unknown,
  base: string,
): Promise<EntradaDaPagina | null> {
  const id = webhookDaPagina(tecnico);
  if (!id) return null;
  const [{ data: fonte }, { count }] = await Promise.all([
    db
      .from("webhook_sources")
      .select(
        "id, path_token, is_active, last_received_at, default_pipeline_id, default_stage_id, demand_campaign_id, funil:crm_pipelines!default_pipeline_id(name), etapa:crm_stages!default_stage_id(name)",
      )
      .eq("organization_id", organizationId)
      .eq("id", id)
      .maybeSingle(),
    db
      .from("webhook_lead_captures")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("webhook_source_id", id)
      .eq("outcome", "criado"),
  ]);
  if (!fonte) return null;
  return {
    url: `${base}/api/v1/webhooks/in/${fonte.path_token as string}`,
    ativa: fonte.is_active === true,
    campanha_id: (fonte.demand_campaign_id as string | null) ?? null,
    funil_id: fonte.default_pipeline_id as string,
    etapa_id: fonte.default_stage_id as string,
    funil: nomeDe(fonte.funil),
    etapa: nomeDe(fonte.etapa),
    recebidos: count ?? 0,
    ultimo: (fonte.last_received_at as string | null) ?? null,
  };
}

/** Onde os leads nascem sem campanha: o funil de clientes; sem ele, o padrão da empresa. */
async function destinoDaPagina(db: Db, organizationId: string) {
  const clientes = await funilDeClientesComEtapa(db, organizationId);
  if (clientes) return clientes;
  const { data } = await db
    .from("crm_pipelines")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("is_archived", false)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();
  const pipelineId = data?.id as string | undefined;
  const stageId = pipelineId ? await primeiraEtapaDoFunil(db, organizationId, pipelineId) : null;
  return pipelineId && stageId ? { pipelineId, stageId } : null;
}

/** O que a pessoa escolhe no cartão da página. O que não vem, fica como está. */
export const escolhaDaEntradaSchema = z.object({
  /** `null` = sem campanha fixa: o lead é reconhecido pelo anúncio e pelo link. */
  campanha_id: z.string().uuid().nullable().optional(),
  funil_id: z.string().uuid().optional(),
  /** Vazio = a primeira etapa do funil. */
  etapa_id: z.string().uuid().optional(),
  ativa: z.boolean().optional(),
});
export type EscolhaDaEntrada = z.infer<typeof escolhaDaEntradaSchema>;

export type ResultadoDaLigacao =
  "ligada" | "sem_pagina" | "sem_funil" | "sem_campanha" | "sem_webhook" | "falhou";
interface Pedido {
  organizationId: string;
  userId: string;
  requestId: string;
  paginaId: string;
}

const lerPagina = async (db: Db, p: Pedido) =>
  (
    await db
      .from("landing_pages")
      .select("name, code, tecnico")
      .eq("organization_id", p.organizationId)
      .eq("id", p.paginaId)
      .maybeSingle()
  ).data as { name: string; code: string | null; tecnico: object | null } | null;

const deps = (db: Db, p: Pedido): DepsDaOperacao => ({
  supabase: db,
  organizationId: p.organizationId,
  actor: { type: "user", id: p.userId, role: "manager" },
  requestId: p.requestId,
});

/** Cria o webhook da página, se ela ainda não tem um que exista, e aplica o que foi escolhido. */
export async function ligarPaginaAoCrm(
  db: Db,
  p: Pedido,
  escolha: EscolhaDaEntrada = {},
): Promise<ResultadoDaLigacao> {
  const pagina = await lerPagina(db, p);
  if (!pagina) return "sem_pagina";
  if (!(await lerEntradaDaPagina(db, p.organizationId, pagina.tecnico, ""))) {
    const destino = await destinoDaPagina(db, p.organizationId);
    if (!destino) return "sem_funil";
    const codigo = String(pagina.code ?? "").trim();
    const fonte = await criarEntradaAutomatica(deps(db, p), {
      name: `Site: ${codigo ? `${codigo} ` : ""}${pagina.name}`.slice(0, 120),
      default_pipeline_id: destino.pipelineId,
      default_stage_id: destino.stageId,
    });
    // Lido de novo: a ficha pode ter salvado sozinha enquanto o webhook nascia.
    const agora = await lerPagina(db, p);
    const { error } = await db
      .from("landing_pages")
      .update({ tecnico: { ...(agora?.tecnico ?? {}), webhook_id: fonte.id } })
      .eq("organization_id", p.organizationId)
      .eq("id", p.paginaId);
    if (error) return "falhou";
  }
  return Object.values(escolha).some((v) => v !== undefined)
    ? configurarEntrada(db, p, escolha)
    : "ligada";
}

/** Muda a campanha, o funil e a etapa dos leads da página, ou liga e desliga o webhook dela. */
export async function configurarEntrada(
  db: Db,
  p: Pedido,
  escolha: EscolhaDaEntrada,
): Promise<ResultadoDaLigacao> {
  const pagina = await lerPagina(db, p);
  if (!pagina) return "sem_pagina";
  const id = webhookDaPagina(pagina.tecnico);
  const atual = await lerEntradaDaPagina(db, p.organizationId, pagina.tecnico, "");
  if (!id || !atual) return "sem_webhook";

  const campanhaId = escolha.campanha_id === undefined ? atual.campanha_id : escolha.campanha_id;
  let funil = escolha.funil_id ?? atual.funil_id;
  let etapa = escolha.etapa_id ?? (escolha.funil_id ? null : atual.etapa_id);
  if (escolha.campanha_id) {
    const { data: campanha } = await db
      .from("demand_campaigns")
      .select("id, pipeline_id")
      .eq("organization_id", p.organizationId)
      .eq("id", escolha.campanha_id)
      .maybeSingle();
    if (!campanha) return "sem_campanha";
    if (campanha.pipeline_id && campanha.pipeline_id !== funil) {
      funil = campanha.pipeline_id as string;
      etapa = null;
    }
    if (!(await porNaCampanha(db, p, escolha.campanha_id, pagina.name))) return "falhou";
  }
  if (escolha.campanha_id === null && atual.campanha_id && !escolha.funil_id) {
    // Saiu da campanha: os leads voltam ao funil de clientes.
    const destino = await destinoDaPagina(db, p.organizationId);
    if (destino) [funil, etapa] = [destino.pipelineId, destino.stageId];
  }
  if (escolha.campanha_id !== undefined || escolha.funil_id || escolha.etapa_id) {
    etapa ??= await primeiraEtapaDoFunil(db, p.organizationId, funil);
    if (!etapa) return "sem_funil";
    await mudarDestinoDaEntrada(deps(db, p), {
      id,
      pipelineId: funil,
      stageId: etapa,
      campanhaId,
    });
  }
  if (escolha.ativa !== undefined) {
    await definirEntradaAtiva(deps(db, p), { id, ativa: escolha.ativa });
  }
  return "ligada";
}

/** A página entra na lista de landing pages da campanha: é o que faz os números dela contarem lá. */
async function porNaCampanha(
  db: Db,
  p: Pedido,
  campanhaId: string,
  nome: string,
): Promise<boolean> {
  const { data: ja } = await db
    .from("demand_campaign_landing_pages")
    .select("id")
    .eq("organization_id", p.organizationId)
    .eq("campaign_id", campanhaId)
    .eq("landing_page_id", p.paginaId)
    .limit(1)
    .maybeSingle();
  if (ja) return true;
  // Sem link: o banco copia o da ficha, agora ou quando ela ganhar um.
  const { error } = await db.from("demand_campaign_landing_pages").insert({
    organization_id: p.organizationId,
    campaign_id: campanhaId,
    landing_page_id: p.paginaId,
    name: nome.slice(0, 160),
    created_by: p.userId,
  });
  return !error;
}

/** A página dona deste webhook. Falha ou webhook de outra coisa = `null`. */
export async function paginaDoWebhook(
  db: Db,
  organizationId: string,
  webhookId: string,
): Promise<{ id: string; url: string } | null> {
  const { data } = await db
    .from("landing_pages")
    .select("id, url")
    .eq("organization_id", organizationId)
    .eq("tecnico->>webhook_id", webhookId)
    .limit(1)
    .maybeSingle();
  return data ? { id: data.id as string, url: (data.url as string | null) ?? "" } : null;
}

/** De qual landing page da campanha veio o formulário que não a disse (`paginaDoFormulario`). */
export async function paginaPeloFormulario(
  db: Db,
  organizationId: string,
  campanhaId: string,
  site: string | null,
): Promise<string | null> {
  const { data } = await db
    .from("demand_campaign_landing_pages")
    .select("id, url")
    .eq("organization_id", organizationId)
    .eq("campaign_id", campanhaId);
  return paginaDoFormulario((data ?? []) as Array<{ id: string; url: string }>, site);
}

/** A página como landing page desta campanha: vale mesmo antes de ela ter um link. */
export async function paginaNaCampanha(
  db: Db,
  organizationId: string,
  paginaId: string,
  campanhaId: string,
): Promise<string | null> {
  const { data } = await db
    .from("demand_campaign_landing_pages")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("campaign_id", campanhaId)
    .eq("landing_page_id", paginaId)
    .limit(1)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}
