import { type NextRequest } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/requirePlatformAdmin";
import { createAdminClient } from "@/lib/supabase/admin";
import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
  type PlatformAdminContext,
} from "@/lib/auth/requirePlatformAdmin";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { normalizarHex } from "@/lib/branding/rampa";
import { lerPlano } from "@/lib/plano/planos";
import { esquecerPlano } from "@/lib/plano/servidor";
import { updateTenantSchema } from "@/lib/schemas/tenant-update";
import { comModeloDeCrm, lerModeloDeCrm } from "@/lib/crm/modelo";

// ---------------------------------------------------------------------------
// GET /api/v1/admin/tenants/[id]
// ---------------------------------------------------------------------------

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = randomUUID();
  const { id } = await params;

  let adminCtx: Awaited<ReturnType<typeof requirePlatformAdmin>>;
  try {
    adminCtx = await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }

  const admin = createAdminClient();

  // Load the organization (service-role bypasses RLS — intentional cross-tenant)
  const CAMPOS_DA_EMPRESA = `
      id,
      slug,
      display_name,
      legal_name,
      cnpj,
      status,
      timezone,
      locale,
      currency,
      country,
      dpo_email,
      privacy_policy_url,
      ai_budget_cents,
      media_retention_days,
      interface_settings,
      onboarded_at,
      suspended_at,
      suspended_reason,
      onboarding_state,
      created_at,
      settings
    `;
  const buscarEmpresa = (comLead: boolean) =>
    admin
      .from("organizations")
      .select(comLead ? `${CAMPOS_DA_EMPRESA}, agencia_lead_id` : CAMPOS_DA_EMPRESA)
      .eq("id", id)
      .single();
  // Janela do deploy: a coluna `agencia_lead_id` (migration 0684) pode ainda não existir no banco.
  type EmpresaLida = { slug: string; agencia_lead_id?: string | null } & Record<string, unknown>;
  let tentativa = await buscarEmpresa(true);
  if (tentativa.error?.code === "42703") tentativa = await buscarEmpresa(false);
  const orgError = tentativa.error;
  const org = tentativa.data as unknown as EmpresaLida | null;

  if (orgError || !org) {
    return fail("not_found", "Tenant not found", 404, { requestId });
  }

  // Leitura à parte: a coluna (migration 0745) pode ainda não existir no banco, e aí a ficha abre
  // igual, com `plano: null`.
  const { data: linhaDoPlano } = await admin
    .from("organizations")
    .select("plano")
    .eq("id", id)
    .maybeSingle();
  org.plano = linhaDoPlano ? lerPlano(linhaDoPlano.plano) : null;

  // Run counts in parallel — service role, all cross-tenant reads are intentional
  const [
    usersRes,
    conversationsRes,
    messagesRes,
    leadsRes,
    ordersRes,
    vendasPagasRes,
    lgpdRes,
    aiRes,
    wahaRes,
  ] = await Promise.all([
    // Usuários = quem tem acesso AGORA (vínculo não revogado).
    admin
      .from("user_organizations")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id)
      .is("revoked_at", null),
    admin
      .from("conversations")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id),
    admin.from("messages").select("*", { count: "exact", head: true }).eq("organization_id", id),
    admin.from("crm_leads").select("*", { count: "exact", head: true }).eq("organization_id", id),
    admin.from("orders").select("*", { count: "exact", head: true }).eq("organization_id", id),
    // Vendas pagas = oportunidades GANHAS (a oportunidade é a única fonte de venda no CRM).
    admin
      .from("crm_leads")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id)
      .eq("status", "won"),
    admin
      .from("lgpd_requests")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id)
      // `pending` não existe em `lgpd_requests_status_check`
      // (received/processing/completed/failed/expired), então este contador era
      // sempre 0 e a tela jurava que o tenant não devia nada à LGPD. Aqui
      // pendente = TUDO que ainda não fechou, sem recorte de prazo. O KPI de
      // plataforma (`app/api/v1/admin/dashboard/kpis/route.ts`) parte do mesmo
      // "não fechado" mas soma só o que vence nos próximos 5 dias — os dois
      // números divergem de propósito: este é o total do tenant, aquele é a
      // fila de SLA da plataforma.
      .not("status", "in", "(completed,failed)"),
    // `llm_calls` e não `ai_invocations`: a migration 0130 deixou a segunda sem
    // nenhum escritor (`lib/ai/log-invocation.ts` passou a gravar na primeira).
    // Lendo a tabela morta, este contador viraria ZERO em 30 dias para todo
    // tenant — com o dinheiro saindo. É o mesmo sintoma que a 0130 veio matar.
    admin
      .from("llm_calls")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id)
      .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()),
    admin
      .from("channel_sessions")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", id),
  ]);

  const counts = {
    user_count: usersRes.count ?? 0,
    conversations_count: conversationsRes.count ?? 0,
    messages_count: messagesRes.count ?? 0,
    leads_count: leadsRes.count ?? 0,
    orders_count: ordersRes.count ?? 0,
    vendas_pagas: vendasPagasRes.count ?? 0,
    lgpd_requests_pending: lgpdRes.count ?? 0,
    ai_invocations_30d: aiRes.count ?? 0,
    waha_sessions_count: wahaRes.count ?? 0,
  };

  // Audit lightweight — fire-and-forget
  void audit({
    action: "platform_admin.tenant_viewed",
    actorUserId: adminCtx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    organizationId: id,
    resourceType: "organization",
    resourceId: id,
    requestId,
    metadata: { tenant_slug: org.slug },
  });

  // O lead desta empresa no CRM da agência (se houver), para a ficha mostrar a que cliente está ligada.
  let agenciaLead: { id: string; title: string } | null = null;
  const leadId = org.agencia_lead_id;
  if (leadId) {
    const { data: lead } = await admin
      .from("crm_leads")
      .select("id, title")
      .eq("id", leadId)
      .maybeSingle();
    agenciaLead = lead ? { id: lead.id as string, title: lead.title as string } : null;
  }

  // A mensalidade (do lead da agência). Tolerante: sem a função (migration 0684 ainda não aplicada) ou
  // sem lead, é `null` e a tela só não mostra o alerta.
  let mensalidade: { status: "pago" | "pendente" | null; proximo_pagamento: string | null } | null =
    null;
  if (leadId) {
    const hoje = new Date().toISOString().slice(0, 10);
    const { data: linhas, error: erroDaFuncao } = await admin.rpc("fn_resumo_das_empresas", {
      p_ids: [id],
      p_de: hoje,
      p_ate: hoje,
    });
    const linha = (
      linhas as Array<{
        mensalidade: "pago" | "pendente" | null;
        proximo_pagamento: string | null;
      }> | null
    )?.[0];
    if (!erroDaFuncao && linha) {
      mensalidade = { status: linha.mensalidade, proximo_pagamento: linha.proximo_pagamento };
    }
  }

  return ok({ organization: org, counts, agencia_lead: agenciaLead, mensalidade }, { requestId });
}

