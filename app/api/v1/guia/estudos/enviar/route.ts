/**
 * POST /api/v1/guia/estudos/enviar — coloca o texto de um estudo como RASCUNHO da página da
 * Estratégia correspondente (funil, persona, concorrência). Nunca publica. Se a página já tem
 * rascunho, só substitui com `substituir: true`. Org da org ativa, nunca do corpo.
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { IDS_DOS_ESTUDOS } from "@/lib/guia/estudos";
import { enviarEstudoParaPagina } from "@/lib/guia/estudos-guardado";
import { autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z
  .object({ estudo: z.enum(IDS_DOS_ESTUDOS), substituir: z.boolean().default(false) })
  .strict();

export async function POST(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;

  const r = await enviarEstudoParaPagina(supabase, { orgId, userId, ...corpo.dados });
  if (!r.ok) {
    const resposta = {
      sem_pagina: ["Este estudo não tem página na Estratégia.", 422],
      sem_texto: ["Escreva ou gere o estudo antes de enviar.", 422],
      rascunho_existente: ["A página já tem um rascunho.", 409],
      erro: ["Não foi possível enviar para a página.", 500],
    } as const;
    const [msg, status] = resposta[r.motivo];
    return fail(r.motivo, msg, status, { requestId });
  }
  await audit({
    organizationId: orgId,
    actorUserId: userId,
    action: "guia.estudo_enviado_pagina",
    resourceType: "marketing_pages",
    resourceId: orgId,
    requestId,
    metadata: { estudo: corpo.dados.estudo, pagina: r.pagina },
  });
  return ok({ pagina: r.pagina }, { requestId });
}
