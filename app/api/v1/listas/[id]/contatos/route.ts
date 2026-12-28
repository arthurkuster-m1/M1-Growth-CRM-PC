/**
 * POST   /api/v1/listas/[id]/contatos  põe clientes numa lista manual.
 * DELETE /api/v1/listas/[id]/contatos  tira clientes dela. Gerente em diante.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { adicionarNaLista, contatosSchema, falhaDasListas, portaDasListas } from "@/lib/listas/api";
import { lerLista } from "@/lib/listas/servidor";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ id: string }> };

const corpoSchema = z.strictObject({ contact_ids: contatosSchema });

async function preparar(req: NextRequest, ctx: Contexto) {
  const porta = await portaDasListas(true);
  if (!porta.ok) return porta;
  const { db, org, requestId } = porta;
  const id = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!id.success || !corpo.success) {
    return {
      ok: false as const,
      response: fail("validation_failed", "Escolha os clientes (até 2.000 por vez).", 422, {
        requestId,
      }),
    };
  }
  try {
    const lista = await lerLista(db, org, id.data);
    if (!lista || lista.tipo !== "manual") {
      return {
        ok: false as const,
        response: fail("not_found", "Lista manual não encontrada.", 404, { requestId }),
      };
    }
  } catch (e) {
    return { ok: false as const, response: falhaDasListas(e, requestId) };
  }
  return { ...porta, listaId: id.data, ids: corpo.data.contact_ids };
}

export async function POST(req: NextRequest, ctx: Contexto): Promise<Response> {
  const p = await preparar(req, ctx);
  if (!p.ok) return p.response;
  try {
    const adicionados = await adicionarNaLista(p.db, p.org, p.listaId, p.ids);
    await audit({
      action: "lista.contatos_adicionados",
      organizationId: p.org,
      actorUserId: p.userId,
      resourceType: "crm_lista",
      resourceId: p.listaId,
      metadata: { adicionados },
      requestId: p.requestId,
    });
    return ok({ adicionados }, { requestId: p.requestId });
  } catch (e) {
    return falhaDasListas(e, p.requestId);
  }
}

export async function DELETE(req: NextRequest, ctx: Contexto): Promise<Response> {
  const p = await preparar(req, ctx);
  if (!p.ok) return p.response;
  try {
    for (let i = 0; i < p.ids.length; i += 100) {
      const r = await p.db
        .from("crm_listas_contatos")
        .delete()
        .eq("organization_id", p.org)
        .eq("lista_id", p.listaId)
        .in("contact_id", p.ids.slice(i, i + 100));
      if (r.error) throw new Error(r.error.message);
    }
    await audit({
      action: "lista.contatos_removidos",
      organizationId: p.org,
      actorUserId: p.userId,
      resourceType: "crm_lista",
      resourceId: p.listaId,
      metadata: { removidos: p.ids.length },
      requestId: p.requestId,
    });
    return ok({ removidos: p.ids.length }, { requestId: p.requestId });
  } catch (e) {
    return falhaDasListas(e, p.requestId);
  }
}
