/**
 * /api/v1/guia/cronograma-rascunho — o rascunho do cronograma de marketing proposto pelo Guia.
 *   GET     lê o rascunho (só a agência; o cliente nunca vê).
 *   POST    {acao:"gerar"}   gera o rascunho a partir da trilha (troca o anterior).
 *           {acao:"aprovar"} leva as barras ao cronograma real (o cliente passa a ver).
 *   DELETE  {acaoId?}        tira uma barra, ou o rascunho inteiro.
 * Org da org ativa, nunca do corpo. Manager+, guarda do modo somente leitura, audit.
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  aprovarRascunho,
  descartarRascunho,
  gerarRascunho,
  lerRascunho,
} from "@/lib/guia/cronograma-rascunho-guardado";
import {
  SEM_RASCUNHO_DO_CRONOGRAMA,
  autorizarGuia,
  comTrilhaDaEmpresa,
  lerCorpo,
} from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const postSchema = z.object({ acao: z.enum(["gerar", "aprovar"]) }).strict();
const deleteSchema = z.object({ acaoId: z.string().min(1).max(20).optional() }).strict();

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    try {
      return ok(await lerRascunho(a.supabase, a.orgId), { requestId: a.requestId });
    } catch {
      return fail("internal_error", "Não foi possível ler o rascunho.", 500, {
        requestId: a.requestId,
      });
    }
  });
}

export async function POST(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, postSchema, requestId);
    if (!corpo.ok) return corpo.response;

    try {
      if (corpo.dados.acao === "gerar") {
        const r = await gerarRascunho(supabase, { orgId, userId });
        if (!r.ok) {
          return r.motivo === "sem_migration"
            ? fail("guia_sem_migration", SEM_RASCUNHO_DO_CRONOGRAMA, 503, { requestId })
            : fail("internal_error", "Não foi possível gerar o rascunho.", 500, { requestId });
        }
        await audit({
          organizationId: orgId,
          actorUserId: userId,
          action: "guia.cronograma_rascunho_gerado",
          resourceType: "guia_cronograma_rascunho",
          resourceId: orgId,
          requestId,
          metadata: { total: r.total },
        });
        return ok({ total: r.total }, { requestId });
      }
      const r = await aprovarRascunho(supabase, { orgId, userId });
      if (!r.ok) {
        return r.motivo === "vazio"
          ? fail("rascunho_vazio", "Não há rascunho para aprovar.", 409, { requestId })
          : fail("internal_error", "Não foi possível levar o rascunho ao cronograma.", 500, {
              requestId,
            });
      }
      await audit({
        organizationId: orgId,
        actorUserId: userId,
        action: "guia.cronograma_rascunho_aprovado",
        resourceType: "marketing_cronograma_itens",
        resourceId: orgId,
        requestId,
        metadata: { criados: r.criados },
      });
      return ok({ criados: r.criados }, { requestId });
    } catch {
      return fail("internal_error", "Não foi possível concluir.", 500, { requestId });
    }
  });
}

export async function DELETE(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, deleteSchema, requestId);
    if (!corpo.ok) return corpo.response;
    const feito = await descartarRascunho(supabase, { orgId, acaoId: corpo.dados.acaoId });
    if (!feito) return fail("internal_error", "Não foi possível descartar.", 500, { requestId });
    await audit({
      organizationId: orgId,
      actorUserId: userId,
      action: "guia.cronograma_rascunho_descartado",
      resourceType: "guia_cronograma_rascunho",
      resourceId: orgId,
      requestId,
      metadata: { acaoId: corpo.dados.acaoId ?? null },
    });
    return ok({ descartado: true }, { requestId });
  });
}
