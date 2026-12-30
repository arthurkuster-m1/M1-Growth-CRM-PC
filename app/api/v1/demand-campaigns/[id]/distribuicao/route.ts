/**
 * GET /api/v1/demand-campaigns/[id]/distribuicao — como os leads desta campanha são divididos
 * entre os atendentes, com a equipe da empresa e quantos cada um já recebeu (manager+).
 * PUT — grava: ligada ou não, o jeito de dividir e quem participa.
 *
 * Quem divide é o banco (`fn_lead_reparte_na_campanha`, migration 0751), para valer igual em todas
 * as portas de entrada: webhook, formulário da Meta, WhatsApp, importação e cadastro à mão.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { autorizarCampanhas, campanhaNaoEncontrada } from "@/lib/marketing/campanhas-servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const uuid = z.string().uuid();
const corpoSchema = z.object({
  ativa: z.boolean(),
  modo: z.enum(["igual", "menos_abertos"]),
  membros: z
    .array(
      z.object({
        user_id: z.string().uuid(),
        peso: z.number().int().min(1).max(5),
        pausado: z.boolean(),
      }),
    )
    .max(200)
    .refine((m) => new Set(m.map((x) => x.user_id)).size === m.length),
});

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarCampanhas("manager", false);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return campanhaNaoEncontrada(a.t, a.requestId);
  const { data: campanha } = await a.supabase
    .from("demand_campaigns")
    .select("id")
    .eq("id", id)
    .eq("organization_id", a.orgId)
    .maybeSingle();
  if (!campanha) return campanhaNaoEncontrada(a.t, a.requestId);

  const admin = createAdminClient();
  const [config, membros, equipe] = await Promise.all([
    admin
      .from("lead_distribuicoes")
      .select("ativa, modo")
      .eq("organization_id", a.orgId)
      .eq("campaign_id", id)
      .maybeSingle(),
    admin
      .from("lead_distribuicao_membros")
      .select("user_id, peso, pausado, recebidos, ultimo_em")
      .eq("organization_id", a.orgId)
      .eq("campaign_id", id),
    admin
      .from("user_organizations")
      .select("user_id, role")
      .eq("organization_id", a.orgId)
      .is("revoked_at", null)
      .neq("role", "viewer")
      .order("created_at", { ascending: true }),
  ]);
  // Sem a migration 0751 a tela avisa que falta atualizar o banco.
  if (config.error || membros.error) return ok({ disponivel: false }, { requestId: a.requestId });
  if (equipe.error) {
    return fail("internal_error", a.t("Não consegui carregar a equipe."), 500, {
      requestId: a.requestId,
    });
  }

  const participa = new Map((membros.data ?? []).map((m) => [m.user_id as string, m]));
  const pessoas = await Promise.all(
    (equipe.data ?? []).map(async (p) => {
      const userId = p.user_id as string;
      const [usuario, abertos] = await Promise.all([
        admin.auth.admin.getUserById(userId),
        admin
          .from("crm_leads")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", a.orgId)
          .eq("owner_user_id", userId)
          .eq("status", "open"),
      ]);
      const m = participa.get(userId);
      return {
        user_id: userId,
        nome: (usuario.data?.user?.user_metadata?.full_name as string | undefined)?.trim() || null,
        participa: Boolean(m),
        peso: (m?.peso as number | undefined) ?? 1,
        pausado: m?.pausado === true,
        recebidos: (m?.recebidos as number | undefined) ?? 0,
        ultimo_em: (m?.ultimo_em as string | null | undefined) ?? null,
        abertos: abertos.count ?? 0,
      };
    }),
  );
  return ok(
    {
      disponivel: true,
      ativa: config.data?.ativa === true,
      modo: config.data?.modo === "menos_abertos" ? "menos_abertos" : "igual",
      pessoas,
    },
    { requestId: a.requestId },
  );
}

export async function PUT(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!uuid.safeParse(id).success || !corpo.success) {
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  }
  const { ativa, modo, membros } = corpo.data;
  if (ativa && !membros.some((m) => !m.pausado)) {
    return fail(
      "validation_failed",
      a.t("Escolha pelo menos uma pessoa para receber os leads."),
      422,
      { requestId: a.requestId },
    );
  }
  const { error } = await createAdminClient().rpc("fn_salvar_distribuicao_de_leads", {
    p_org: a.orgId,
    p_campaign: id,
    p_ativa: ativa,
    p_modo: modo,
    p_membros: membros,
    p_user: a.userId,
  });
  if (error?.code === "PT404") return campanhaNaoEncontrada(a.t, a.requestId);
  if (error) {
    return fail("internal_error", a.t("Não foi possível salvar a distribuição."), 500, {
      requestId: a.requestId,
    });
  }
  await audit({
    organizationId: a.orgId,
    actorUserId: a.userId,
    action: "demand_campaign.updated",
    resourceType: "demand_campaigns",
    resourceId: id,
    requestId: a.requestId,
    metadata: { campos: ["distribuicao_de_leads"], ativa, modo, pessoas: membros.length },
  });
  return ok({ salvo: true }, { requestId: a.requestId });
}
