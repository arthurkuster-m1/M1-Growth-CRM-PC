import "server-only";

import { fail } from "@/lib/api/wrappers";
import { faltaMigration } from "@/lib/financas/servidor";
import { logger } from "@/lib/logger";
import type { autorizarCampanhas } from "@/lib/marketing/campanhas-servidor";
import { resultadoDaLinha, type ResultadoDaPagina } from "@/lib/marketing/landing-pages-central";
import { createAdminClient } from "@/lib/supabase/admin";

export type AcessoAsPaginas = Extract<Awaited<ReturnType<typeof autorizarCampanhas>>, { ok: true }>;

export const paginaNaoEncontrada = (a: AcessoAsPaginas) =>
  fail("not_found", a.t("Landing page não encontrada."), 404, { requestId: a.requestId });

export const dadosInvalidosDaPagina = (a: AcessoAsPaginas) =>
  fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });

/** Erro do banco → o que dizer à pessoa. */
export function erroDaPagina(
  a: AcessoAsPaginas,
  erro: { code?: string; message?: string } | null,
  mensagem: string,
): Response {
  if (faltaMigration(erro)) {
    return fail(
      "landing_pages_sem_migration",
      a.t("O banco ainda não recebeu a atualização das Landing pages (migration 0739)."),
      503,
      { requestId: a.requestId },
    );
  }
  if (erro?.code === "23505") {
    return fail(
      "state_conflict",
      /code/.test(erro.message ?? "")
        ? a.t("Já existe uma landing page com esse código.")
        : a.t("Já existe uma landing page com esse link. Procure por ela na lista."),
      409,
      { requestId: a.requestId },
    );
  }
  return fail("internal_error", a.t(mensagem), 500, { requestId: a.requestId });
}

export interface ResultadosDasPaginas {
  /** Por página: o total de todas as campanhas. */
  total: Map<string, ResultadoDaPagina>;
  /** Por página e campanha (`<página>:<campanha>`). */
  porCampanha: Map<string, ResultadoDaPagina>;
}

/**
 * Leads, vendas e anúncios das páginas no período (sem datas = desde sempre). `null` = não deu para
 * calcular. O acesso à empresa já foi conferido por quem chama; a base dos anúncios é do servidor.
 */
export async function resultadosDasPaginas(
  a: AcessoAsPaginas,
  p: { de: string | null; ate: string | null; pagina?: string },
): Promise<ResultadosDasPaginas | null> {
  const { data, error } = await createAdminClient()
    .rpc("fn_lp_resultados", {
      p_org: a.orgId,
      p_de: p.de,
      p_ate: p.ate,
      p_lp: p.pagina ?? null,
    })
    .limit(1000);
  if (error) {
    logger.warn("[landing-pages] resultados falharam", {
      organization_id: a.orgId,
      error: error.message.slice(0, 160),
    });
    return null;
  }
  const total = new Map<string, ResultadoDaPagina>();
  const porCampanha = new Map<string, ResultadoDaPagina>();
  for (const l of (data ?? []) as Record<string, unknown>[]) {
    const r = resultadoDaLinha(l);
    if (l.campaign_id) porCampanha.set(`${l.landing_page_id}:${l.campaign_id}`, r);
    else total.set(String(l.landing_page_id), r);
  }
  return { total, porCampanha };
}
