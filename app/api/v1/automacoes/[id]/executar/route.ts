/**
 * POST /api/v1/automacoes/:id/executar { alvos: [{contact_id, lead_id, appointment_id}] } — roda a automação inteira
 * nos leads escolhidos, esteja ligada ou não, sem esperar o gatilho. Vale o que está salvo no editor. Os primeiros
 * andam já; os outros, no próximo minuto. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { lerGatilhoDeEvento } from "@/lib/automation/gatilho-do-fluxo";
import { alvosPorId } from "@/lib/automation/leads-do-gatilho";
import { createSupabaseAdminClient, rodarInscricaoAgora } from "@/lib/followup/engine";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import { iniciarNosLeads } from "@/lib/followup/iniciar-nos-leads";
import { idsDoAlvo, MAX_ALVOS_GUARDADOS } from "@/lib/followup/rotina-sweep";
import { abrirRodada, fecharRodada } from "@/lib/followup/rodadas";
import { rascunhoDoFluxo } from "@/lib/followup/rascunho";
import { validateFlowForPublish } from "@/lib/followup/validate-publish";
import { protecoesDaEmpresa } from "@/lib/automation/protecoes";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_LEADS = 200;
/** Quantos andam dentro da própria chamada, para a pessoa ver o resultado na hora. */
const NA_HORA = 5;

const id = z.string().uuid().nullish();
const corpoSchema = z.strictObject({
  alvos: z
    .array(z.strictObject({ contact_id: id, lead_id: id, appointment_id: id }))
    .min(1)
    .max(MAX_LEADS),
});

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  const requestId = randomUUID();
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const authz = await requireRole("manager", { requestId, resource: "followup_flows" });
  if (!authz.ok) return authz.response;
  const org = authz.org.orgId;

  const fluxoId = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!fluxoId.success) return fail("invalid_request", "Automação inválida.", 400, { requestId });
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", `Escolha de 1 a ${MAX_LEADS} leads.`, 422, { requestId });
  }

  const supabase = await createClient();
  const { data: fluxo, error } = await supabase
    .from("followup_flow_pointers")
    .select("id, surface, draft_graph, active_version_id, trigger_config")
    .eq("id", fluxoId.data)
    .eq("organization_id", org)
    .in("surface", ["crm_automation", "followup"])
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!fluxo) return fail("not_found", "Automação não encontrada.", 404, { requestId });

  const desenho = flowGraphSchema.safeParse(await rascunhoDoFluxo(supabase, fluxo, org));
  if (!desenho.success) {
    return fail("validation_failed", "Adicione ao menos um passo antes de executar.", 422, {
      requestId,
    });
  }
  const conferido = validateFlowForPublish(desenho.data, {
    surface: fluxo.surface,
    eventoDoGatilho: lerGatilhoDeEvento(fluxo.trigger_config)?.evento,
    exigeModeloForaDaJanela: false,
  });
  if (!conferido.ok) {
    return fail(
      "validation_failed",
      conferido.errors[0]?.message ?? "Há passos incompletos.",
      422,
      {
        requestId,
        details: { errors: conferido.errors },
      },
    );
  }

  const admin = createAdminClient();
  // «Pausar todas» vale também para o clique: quem pausou não quer mensagem saindo por engano.
  if ((await protecoesDaEmpresa(admin, org)).pausadas) {
    return fail(
      "automacoes_pausadas",
      "As automações estão pausadas. Retome em Automações para poder executar.",
      409,
      { requestId },
    );
  }
  try {
    const alvos = await alvosPorId(admin, org, corpo.data.alvos);
    if (alvos.length === 0) {
      return fail("not_found", "Os leads escolhidos não existem mais.", 404, { requestId });
    }

    // O desenho salvo é o que está no ar? Usa a versão de lá; senão, uma versão só para esta execução.
    let versionId = fluxo.active_version_id as string | null;
    if (versionId) {
      const { data } = await admin
        .from("followup_flow_versions")
        .select("graph")
        .eq("organization_id", org)
        .eq("id", versionId)
        .maybeSingle();
      const noAr = flowGraphSchema.safeParse(data?.graph);
      if (!noAr.success || !isDeepStrictEqual(noAr.data, desenho.data)) versionId = null;
    }
    const soDestaExecucao = versionId === null;
    if (!versionId) {
      const nova = await admin
        .from("followup_flow_versions")
        .insert({
          organization_id: org,
          pointer_id: fluxoId.data,
          graph: desenho.data,
          created_by: authz.user.id,
        })
        .select("id")
        .single();
      if (nova.error) throw new Error(nova.error.message);
      versionId = nova.data.id as string;
    }

    const rodada = await abrirRodada(admin, {
      organization_id: org,
      pointer_id: fluxoId.data,
      origem: "manual",
      disparado_por: authz.user.id,
      versao_id: soDestaExecucao ? versionId : null,
      encontrados: alvos.length,
    });
    const rodadaId = "id" in rodada ? rodada.id : null;
    const r = await iniciarNosLeads(admin, {
      organizationId: org,
      pointerId: fluxoId.data,
      versionId,
      alvos,
      origem: "manual",
      rodadaId,
      exigeContato: fluxo.surface !== "crm_automation",
      reservar: NA_HORA,
    });
    if (rodadaId) {
      await fecharRodada(admin, org, rodadaId, {
        encontrados: alvos.length,
        iniciados: r.iniciados,
        motivo: r.iniciados === 0 ? (Object.keys(r.naoComecaram)[0] ?? null) : null,
        dados: {
          alvos: alvos.slice(0, MAX_ALVOS_GUARDADOS).map(idsDoAlvo),
          nao_comecaram: r.naoComecaram,
        },
      });
    }

    const deps = {
      db: createSupabaseAdminClient(admin, r.reservadas),
      clock: () => new Date(),
      enqueueJob: async (job: {
        organization_id: string;
        contact_id: string;
        payload: unknown;
      }) => {
        const { error: e } = await admin.from("job_queue").insert({
          organization_id: job.organization_id,
          contact_id: job.contact_id,
          kind: "followup_turn",
          payload: job.payload,
        });
        if (e) throw new Error(e.message);
      },
    };
    await Promise.all(r.reservadas.map((e) => rodarInscricaoAgora(deps, e)));

    void audit({
      action: "automacao.executada",
      actorUserId: authz.user.id,
      organizationId: org,
      resourceType: "followup_flow_pointer",
      resourceId: fluxoId.data,
      requestId,
      metadata: { escolhidos: alvos.length, iniciados: r.iniciados },
    });
    return ok({ iniciados: r.iniciados, nao_comecaram: r.naoComecaram }, { requestId });
  } catch (e) {
    logger.error("[automacoes] execução manual falhou", {
      requestId,
      error: e instanceof Error ? e.message : String(e),
    });
    return fail("internal_error", "Não foi possível executar agora. Tente de novo.", 500, {
      requestId,
    });
  }
}
