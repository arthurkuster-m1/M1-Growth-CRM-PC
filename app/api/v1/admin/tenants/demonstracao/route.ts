/**
 * POST /api/v1/admin/tenants/demonstracao — cria a empresa de demonstração do plano Essencial, com
 * dados fictícios. `{ "refazer": true }` apaga a que existe e monta de novo com as datas de hoje.
 * Só o administrador da plataforma. As regras moram em `lib/demonstracao/`.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
  type PlatformAdminContext,
} from "@/lib/auth/requirePlatformAdmin";
import { montarDemonstracao } from "@/lib/demonstracao/montar";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const corpo = z.object({ refazer: z.boolean().default(false) }).strict();

const RECUSAS = {
  sem_plano: "Falta aplicar no banco a atualização dos planos (migration 0745).",
  ja_existe: "A empresa de demonstração já existe.",
  endereco_ocupado: "Já existe outra empresa com o endereço da demonstração.",
} as const;

export async function POST(req: NextRequest) {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  let ctx: PlatformAdminContext;
  try {
    ctx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const lido = corpo.safeParse(await req.json().catch(() => null));
  if (!lido.success) return fail("validation_failed", "Pedido inválido.", 422, { requestId });

  try {
    const r = await montarDemonstracao(
      createAdminClient(),
      { id: ctx.user.id, email: ctx.user.email ?? "" },
      lido.data.refazer,
    );
    if (!r.ok) return fail(r.motivo, RECUSAS[r.motivo], 409, { requestId });
    await audit({
      action: "tenant.demonstracao_montada",
      actorUserId: ctx.user.id,
      actingAsPlatformAdmin: true,
      bypassedRls: true,
      organizationId: r.id,
      resourceType: "organization",
      resourceId: r.id,
      requestId,
      metadata: { refeita: r.refeita },
    });
    return ok({ id: r.id, slug: r.slug, nome: r.nome }, { status: 201, requestId });
  } catch (erro) {
    logger.error("[demonstracao] não foi montada", {
      request_id: requestId,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return fail("internal_error", "Não foi possível montar a empresa de demonstração.", 500, {
      requestId,
    });
  }
}
