import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { marcacaoPublicaSchema } from "@/lib/agenda/pagina-publica";
import {
  consultaPermitida,
  empresaDaPagina,
  marcarPelaPagina,
  type RecusaDaMarcacao,
} from "@/lib/agenda/pagina-publica-servidor";
import { chaveDaRequisicao } from "@/lib/api/idempotency";
import { fail, ok } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const RECUSAS: Record<RecusaDaMarcacao, { http: number; texto: string }> = {
  muitos_pedidos: {
    http: 429,
    texto: "Muitos pedidos seguidos. Espere alguns minutos e tente de novo.",
  },
  horario_ocupado: { http: 409, texto: "Este horário não está mais livre. Escolha outro." },
  fale_com_a_empresa: {
    http: 422,
    texto: "Não foi possível marcar por aqui. Fale direto com a empresa.",
  },
};

/**
 * POST — o cliente marca um horário pela página pública, sem login. Não há cookie nem sessão em jogo:
 * o que segura abuso é o limite por pedido, por WhatsApp e por empresa. A auditoria sai dos handlers
 * de contato e de agendamento.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  if (!(await consultaPermitida(req.headers)))
    return fail("rate_limited", RECUSAS.muitos_pedidos.texto, 429, { requestId });
  if (Number(req.headers.get("content-length") ?? 0) > 8_192)
    return fail("payload_too_large", "Pedido grande demais.", 413, { requestId });
  const admin = createAdminClient();
  const empresa = await empresaDaPagina(admin, (await params).slug);
  if (!empresa) return fail("not_found", "Página não encontrada.", 404, { requestId });

  const corpo = marcacaoPublicaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    const doCliente = corpo.error.issues.find((i) =>
      ["nome", "telefone"].includes(String(i.path[0])),
    );
    const semValor = doCliente?.code === "invalid_type";
    return fail(
      "validation_failed",
      doCliente && !semValor ? doCliente.message : "Confira os dados e tente de novo.",
      422,
      { requestId },
    );
  }
  if (corpo.data.site)
    return fail("fale_com_a_empresa", RECUSAS.fale_com_a_empresa.texto, 422, { requestId });

  const chave = z.string().min(8).max(100).safeParse(chaveDaRequisicao(req));
  try {
    const r = await marcarPelaPagina(admin, empresa, corpo.data, {
      headers: req.headers,
      requestId,
      chave: chave.success ? chave.data : null,
    });
    if (r.ok) return ok(r.marcacao, { requestId, status: 201 });
    return fail(r.motivo, RECUSAS[r.motivo].texto, RECUSAS[r.motivo].http, { requestId });
  } catch (erro) {
    // O motivo fica no registro do servidor: para quem marca, nunca sai texto do banco.
    logger.error("[agenda] a marcação pela página pública falhou", {
      organization_id: empresa.id,
      request_id: requestId,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return fail("internal_error", "Não deu certo agora. Tente de novo em instantes.", 500, {
      requestId,
    });
  }
}
