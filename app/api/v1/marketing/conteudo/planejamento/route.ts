/**
 * GET /api/v1/marketing/conteudo/planejamento — os planos da empresa, do primeiro ao último (manager+:
 *     o cliente não vê o planejamento).
 * PUT /api/v1/marketing/conteudo/planejamento — o plano que começa em `inicio` (manager+). Só de hoje
 *     em diante: o que já passou continua com o plano que valia.
 */
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { COLUNAS_DO_PLANO, lerPlano, planoSchema } from "@/lib/conteudo/planejamento";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoConteudo,
  hojeNaEmpresa,
  nomesDasLinhas,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const [planos, linhas, hoje] = await Promise.all([
    a.supabase
      .from("conteudo_planos")
      .select(COLUNAS_DO_PLANO)
      .eq("organization_id", a.orgId)
      .order("inicio", { ascending: true })
      .limit(1000),
    nomesDasLinhas(a),
    hojeNaEmpresa(a),
  ]);
  if (planos.error) return erroDoConteudo(a, planos.error, "Erro ao carregar o planejamento.");
  return ok(
    {
      planos: (planos.data ?? []).map((l) => lerPlano(l as unknown as Record<string, unknown>)),
      linhas,
      hoje,
    },
    { requestId: a.requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = planoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  if (corpo.data.inicio < (await hojeNaEmpresa(a))) {
    return fail(
      "state_conflict",
      a.t("O plano só muda de hoje em diante. O que já passou fica como estava."),
      409,
      { requestId: a.requestId },
    );
  }
  const { data, error } = await a.supabase
    .from("conteudo_planos")
    .upsert(
      { ...corpo.data, organization_id: a.orgId, created_by: a.userId },
      { onConflict: "organization_id,inicio" },
    )
    .select(COLUNAS_DO_PLANO)
    .single();
  if (error || !data) return erroDoConteudo(a, error, "Erro ao salvar o planejamento.");
  const plano = lerPlano(data as unknown as Record<string, unknown>);
  await audit({
    action: "conteudo_plano.saved",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_planos",
    resourceId: plano.id,
    metadata: { inicio: plano.inicio, por_semana: plano.itens.length },
    requestId: a.requestId,
  });
  return ok({ plano }, { requestId: a.requestId });
}
