/**
 * GET    /api/v1/marketing/landing-pages/[id]?de=&ate= — a ficha inteira, com os resultados do
 *        período e as campanhas que usam a página (manager+).
 * PATCH  — edita (manager+). O link novo chega sozinho às campanhas que usam a página.
 * DELETE — apaga, se nenhuma campanha usa (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { autorizarCampanhas } from "@/lib/marketing/campanhas-servidor";
import { lerEntradaDaPagina, webhookDaPagina } from "@/lib/marketing/entrada-da-pagina";
import {
  COLUNAS_DA_PAGINA,
  edicaoDaPaginaSchema,
  paginaDaLinha,
  SEM_RESULTADO,
  type UsoDaPagina,
} from "@/lib/marketing/landing-pages-central";
import {
  dadosInvalidosDaPagina,
  erroDaPagina,
  paginaNaoEncontrada,
  resultadosDasPaginas,
  type AcessoAsPaginas,
} from "@/lib/marketing/landing-pages-servidor";
import { basePublicaDaInstalacao } from "@/lib/webhooks/url-publica";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const uuid = z.string().uuid();
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Salvam a cada pausa na digitação: não enchem a auditoria. */
const SALVAM_SOZINHOS = ["objetivo", "estrutura", "anotacoes", "prompts", "tecnico", "position"];

async function campanhasDaPagina(a: AcessoAsPaginas, id: string) {
  const { data, error } = await a.supabase
    .from("demand_campaign_landing_pages")
    .select("campanha:demand_campaigns(id, name)")
    .eq("organization_id", a.orgId)
    .eq("landing_page_id", id)
    .limit(200);
  const mapa = new Map<string, string>();
  for (const u of (data ?? []) as unknown as Array<{
    campanha: { id: string; name: string } | null;
  }>) {
    if (u.campanha) mapa.set(u.campanha.id, u.campanha.name);
  }
  return { campanhas: [...mapa], error };
}

export async function GET(req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarCampanhas("manager", false);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return paginaNaoEncontrada(a);
  const de = dia.safeParse(req.nextUrl.searchParams.get("de"));
  const ate = dia.safeParse(req.nextUrl.searchParams.get("ate"));
  const periodo =
    de.success && ate.success && de.data <= ate.data
      ? { de: de.data, ate: ate.data }
      : { de: null, ate: null };
  const { data, error } = await a.supabase
    .from("landing_pages")
    .select(COLUNAS_DA_PAGINA)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .maybeSingle();
  if (error) return erroDaPagina(a, error, "Erro ao carregar a landing page.");
  if (!data) return paginaNaoEncontrada(a);
  const [{ campanhas }, resultados, entrada] = await Promise.all([
    campanhasDaPagina(a, id),
    resultadosDasPaginas(a, { ...periodo, pagina: id }),
    lerEntradaDaPagina(a.supabase, a.orgId, data.tecnico, basePublicaDaInstalacao(req)),
  ]);
  return ok(
    {
      landing_page: paginaDaLinha(data as Record<string, unknown>),
      resultado: resultados ? (resultados.total.get(id) ?? SEM_RESULTADO) : null,
      usos: campanhas.map(([campanha_id, campanha]): UsoDaPagina => ({
        campanha_id,
        campanha,
        resultado: resultados?.porCampanha.get(`${id}:${campanha_id}`) ?? SEM_RESULTADO,
      })),
      entrada,
      pode_editar: a.podeEditar,
    },
    { requestId: a.requestId },
  );
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return paginaNaoEncontrada(a);
  const corpo = edicaoDaPaginaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidosDaPagina(a);
  if (corpo.data.url === "") {
    const { campanhas, error } = await campanhasDaPagina(a, id);
    if (error) return erroDaPagina(a, error, "Erro ao salvar a landing page.");
    if (campanhas.length > 0) {
      return fail(
        "state_conflict",
        a.t("Esta página está em campanha: troque o link por outro em vez de apagar."),
        409,
        { requestId: a.requestId },
      );
    }
  }
  const mudancas: Record<string, unknown> = { ...corpo.data };
  if (corpo.data.tecnico) {
    // O webhook da página é do servidor: a ficha regrava `tecnico` inteiro e não pode apagá-lo.
    const { data: antes, error } = await a.supabase
      .from("landing_pages")
      .select("tecnico")
      .eq("organization_id", a.orgId)
      .eq("id", id)
      .maybeSingle();
    if (error) return erroDaPagina(a, error, "Erro ao salvar a landing page.");
    const webhook_id = webhookDaPagina(antes?.tecnico);
    mudancas.tecnico = { ...corpo.data.tecnico, ...(webhook_id ? { webhook_id } : {}) };
  }
  const { data, error } = await a.supabase
    .from("landing_pages")
    .update(mudancas)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return erroDaPagina(a, error, "Erro ao salvar a landing page.");
  if (!data) return paginaNaoEncontrada(a);
  const auditaveis = Object.keys(corpo.data).filter((c) => !SALVAM_SOZINHOS.includes(c));
  if (auditaveis.length > 0) {
    await audit({
      action: "landing_page.updated",
      actorUserId: a.userId,
      organizationId: a.orgId,
      resourceType: "landing_pages",
      resourceId: id,
      metadata: { campos: auditaveis },
      requestId: a.requestId,
    });
  }
  return ok({ id }, { requestId: a.requestId });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) return paginaNaoEncontrada(a);
  const { campanhas, error: erroDosUsos } = await campanhasDaPagina(a, id);
  if (erroDosUsos) return erroDaPagina(a, erroDosUsos, "Erro ao apagar a landing page.");
  if (campanhas.length > 0) {
    return fail(
      "state_conflict",
      `${a.t("Esta página está em campanha")}: ${campanhas.map(([, nome]) => nome).join(", ")}. ${a.t(
        "Tire-a de lá primeiro, ou marque como Encerrada.",
      )}`,
      409,
      { requestId: a.requestId },
    );
  }
  const { data, error } = await a.supabase
    .from("landing_pages")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id, name")
    .maybeSingle();
  if (error) return erroDaPagina(a, error, "Erro ao apagar a landing page.");
  if (!data) return paginaNaoEncontrada(a);
  await audit({
    action: "landing_page.deleted",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "landing_pages",
    resourceId: id,
    metadata: { name: data.name },
    requestId: a.requestId,
  });
  return ok({ apagado: true }, { requestId: a.requestId });
}
