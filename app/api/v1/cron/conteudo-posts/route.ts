/**
 * GET /api/v1/cron/conteudo-posts — os posts novos e os números de cada conta de rede conectada.
 *
 * De hora em hora: é o que fecha as janelas de 24 horas e de 7 dias na hora certa. Uma conta por
 * vez, a que está há mais tempo sem leitura primeiro; a falha de uma fica escrita nela e não
 * derruba as outras.
 *
 * Auth: `Authorization: Bearer <INTERNAL_CRON_SECRET>` (fail-closed).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { autorizaCron } from "@/lib/auth/cron-auth";
import { COLUNAS_DA_CONTA, lerConta, type ContaParaLer } from "@/lib/conteudo/posts-servidor";
import { faltaMigration } from "@/lib/financas/servidor";
import { logger } from "@/lib/logger";
import { ehOperante, statusDaOrgEmbutida } from "@/lib/organizacao/operante";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const CONTAS = 60;
const POSTS_POR_CONTA = 120;
/** Depois disto não começa outra conta: a próxima hora continua de onde parou. */
const PRAZO_MS = 80_000;

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  if (!autorizaCron(req)) {
    return fail("forbidden", "Cron secret missing or invalid.", 403, { requestId });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("conteudo_contas")
    .select(`${COLUNAS_DA_CONTA}, organizations!inner(status)`)
    .order("ultima_leitura", { ascending: true, nullsFirst: true })
    .limit(CONTAS);
  if (error) {
    if (faltaMigration(error)) return ok({ contas: 0, sem_migration: true }, { requestId });
    logger.error("[conteudo-posts] a consulta falhou", {
      request_id: requestId,
      error: error.message,
    });
    return fail("internal_error", "conteudo_posts_failed", 500, { requestId });
  }

  const comeco = Date.now();
  let contas = 0;
  let falhas = 0;
  let posts = 0;
  for (const linha of data ?? []) {
    if (Date.now() - comeco > PRAZO_MS) break;
    if (!ehOperante(statusDaOrgEmbutida(linha.organizations))) continue;
    const r = await lerConta(admin, linha as unknown as ContaParaLer, POSTS_POR_CONTA);
    contas += 1;
    posts += r.lidos;
    if (r.erro) falhas += 1;
  }
  return ok({ contas, falhas, posts }, { requestId });
}
