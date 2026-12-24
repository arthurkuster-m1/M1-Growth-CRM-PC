/**
 * GET   /api/v1/automacoes/protecoes  se as automações estão pausadas, os limites do dia e o modo de teste.
 * PATCH /api/v1/automacoes/protecoes  muda qualquer um deles. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  LIMITE_MAXIMO_DA_EMPRESA,
  LIMITE_MAXIMO_POR_LEAD,
  protecoesDaEmpresa,
} from "@/lib/automation/protecoes";
import { gravarProtecoes } from "@/lib/automation/protecoes-servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpoSchema = z
  .strictObject({
    pausar: z.boolean().optional(),
    limite_por_lead: z.number().int().min(1).max(LIMITE_MAXIMO_POR_LEAD).nullable().optional(),
    limite_da_empresa: z.number().int().min(1).max(LIMITE_MAXIMO_DA_EMPRESA).nullable().optional(),
    modo_de_teste: z.boolean().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return authz.response;
  try {
    const { fuso: _fuso, ...protecoes } = await protecoesDaEmpresa(
      createAdminClient(),
      authz.org.orgId,
    );
    return ok(protecoes, { requestId });
  } catch (e) {
    logger.error("[automacoes] proteções não lidas", { requestId, error: String(e) });
    return fail("internal_error", "Não foi possível ler as proteções agora.", 500, { requestId });
  }
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return authz.response;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail(
      "validation_failed",
      `Use um limite de 1 a ${LIMITE_MAXIMO_POR_LEAD} por lead e de 1 a ${LIMITE_MAXIMO_DA_EMPRESA} por dia.`,
      422,
      { requestId },
    );
  }
  const c = corpo.data;
  try {
    const protecoes = await gravarProtecoes({
      organizationId: authz.org.orgId,
      usuarioId: authz.user.id,
      requestId,
      mudancas: {
        ...(c.pausar !== undefined
          ? {
              pausadas: c.pausar
                ? {
                    em: new Date().toISOString(),
                    por: authz.user.full_name?.trim() || authz.user.email,
                  }
                : null,
            }
          : {}),
        ...(c.limite_por_lead !== undefined ? { limitePorLead: c.limite_por_lead } : {}),
        ...(c.limite_da_empresa !== undefined ? { limiteDaEmpresa: c.limite_da_empresa } : {}),
        ...(c.modo_de_teste !== undefined ? { modoDeTeste: c.modo_de_teste } : {}),
      },
    });
    return ok(protecoes, { requestId });
  } catch (e) {
    logger.error("[automacoes] proteções não gravadas", { requestId, error: String(e) });
    return fail("internal_error", "Não foi possível salvar agora. Tente de novo.", 500, {
      requestId,
    });
  }
}
