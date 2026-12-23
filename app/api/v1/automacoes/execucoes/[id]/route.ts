/**
 * GET /api/v1/automacoes/execucoes/:id — uma execução por dentro: o diagrama que rodou e, em cada passo, os dados
 * que entraram e os que saíram. Para uma rodada (`?tipo=rodada`), os leads que ela encontrou. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { detalheDaExecucao, detalheDaRodada } from "@/lib/automation/leitura-das-automacoes";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return authz.response;
  const id = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!id.success) return fail("invalid_request", "Execução inválida.", 400, { requestId });
  try {
    const ler =
      req.nextUrl.searchParams.get("tipo") === "rodada" ? detalheDaRodada : detalheDaExecucao;
    const detalhe = await ler(await createClient(), authz.org.orgId, id.data);
    if (!detalhe) return fail("not_found", "Execução não encontrada.", 404, { requestId });
    return ok(detalhe, { requestId });
  } catch (error) {
    logger.error("[automacoes] detalhe da execução falhou", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
    return fail("internal_error", "Não foi possível abrir a execução.", 500, { requestId });
  }
}
