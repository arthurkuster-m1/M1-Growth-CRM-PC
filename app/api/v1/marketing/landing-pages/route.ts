/**
 * GET  /api/v1/marketing/landing-pages?de=&ate= — todas as landing pages da empresa, com as
 *      campanhas que usam cada uma e os resultados do período (sem datas = desde sempre). Manager+.
 * POST /api/v1/marketing/landing-pages — nova landing page, já ligada ao CRM (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { autorizarCampanhas } from "@/lib/marketing/campanhas-servidor";
import { ligarPaginaAoCrm } from "@/lib/marketing/entrada-da-pagina";
import {
  COLUNAS_RESUMIDAS_DA_PAGINA,
  novaPaginaSchema,
  resumoDaPagina,
} from "@/lib/marketing/landing-pages-central";
import {
  dadosInvalidosDaPagina,
  erroDaPagina,
  resultadosDasPaginas,
} from "@/lib/marketing/landing-pages-servidor";

export const dynamic = "force-dynamic";

const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();
const periodoSchema = z
  .object({ de: dia, ate: dia })
  .refine((p) => (p.de === null) === (p.ate === null) && (p.de ?? "") <= (p.ate ?? ""));

export async function GET(req: NextRequest): Promise<Response> {
  const a = await autorizarCampanhas("manager", false);
  if (!a.ok) return a.response;
  const periodo = periodoSchema.safeParse({
    de: req.nextUrl.searchParams.get("de"),
    ate: req.nextUrl.searchParams.get("ate"),
  });
  if (!periodo.success) return dadosInvalidosDaPagina(a);
  const { data, error } = await a.supabase
    .from("landing_pages")
    .select(COLUNAS_RESUMIDAS_DA_PAGINA)
    .eq("organization_id", a.orgId)
    .order("position", { ascending: true })
    .limit(1000);
  if (error) return erroDaPagina(a, error, "Erro ao carregar as landing pages.");
  const [{ data: usos }, resultados] = await Promise.all([
    a.supabase
      .from("demand_campaign_landing_pages")
      .select("landing_page_id, campanha:demand_campaigns(id, name)")
      .eq("organization_id", a.orgId)
      .not("landing_page_id", "is", null)
      .limit(1000),
    resultadosDasPaginas(a, periodo.data),
  ]);
  const campanhas = new Map<string, Map<string, string>>();
  for (const u of (usos ?? []) as unknown as Array<{
    landing_page_id: string;
    campanha: { id: string; name: string } | null;
  }>) {
    if (!u.campanha) continue;
    const m = campanhas.get(u.landing_page_id) ?? new Map<string, string>();
    m.set(u.campanha.id, u.campanha.name);
    campanhas.set(u.landing_page_id, m);
  }
  return ok(
    {
      landing_pages: (data ?? []).map((l) => {
        const pagina = resumoDaPagina(l as Record<string, unknown>);
        return {
          ...pagina,
          campanhas: [...(campanhas.get(pagina.id) ?? [])].map(([id, name]) => ({ id, name })),
          resultado: resultados?.total.get(pagina.id) ?? null,
        };
      }),
      resultados_ok: resultados !== null,
      pode_editar: a.podeEditar,
    },
    { requestId: a.requestId },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const corpo = novaPaginaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidosDaPagina(a);
  const { estilo, campanha_id, ...campos } = corpo.data;
  const { data, error } = await a.supabase
    .from("landing_pages")
    .insert({
      ...campos,
      ...(estilo ? { tecnico: { estilo } } : {}),
      organization_id: a.orgId,
      created_by: a.userId,
    })
    .select(COLUNAS_RESUMIDAS_DA_PAGINA)
    .single();
  if (error || !data) return erroDaPagina(a, error, "Erro ao salvar a landing page.");
  const pagina = resumoDaPagina(data as Record<string, unknown>);
  await audit({
    action: "landing_page.created",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "landing_pages",
    resourceId: pagina.id,
    metadata: { status: pagina.status },
    requestId: a.requestId,
  });
  // Sem o webhook a página existe do mesmo jeito, e a ficha oferece "Criar webhook".
  await ligarPaginaAoCrm(
    a.supabase,
    {
      organizationId: a.orgId,
      userId: a.userId,
      requestId: a.requestId,
      paginaId: pagina.id,
    },
    { campanha_id },
  ).catch((e: unknown) =>
    logger.warn("[landing-pages] a página nasceu sem webhook", {
      organization_id: a.orgId,
      error: e instanceof Error ? e.message.slice(0, 160) : "erro",
    }),
  );
  return ok({ landing_page: pagina }, { requestId: a.requestId, status: 201 });
}
