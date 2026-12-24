/** PATCH /api/v1/agencia/automacoes  pausa ou retoma as automações de um cliente, sem entrar nele. */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { autorizarAgencia, semAcessoAoCliente } from "@/lib/agencia/rota-da-agencia";
import { fail, ok } from "@/lib/api/wrappers";
import { gravarProtecoes } from "@/lib/automation/protecoes-servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const corpoSchema = z.strictObject({ cliente_id: z.string().uuid(), pausar: z.boolean() });

export async function PATCH(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Dados inválidos.", 422, { requestId: a.requestId });
  }
  const cliente = a.cliente(corpo.data.cliente_id);
  if (!cliente) return semAcessoAoCliente(a.requestId);
  try {
    const p = await gravarProtecoes({
      organizationId: cliente.id,
      usuarioId: a.user.id,
      requestId: a.requestId,
      origem: "modo_agencia",
      mudancas: {
        pausadas: corpo.data.pausar
          ? { em: new Date().toISOString(), por: a.user.full_name?.trim() || a.user.email }
          : null,
      },
    });
    return ok({ pausadas: p.pausadas !== null }, { requestId: a.requestId });
  } catch (e) {
    logger.error("[agencia] pausa das automações", { requestId: a.requestId, error: String(e) });
    return fail("internal_error", "Não foi possível mudar agora. Tente de novo.", 500, {
      requestId: a.requestId,
    });
  }
}