// ---------------------------------------------------------------------------
// PATCH /api/v1/admin/tenants/[id]
//
// Edita o cadastro da empresa (platform admin com escrita). Fora daqui, de
// propósito: `slug` (só leitura), `status`/suspensão (rotas `suspend` e
// `reactivate`, que passam pela função definer — o trigger
// `trg_organizacao_estado_so_pelo_servidor` protege essas colunas) e a marca.
// O id vem do caminho; o service role filtra por ele, nunca por algo do body.
// ---------------------------------------------------------------------------

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supportDenied = await requireSupportWrite(id);
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();

  let adminCtx: PlatformAdminContext;
  try {
    adminCtx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }

  if (!z.string().uuid().safeParse(id).success) {
    return fail("not_found", "Tenant not found", 404, { requestId });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("validation_error", "Invalid JSON body", 400, { requestId });
  }
  const parsed = updateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_error", "Invalid request body", 400, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const admin = createAdminClient();
  const { marca, onboarding, crm_modelo: crmModelo, ...colunasDoCorpo } = parsed.data;
  const colunas: Record<string, unknown> & { agencia_lead_id?: string | null } = {
    ...colunasDoCorpo,
  };
  if (colunas.agencia_lead_id) {
    const { data: lead } = await admin
      .from("crm_leads")
      .select("id")
      .eq("id", colunas.agencia_lead_id)
      .maybeSingle();
    if (!lead) {
      return fail("validation_error", "Lead não encontrado", 400, { requestId });
    }
  }

  // `o_que_faz` mora em `onboarding_state.welcome`: lê o estado atual e grava o JSON mesclado junto
  // das demais colunas (o resto do onboarding — aceite dos termos etc. — fica como está).
  if (onboarding !== undefined) {
    const { data: atual } = await admin
      .from("organizations")
      .select("onboarding_state")
      .eq("id", id)
      .maybeSingle();
    if (!atual) return fail("not_found", "Tenant not found", 404, { requestId });
    const estado = ((atual.onboarding_state as Record<string, unknown> | null) ?? {}) as {
      welcome?: Record<string, unknown>;
    };
    const { o_que_faz: _antigo, ...restoDoWelcome } = estado.welcome ?? {};
    colunas.onboarding_state = {
      ...estado,
      welcome: {
        ...restoDoWelcome,
        ...(onboarding.o_que_faz ? { o_que_faz: onboarding.o_que_faz } : {}),
      },
    };
  }

  // O modelo de CRM mora em `settings.crm_modelo`: lê o atual e grava mesclado, sem tocar no resto.
  if (crmModelo !== undefined) {
    const { data: atual } = await admin
      .from("organizations")
      .select("settings")
      .eq("id", id)
      .maybeSingle();
    if (!atual) return fail("not_found", "Tenant not found", 404, { requestId });
    colunas.settings = comModeloDeCrm(atual.settings, lerModeloDeCrm({ crm_modelo: crmModelo }));
  }

  // Existência (e slug para a trilha) primeiro: a marca e as colunas são
  // escritas separadas, e nenhuma deve rodar contra uma empresa que não existe.
  let updated: { id: string; slug: string; display_name: string } | null;
  if (Object.keys(colunas).length > 0) {
    const { data, error } = await admin
      .from("organizations")
      .update(colunas)
      .eq("id", id)
      .select("id, slug, display_name")
      .maybeSingle();
    if (error) {
      const semColuna = error.code === "PGRST204" || error.code === "42703";
      return semColuna && parsed.data.plano
        ? fail(
            "migration_pendente",
            "Falta aplicar no banco a atualização dos planos (migration 0745).",
            503,
            { requestId },
          )
        : fail("internal_error", "Não foi possível salvar a empresa", 500, { requestId });
    }
    if (parsed.data.plano) esquecerPlano(id);
    updated = data;
  } else {
    const { data } = await admin
      .from("organizations")
      .select("id, slug, display_name")
      .eq("id", id)
      .maybeSingle();
    updated = data;
  }
  if (!updated) {
    return fail("not_found", "Tenant not found", 404, { requestId });
  }

  if (marca !== undefined) {
    const vazia = marca === null || (marca.app_name === null && marca.accent_hex === null);
    const { data: linhas, error: marcaError } = await admin.rpc("fn_definir_marca_da_organizacao", {
      p_org: id,
      p_actor: adminCtx.user.id,
      p_marca: vazia
        ? null
        : {
            app_name: marca.app_name,
            accent_hex: marca.accent_hex === null ? null : normalizarHex(marca.accent_hex),
            updated_by: adminCtx.user.id,
            updated_at: new Date().toISOString(),
          },
    });
    if (marcaError || linhas !== 1) {
      return fail("internal_error", "Não foi possível salvar a marca da empresa", 500, {
        requestId,
      });
    }
  }

  void audit({
    action: "tenant.updated_by_platform_admin",
    actorUserId: adminCtx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    organizationId: id,
    resourceType: "organization",
    resourceId: id,
    requestId,
    // Só os NOMES dos campos: valores (CNPJ, e-mail do DPO) não entram na trilha.
    // O plano é a exceção: precisa dar para saber quando a empresa mudou, e para qual.
    metadata: {
      tenant_slug: updated.slug,
      fields_changed: Object.keys(parsed.data),
      ...(parsed.data.plano ? { plano: parsed.data.plano } : {}),
      ...(crmModelo ? { crm_tipo: crmModelo.tipo } : {}),
    },
  });

  return ok(
    { id: updated.id, slug: updated.slug, display_name: updated.display_name },
    { requestId },
  );
}

