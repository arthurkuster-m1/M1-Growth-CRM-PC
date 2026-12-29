/**
 * O webhook de uma landing page (o mesmo objeto de Conexões › Webhooks), visto da ficha dela. Manager+.
 *
 * POST  — cria, se a página ainda não tem um, já com a campanha e o funil escolhidos.
 * PATCH — troca a campanha, o funil e a etapa dos leads, ou liga e desliga.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { respostaDeRecusa } from "@/lib/api/recusa";
import { fail, ok } from "@/lib/api/wrappers";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { autorizarCampanhas } from "@/lib/marketing/campanhas-servidor";
import {
  configurarEntrada,
  escolhaDaEntradaSchema,
  ligarPaginaAoCrm,
  type ResultadoDaLigacao,
} from "@/lib/marketing/entrada-da-pagina";
import {
  dadosInvalidosDaPagina,
  paginaNaoEncontrada,
} from "@/lib/marketing/landing-pages-servidor";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const RECUSAS: Record<Exclude<ResultadoDaLigacao, "ligada" | "sem_pagina">, [number, string]> = {
  sem_funil: [422, "Crie um funil com uma etapa aberta primeiro: é nele que os leads nascem."],
  sem_campanha: [404, "Campanha não encontrada."],
  sem_webhook: [409, "Esta página ainda não tem webhook. Crie um primeiro."],
  falhou: [500, "Não foi possível ligar a página ao CRM."],
};

async function responder(
  req: NextRequest,
  ctx: Ctx,
  fazer: typeof configurarEntrada,
  status: 200 | 201,
): Promise<Response> {
  const a = await autorizarCampanhas("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return paginaNaoEncontrada(a);
  const corpo = escolhaDaEntradaSchema.safeParse(await req.json().catch(() => ({})));
  if (!corpo.success) return dadosInvalidosDaPagina(a);
  try {
    // A auditoria (`webhook.source_created` e `_updated`) sai de quem grava a fonte.
    const r = await fazer(
      a.supabase,
      { organizationId: a.orgId, userId: a.userId, requestId: a.requestId, paginaId: id },
      corpo.data,
    );
    if (r === "ligada") return ok({ ligada: true }, { requestId: a.requestId, status });
    if (r === "sem_pagina") return paginaNaoEncontrada(a);
    const [http, texto] = RECUSAS[r];
    const codigo = { 404: "not_found", 409: "conflict", 422: "validation_failed" }[http];
    return fail(codigo ?? "internal_error", a.t(texto), http, { requestId: a.requestId });
  } catch (err) {
    return respostaDeRecusa(err, a.requestId);
  }
}

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  return negado ?? responder(req, ctx, ligarPaginaAoCrm, 201);
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  return negado ?? responder(req, ctx, configurarEntrada, 200);
}
