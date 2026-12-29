/**
 * A agenda de uma landing page, no endereço do webhook dela.
 *
 * GET devolve os horários que a página mostra; POST marca um deles para o lead que a página já enviou
 * (`external_id`). Sem login: quem chama é a função do servidor da página, que guarda o endereço. O
 * limite é pelo endereço, e não por IP, porque todos os visitantes chegam pelo mesmo servidor.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import { fail, ok } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import {
  agendaPublicada,
  marcarPelaLandingPage,
  paginaDoToken,
  type RecusaDaLandingPage,
} from "@/lib/marketing/agenda-da-pagina-servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ token: string }> };

const pedidoSchema = z.object({
  external_id: z.string().trim().min(8).max(200),
  inicio: z.string().datetime({ offset: true }),
  telefone: z.string().trim().max(40).optional(),
});
const RECUSAS: Record<RecusaDaLandingPage, { http: number; texto: string }> = {
  horario_ocupado: { http: 409, texto: "Este horário não está mais livre. Escolha outro." },
  lead_nao_encontrado: { http: 422, texto: "Envie os dados da pessoa antes de marcar." },
  fale_com_a_empresa: { http: 422, texto: "Não foi possível marcar por aqui." },
};
const tokenValido = (t: string) => /^[\w-]{8,200}$/.test(t);

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const requestId = randomUUID();
  const { token } = await ctx.params;
  if (!tokenValido(token)) return fail("not_found", "Agenda não encontrada.", 404, { requestId });
  if (!(await checkRateLimit(`lp-agenda-ver:${token}`, 300, 60)).allowed)
    return fail("rate_limited", "Muitos acessos seguidos. Espere um minuto.", 429, { requestId });
  const admin = createAdminClient();
  try {
    const pagina = await paginaDoToken(admin, token);
    const agenda = pagina && (await agendaPublicada(admin, pagina));
    if (!agenda) return fail("not_found", "Agenda não encontrada.", 404, { requestId });
    const { nome, minutos } = agenda.servico;
    return ok({ fuso: agenda.fuso, reuniao: { nome, minutos }, dias: agenda.dias }, { requestId });
  } catch (erro) {
    return falhou(erro, requestId);
  }
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  const requestId = randomUUID();
  const { token } = await ctx.params;
  if (!tokenValido(token)) return fail("not_found", "Agenda não encontrada.", 404, { requestId });
  if (Number(req.headers.get("content-length") ?? 0) > 8_192)
    return fail("payload_too_large", "Pedido grande demais.", 413, { requestId });
  const corpo = pedidoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success)
    return fail("validation_failed", "Confira os dados e tente de novo.", 422, { requestId });
  const limites = await Promise.all([
    checkRateLimit(`lp-agenda-marcar:${token}`, 120, 3600),
    checkRateLimit(`lp-agenda-lead:${token}:${corpo.data.external_id}`, 10, 600),
  ]);
  if (!limites.every((l) => l.allowed))
    return fail("rate_limited", "Muitos pedidos seguidos. Tente daqui a pouco.", 429, {
      requestId,
    });
  const admin = createAdminClient();
  try {
    const pagina = await paginaDoToken(admin, token);
    if (!pagina) return fail("not_found", "Agenda não encontrada.", 404, { requestId });
    // A auditoria (`agenda.appointment_created`) sai de quem grava o compromisso.
    const r = await marcarPelaLandingPage(admin, pagina, corpo.data, requestId);
    if (r.ok) return ok(r.agendamento, { requestId, status: 201 });
    const recusa = RECUSAS[r.motivo];
    return fail(r.motivo, recusa.texto, recusa.http, { requestId });
  } catch (erro) {
    return falhou(erro, requestId);
  }
}

/** O motivo fica no registro do servidor: para a página nunca sai texto do banco. */
function falhou(erro: unknown, requestId: string): Response {
  logger.error("[agenda] a agenda da landing page falhou", {
    request_id: requestId,
    detalhe: erro instanceof Error ? erro.message : String(erro),
  });
  return fail("internal_error", "Não deu certo agora. Tente de novo em instantes.", 500, {
    requestId,
  });
}
