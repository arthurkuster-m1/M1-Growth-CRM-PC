/**
 * GET  /api/v1/listas  as listas de clientes com quantas pessoas cada uma tem agora.
 * POST /api/v1/listas  cria uma lista (manual, já com contatos, ou por filtro). Gerente em diante.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  adicionarNaLista,
  contatosSchema,
  falhaDasListas,
  nomeDaListaSchema,
  portaDasListas,
} from "@/lib/listas/api";
import { filtroEstaVazio, filtroSchema, passaNoFiltro } from "@/lib/listas/filtro";
import { comCampanhas, lerClientes, type ClienteDaLista } from "@/lib/listas/servidor";

export const dynamic = "force-dynamic";

const corpoSchema = z.discriminatedUnion("tipo", [
  z.strictObject({
    tipo: z.literal("manual"),
    nome: nomeDaListaSchema,
    contact_ids: contatosSchema.optional(),
  }),
  z.strictObject({ tipo: z.literal("filtro"), nome: nomeDaListaSchema, filtro: filtroSchema }),
]);

export async function GET(): Promise<Response> {
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  try {
    const listas = await db
      .from("crm_listas")
      .select("id, nome, tipo, filtro")
      .eq("organization_id", org)
      .order("nome");
    if (listas.error) throw new Error(listas.error.message);
    const agora = new Date();
    let clientes: ClienteDaLista[] | null = null;
    const saida = [];
    for (const l of listas.data ?? []) {
      const filtro = filtroSchema.parse(l.filtro ?? {});
      let total = 0;
      if (l.tipo === "manual") {
        const r = await db
          .from("crm_listas_contatos")
          .select("contact_id", { count: "exact", head: true })
          .eq("organization_id", org)
          .eq("lista_id", l.id);
        if (r.error) throw new Error(r.error.message);
        total = r.count ?? 0;
      } else {
        clientes ??= await comCampanhas(
          db,
          org,
          await lerClientes(db, org, agora),
          (listas.data ?? []).map((x) => filtroSchema.parse(x.filtro ?? {})),
        );
        total = clientes.filter((c) => passaNoFiltro(c, filtro, agora)).length;
      }
      saida.push({ id: l.id, nome: l.nome, tipo: l.tipo, filtro, total });
    }
    return ok(saida, { requestId });
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const porta = await portaDasListas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Dê um nome à lista.", 422, { requestId });
  }
  const c = corpo.data;
  if (c.tipo === "filtro" && filtroEstaVazio(c.filtro)) {
    return fail("validation_failed", "Escolha ao menos um filtro.", 422, { requestId });
  }
  try {
    const nova = await db
      .from("crm_listas")
      .insert({
        organization_id: org,
        nome: c.nome,
        tipo: c.tipo,
        filtro: c.tipo === "filtro" ? c.filtro : {},
        created_by: userId,
      })
      .select("id")
      .single();
    if (nova.error) throw new Error(nova.error.message);
    const id = nova.data.id as string;
    const adicionados =
      c.tipo === "manual" && c.contact_ids ? await adicionarNaLista(db, org, id, c.contact_ids) : 0;
    await audit({
      action: "lista.criada",
      organizationId: org,
      actorUserId: userId,
      resourceType: "crm_lista",
      resourceId: id,
      metadata: { tipo: c.tipo, adicionados },
      requestId,
    });
    return ok({ id, adicionados }, { status: 201, requestId });
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}
