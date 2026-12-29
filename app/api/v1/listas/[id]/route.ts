/**
 * GET    /api/v1/listas/[id]  quem está na lista agora (até 1.000).
 * PATCH  /api/v1/listas/[id]  muda o nome ou o filtro.
 * DELETE /api/v1/listas/[id]  apaga a lista (os clientes continuam no CRM). Gerente em diante.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { linhasDaTabela } from "@/lib/listas/dados";
import { falhaDasListas, nomeDaListaSchema, portaDasListas } from "@/lib/listas/api";
import { filtroEstaVazio, filtroSchema } from "@/lib/listas/filtro";
import { clientesDaLista, lerLista } from "@/lib/listas/servidor";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ id: string }> };

const corpoSchema = z.strictObject({
  nome: nomeDaListaSchema.optional(),
  filtro: filtroSchema.optional(),
});

const naoAchou = (requestId: string) =>
  fail("not_found", "Lista não encontrada.", 404, { requestId });

export async function GET(_req: NextRequest, ctx: Contexto): Promise<Response> {
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  const id = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!id.success) return naoAchou(requestId);
  try {
    const lista = await lerLista(db, org, id.data);
    if (!lista) return naoAchou(requestId);
    const clientes = (await clientesDaLista(db, org, lista)).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR"),
    );
    return ok(
      {
        ...lista,
        total: clientes.length,
        clientes: clientes
          .slice(0, 1000)
          .map((c) => ({ id: c.id, nome: c.nome, telefone: c.telefone })),
        linhas: await linhasDaTabela(db, org, clientes.slice(0, 200)),
      },
      { requestId },
    );
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}

export async function PATCH(req: NextRequest, ctx: Contexto): Promise<Response> {
  const porta = await portaDasListas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const id = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!id.success) return naoAchou(requestId);
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success || (!corpo.data.nome && !corpo.data.filtro)) {
    return fail("validation_failed", "Confira o nome e os filtros.", 422, { requestId });
  }
  if (corpo.data.filtro && filtroEstaVazio(corpo.data.filtro)) {
    return fail("validation_failed", "Escolha ao menos um filtro.", 422, { requestId });
  }
  try {
    const r = await db
      .from("crm_listas")
      .update(corpo.data)
      .eq("organization_id", org)
      .eq("id", id.data)
      .select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data?.length) return naoAchou(requestId);
    await audit({
      action: "lista.alterada",
      organizationId: org,
      actorUserId: userId,
      resourceType: "crm_lista",
      resourceId: id.data,
      requestId,
    });
    return ok({ id: id.data }, { requestId });
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}

export async function DELETE(_req: NextRequest, ctx: Contexto): Promise<Response> {
  const porta = await portaDasListas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const id = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!id.success) return naoAchou(requestId);
  try {
    const r = await db
      .from("crm_listas")
      .delete()
      .eq("organization_id", org)
      .eq("id", id.data)
      .select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data?.length) return naoAchou(requestId);
    await audit({
      action: "lista.excluida",
      organizationId: org,
      actorUserId: userId,
      resourceType: "crm_lista",
      resourceId: id.data,
      requestId,
    });
    return ok({ id: id.data }, { requestId });
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}
