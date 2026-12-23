/**
 * GET  /api/v1/anotacoes — a árvore de páginas da organização (sem o conteúdo).
 * POST /api/v1/anotacoes — cria uma página (ou subpágina, com `parent_id`).
 *
 * A agência (manager+) vê tudo, lixeira incluída; os demais membros recebem só o que foi marcado
 * como visível ao cliente. Quem esconde o resto é a RLS (migration 0686), não um `if` desta rota.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { camposDeBusca } from "@/lib/anotacoes/busca";
import {
  MAXIMO_DE_PAGINAS,
  consultarComTags,
  normalizarResumo,
  novaNotaSchema,
  type ResumoDaNota,
} from "@/lib/anotacoes/paginas";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** O banco devolve `numeric` como número ou texto, conforme o driver: a tela só quer número. */
const normalizar = normalizarResumo;

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", {
    requestId,
    resource: "notes_pages",
    allowPlatformAdmin: "leitura",
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);

  const supabase = await createClient();
  const { data, error } = await consultarComTags((colunas) =>
    supabase
      .from("notes_pages")
      .select(colunas)
      .eq("organization_id", authz.org.orgId)
      .order("position", { ascending: true })
      .limit(MAXIMO_DE_PAGINAS),
  );
  if (error) return fail("internal_error", t("Erro ao carregar as anotações."), 500, { requestId });

  return ok(
    {
      pages: ((data ?? []) as unknown as ResumoDaNota[]).map(normalizar),
      pode_editar: roleAtLeast(authz.org.role, "manager"),
      // O aparelho confere: a cópia local é por empresa.
      org_id: authz.org.orgId,
    },
    { requestId },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", {
    requestId,
    resource: "notes_pages",
    allowPlatformAdmin: true,
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);

  const parsed = novaNotaSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", t("Dados inválidos."), 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }
  const { parent_id, title, position, id, icon, blocks, kind, visible_to_client } = parsed.data;

  const supabase = await createClient();

  // A subpágina nasce com a visibilidade da página-mãe; sem mãe, nasce só da agência.
  let herdada = false;
  if (parent_id) {
    const { data: mae } = await supabase
      .from("notes_pages")
      .select("visible_to_client, deleted_at")
      .eq("organization_id", authz.org.orgId)
      .eq("id", parent_id)
      .maybeSingle();
    const linha = mae as { visible_to_client: boolean; deleted_at: string | null } | null;
    if (!linha || linha.deleted_at) {
      return fail("not_found", t("Página não encontrada."), 404, { requestId });
    }
    herdada = linha.visible_to_client;
  }

  let posicao = position;
  if (posicao === undefined) {
    const { data: ultima } = await supabase
      .from("notes_pages")
      .select("position")
      .eq("organization_id", authz.org.orgId)
      .is("deleted_at", null)
      .filter("parent_id", parent_id ? "eq" : "is", parent_id ?? null)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    posicao = ultima ? Number((ultima as { position: number }).position) + 1 : 1;
  }

  const { data, error } = await consultarComTags((colunas) =>
    supabase
      .from("notes_pages")
      .insert({
        organization_id: authz.org.orgId,
        parent_id,
        title,
        position: posicao,
        visible_to_client: visible_to_client ?? herdada,
        ...(id ? { id } : {}),
        ...(icon ? { icon } : {}),
        ...(kind ? { kind } : {}),
        ...(blocks ? { blocks, ...camposDeBusca(title, blocks) } : {}),
        created_by: authz.user.id,
        updated_by: authz.user.id,
      })
      .select(colunas)
      .single(),
  );
  // Envio repetido de uma página criada sem internet (a resposta anterior se perdeu).
  if (error?.code === "23505" && id) {
    const { data: ja } = await consultarComTags((colunas) =>
      supabase
        .from("notes_pages")
        .select(colunas)
        .eq("organization_id", authz.org.orgId)
        .eq("id", id)
        .maybeSingle(),
    );
    if (ja) return ok({ page: normalizar(ja as unknown as ResumoDaNota) }, { requestId });
  }
  if (error?.code === "23505" && kind === "inbox") {
    return fail("caixa_duplicada", t("Já existe uma Caixa de entrada."), 409, { requestId });
  }
  if (error || !data) {
    return fail("internal_error", t("Erro ao criar a página."), 500, { requestId });
  }
  const criada = normalizar(data as unknown as ResumoDaNota);

  await audit({
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    action: "notes_page.created",
    resourceType: "notes_pages",
    resourceId: criada.id,
    requestId,
    metadata: { parent_id },
  });

  return ok({ page: criada }, { requestId, status: 201 });
}
