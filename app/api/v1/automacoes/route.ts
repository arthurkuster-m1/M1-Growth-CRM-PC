/**
 * GET /api/v1/automacoes — a lista única das automações da organização ativa: os diagramas e as regras do formato
 * antigo ainda não convertidas, com gatilho, passos, estado e uso nos últimos 30 dias. Gerente em diante.
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { listarAutomacoes } from "@/lib/automation/leitura-das-automacoes";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return authz.response;
  try {
    return ok(await listarAutomacoes(await createClient(), authz.org.orgId), { requestId });
  } catch (error) {
    logger.error("[automacoes] lista falhou", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
    return fail("internal_error", "Não foi possível carregar as automações.", 500, { requestId });
  }
}
