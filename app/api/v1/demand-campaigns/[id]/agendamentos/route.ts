/**
 * GET /api/v1/demand-campaigns/[id]/agendamentos?de=&ate= — quantos agendamentos a campanha gerou no
 * período (pelo dia em que foram marcados), quem marcou e quais tipos de agendamento estão ligados a ela.
 * PUT — liga ou desliga um tipo de agendamento desta campanha (manager+).
 *
 * Quem carimba a campanha no compromisso é o banco (migration 0753), para valer em todas as portas:
 * tela, Modo prospecção, landing page, IA e integração.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { colunaNaoExiste } from "@/lib/agenda/campanha-do-tipo";
import { lerEventoDoTipo, resumoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { foiExcluido } from "@/lib/agenda/tipo-excluido";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { rotuloDoContato, type ContatoNomeavel } from "@/lib/contacts/rotulo-do-contato";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import {
  agendamentosDaCampanha,
  contarAgendamentos,
  type AgendamentosNaTela,
} from "@/lib/marketing/agendamentos-da-campanha";
import { campanhaDaOportunidade, type CampanhaDoFunil } from "@/lib/marketing/atribuicao";
import { autorizarCampanhas, campanhaNaoEncontrada } from "@/lib/marketing/campanhas-servidor";
import { diaNoFusoDaEmpresa } from "@/lib/marketing/crm-por-dia";
import { createAdminClient } from "@/lib/supabase/admin";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const uuid = z.string().uuid();
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const corpoSchema = z.object({ tipo_id: z.string().uuid(), ligado: z.boolean() });
const NA_TELA = 200;

export async function GET(req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarCampanhas("viewer", false);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return campanhaNaoEncontrada(a.t, a.requestId);
  const de = dia.safeParse(req.nextUrl.searchParams.get("de"));
  const ate = dia.safeParse(req.nextUrl.searchParams.get("ate"));

  const { data: todas } = await a.supabase
    .from("demand_campaigns")
    .select("id, name, pipeline_id")
    .eq("organization_id", a.orgId)
    .limit(1000);
  const campanhas = (todas ?? []) as Array<CampanhaDoFunil & { name: string }>;
  const campanha = campanhas.find((c) => c.id === id);
  if (!campanha) return campanhaNaoEncontrada(a.t, a.requestId);

  const admin = createAdminClient();
  try {
    const [tipos, ligacoes, empresa, oportunidades] = await Promise.all([
      admin
        .from("calendar_event_types")
        .select("id, name, slug, is_active")
        .eq("organization_id", a.orgId)
        .order("name"),
      admin
        .from("calendar_event_types")
        .select("id, demand_campaign_id")
        .eq("organization_id", a.orgId)
        .not("demand_campaign_id", "is", null),
      admin.from("organizations").select("settings, timezone").eq("id", a.orgId).maybeSingle(),
      admin
        .from("crm_leads")
        .select("id, pipeline_id, demand_campaign_id")
        .eq("organization_id", a.orgId)
        .or(
          campanha.pipeline_id
            ? `pipeline_id.eq.${campanha.pipeline_id},demand_campaign_id.eq.${id}`
            : `demand_campaign_id.eq.${id}`,
        )
        .limit(5000),
    ]);
    const erro =
      tipos.error ??
      empresa.error ??
      oportunidades.error ??
      (colunaNaoExiste(ligacoes.error?.code) ? null : ligacoes.error);
    if (erro) throw new Error(erro.message);

    const fuso = fusoUtilizavel(empresa.data?.timezone);
    const doPeriodo = (
      await agendamentosDaCampanha(
        admin,
        a.orgId,
        id,
        (oportunidades.data ?? [])
          .filter((o) => campanhaDaOportunidade(o, campanhas) === id)
          .map((o) => String(o.id)),
      )
    ).filter((ag) => {
      const marcado = diaNoFusoDaEmpresa(ag.criado_em, fuso);
      return (!de.success || marcado >= de.data) && (!ate.success || marcado <= ate.data);
    });

    const pagina = doPeriodo.slice(0, NA_TELA);
    const contatos = new Map<string, ContatoNomeavel>();
    const ids = [...new Set(pagina.flatMap((ag) => (ag.contato_id ? [ag.contato_id] : [])))];
    if (ids.length > 0) {
      const { data } = await admin
        .from("contacts")
        .select("id, name, display_name, phone_number")
        .eq("organization_id", a.orgId)
        .in("id", ids);
      for (const c of data ?? []) contatos.set(c.id, c);
    }

    const campanhaPorTipo = new Map(
      (ligacoes.data ?? []).map((l) => [String(l.id), l.demand_campaign_id as string]),
    );
    const nomeDoTipo = new Map((tipos.data ?? []).map((t) => [String(t.id), String(t.name)]));
    const resposta: AgendamentosNaTela = {
      disponivel: !ligacoes.error,
      fuso,
      numeros: contarAgendamentos(doPeriodo, new Date()),
      tipos: (tipos.data ?? [])
        .filter((t) => !foiExcluido(t.slug) && (t.is_active || campanhaPorTipo.get(t.id) === id))
        .map((t) => {
          const dona = campanhaPorTipo.get(t.id) ?? null;
          const evento = lerEventoDoTipo(empresa.data?.settings, t.id);
          return {
            id: t.id,
            nome: t.name,
            ligado: dona === id,
            outra_campanha:
              dona && dona !== id ? (campanhas.find((c) => c.id === dona)?.name ?? null) : null,
            evento: evento ? resumoDoEvento(evento) : null,
            agendamentos: doPeriodo.filter((ag) => ag.tipo_id === t.id).length,
          };
        }),
      agendamentos: pagina.map((ag) => ({
        id: ag.id,
        nome: ag.contato_id
          ? rotuloDoContato(contatos.get(ag.contato_id) ?? null, a.t)
          : a.t("Sem cliente"),
        lead_id: ag.lead_id,
        comeca_em: ag.comeca_em,
        situacao: ag.situacao,
        tipo: ag.tipo_id ? (nomeDoTipo.get(ag.tipo_id) ?? null) : null,
      })),
    };
    return ok(resposta, { requestId: a.requestId });
  } catch (erro) {
    logger.error("[campanhas] agendamentos da campanha não carregaram", {
      organization_id: a.orgId,
      campaign_id: id,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return fail("internal_error", a.t("Não consegui carregar os agendamentos."), 500, {
      requestId: a.requestId,
    });
  }
}

export async function PUT(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!uuid.safeParse(id).success || !corpo.success)
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  const { data: campanha } = await a.supabase
    .from("demand_campaigns")
    .select("id")
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .maybeSingle();
  if (!campanha) return campanhaNaoEncontrada(a.t, a.requestId);

  const { tipo_id: tipoId, ligado } = corpo.data;
  const mudanca = createAdminClient()
    .from("calendar_event_types")
    .update({ demand_campaign_id: ligado ? id : null })
    .eq("organization_id", a.orgId)
    .eq("id", tipoId);
  // Desligar só solta o tipo que é DESTA campanha: a tela aberta há horas não desliga o de outra.
  const { data, error } = await (ligado ? mudanca : mudanca.eq("demand_campaign_id", id)).select(
    "id",
  );
  if (error)
    return colunaNaoExiste(error.code)
      ? fail("migration_pendente", a.t("Falta atualizar o banco de dados (migration 0753)."), 409, {
          requestId: a.requestId,
        })
      : fail("internal_error", a.t("Não foi possível ligar o tipo."), 500, {
          requestId: a.requestId,
        });
  if (ligado && data?.length !== 1)
    return fail("not_found", a.t("Tipo de agendamento não encontrado."), 404, {
      requestId: a.requestId,
    });

  await audit({
    organizationId: a.orgId,
    actorUserId: a.userId,
    action: "demand_campaign.updated",
    resourceType: "demand_campaigns",
    resourceId: id,
    requestId: a.requestId,
    metadata: { campos: ["tipo_de_agendamento"], tipo_id: tipoId, ligado },
  });
  return ok({ salvo: true }, { requestId: a.requestId });
}
