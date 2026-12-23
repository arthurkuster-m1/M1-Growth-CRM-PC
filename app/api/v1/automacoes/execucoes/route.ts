/**
 * GET /api/v1/automacoes/execucoes?automacao=<id> — o que as automações fizeram, passo a passo, da mais nova para
 * a mais antiga. Sem `automacao`, as de todas. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { listarExecucoes } from "@/lib/automation/leitura-das-automacoes";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const buscaSchema = z.object({ automacao: z.string().uuid().optional() });

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return authz.response;
  const busca = buscaSchema.safeParse({
    automacao: req.nextUrl.searchParams.get("automacao") ?? undefined,
  });
  if (!busca.success) return fail("invalid_request", "Automação inválida.", 400, { requestId });
  try {
    const execucoes = await listarExecucoes(await createClient(), authz.org.orgId, {
      automacaoId: busca.data.automacao,
    });
    return ok(execucoes, { requestId });
  } catch (error) {
    logger.error("[automacoes] execuções falharam", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
    return fail("internal_error", "Não foi possível carregar as execuções.", 500, { requestId });
  }
}