// ---------------------------------------------------------------------------
// DELETE /api/v1/admin/tenants/[id]
//
// EXCLUI a empresa de vez, com todo o histórico (contatos, conversas, funis, tarefas, campanhas…).
// Diferente de suspender, não tem volta. Só o super-admin pleno (escopo full + MFA), e só digitando
// o nome da empresa. A empresa principal do próprio super-admin (a da agência) não pode ser apagada por aqui. Os usuários que só existiam nessa empresa também são removidos.
// ---------------------------------------------------------------------------

const excluirSchema = z.object({ confirm_name: z.string().trim().min(1).max(200) });
const resultadoDaExclusaoSchema = z.object({ deleted: z.boolean(), motivo: z.string().optional() });

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supportDenied = await requireSupportWrite(id);
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();

  let adminCtx: PlatformAdminContext;
  try {
    adminCtx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }

  if (!z.string().uuid().safeParse(id).success) {
    return fail("not_found", "Tenant not found", 404, { requestId });
  }

  let body: z.infer<typeof excluirSchema>;
  try {
    body = excluirSchema.parse(await req.json());
  } catch {
    return fail("validation_error", "Invalid request body", 400, { requestId });
  }

  const admin = createAdminClient();
  const { data: org, error: orgError } = await admin
    .from("organizations")
    .select("id, slug, display_name")
    .eq("id", id)
    .maybeSingle();
  if (orgError) return fail("internal_error", "Failed to load tenant", 500, { requestId });
  if (!org) return fail("not_found", "Tenant not found", 404, { requestId });

  if (
    body.confirm_name.trim().toLowerCase() !==
    String(org.display_name ?? "")
      .trim()
      .toLowerCase()
  ) {
    return fail("confirmation_mismatch", "O nome digitado não confere com o da empresa.", 400, {
      requestId,
    });
  }

  const { data: membros, error: membrosError } = await admin
    .from("user_organizations")
    .select("user_id, revoked_at")
    .eq("organization_id", id);
  if (membrosError) return fail("internal_error", "Failed to load members", 500, { requestId });
  // Trava só a empresa "de casa" do super-admin (a mais antiga em que ele é membro — a da agência).
  // As outras ele pode excluir mesmo sendo membro.
  const { data: minhas, error: minhasError } = await admin
    .from("user_organizations")
    .select("organization_id")
    .eq("user_id", adminCtx.user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: true })
    .limit(1);
  if (minhasError) return fail("internal_error", "Failed to load memberships", 500, { requestId });
  if (minhas?.[0]?.organization_id === id) {
    return fail(
      "forbidden",
      "Esta é a empresa da sua agência (a sua principal) e não pode ser excluída por aqui.",
      403,
      { requestId },
    );
  }

  const { data, error } = await admin.rpc("fn_excluir_organizacao", { p_org: id });
  const resultado = resultadoDaExclusaoSchema.safeParse(data);
  if (error || !resultado.success) {
    return fail("internal_error", "Failed to delete tenant", 500, { requestId });
  }
  if (!resultado.data.deleted) return fail("not_found", "Tenant not found", 404, { requestId });

  // Quem só existia nessa empresa perde a conta também (nunca um super-admin da plataforma).
  let usuariosRemovidos = 0;
  for (const userId of new Set((membros ?? []).map((m) => m.user_id))) {
    const { count: outras } = await admin
      .from("user_organizations")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", userId);
    if ((outras ?? 0) > 0) continue;
    const { data: pa } = await admin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (pa) continue;
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    if (!delErr) usuariosRemovidos += 1;
  }

  void audit({
    action: "tenant.deleted_by_platform_admin",
    actorUserId: adminCtx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    organizationId: null,
    resourceType: "organization",
    resourceId: id,
    requestId,
    metadata: {
      tenant_id: id,
      tenant_slug: org.slug,
      tenant_name: org.display_name,
      deleted_by: adminCtx.user.id,
      users_removed: usuariosRemovidos,
    },
  });

  return ok({ deleted: true, users_removed: usuariosRemovidos }, { requestId });
}
