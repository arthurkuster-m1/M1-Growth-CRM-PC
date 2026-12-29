/**
 * GET  /api/v1/arrumacao?tipo=automacao|lista — pastas, categorias e onde cada item está.
 * POST /api/v1/arrumacao — uma ação de arrumar (`acaoSchema`). Gerente em diante.
 */
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { acaoSchema, TIPOS_ARRUMAVEIS, type TipoArrumavel } from "@/lib/arrumacao/tipos";
import { audit } from "@/lib/audit";
import { portaDasListas } from "@/lib/listas/api";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const falha = (e: unknown, requestId: string) => {
  logger.error("[arrumacao] falhou", {
    requestId,
    error: e instanceof Error ? e.message : String(e),
  });
  return fail(
    "internal_error",
    "Não foi possível arrumar agora. Se nunca funcionou, falta aplicar a atualização do banco (0747).",
    500,
    { requestId },
  );
};

export async function GET(req: NextRequest): Promise<Response> {
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  const tipo = req.nextUrl.searchParams.get("tipo") as TipoArrumavel;
  if (!TIPOS_ARRUMAVEIS.includes(tipo)) {
    return fail("validation_failed", "Tipo inválido.", 422, { requestId });
  }
  const [pastas, categorias, itens] = await Promise.all([
    db
      .from("crm_pastas")
      .select("id, nome, pai_id, posicao")
      .eq("organization_id", org)
      .eq("tipo", tipo)
      .order("posicao"),
    db.from("crm_categorias").select("id, nome").eq("organization_id", org).order("nome"),
    db
      .from("crm_itens_organizados")
      .select("item_id, pasta_id, posicao, categoria_id, campanha_id")
      .eq("organization_id", org)
      .eq("tipo", tipo)
      .limit(5000),
  ]);
  const erro = pastas.error ?? categorias.error ?? itens.error;
  if (erro) return falha(erro, requestId);
  return ok(
    { pastas: pastas.data ?? [], categorias: categorias.data ?? [], itens: itens.data ?? [] },
    { requestId },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const porta = await portaDasListas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const corpo = acaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const a = corpo.data;

  /** Só referencia o que é da empresa. */
  const daEmpresa = async (tabela: string, id: string | null | undefined) => {
    if (!id) return true;
    const r = await db.from(tabela).select("id").eq("organization_id", org).eq("id", id);
    if (r.error) throw new Error(r.error.message);
    return (r.data?.length ?? 0) > 0;
  };
  const conferir = <T extends { error: { message: string } | null }>(r: T): T => {
    if (r.error) throw new Error(r.error.message);
    return r;
  };

  try {
    let id: string | null = null;
    if (a.acao === "criar_pasta") {
      if (!(await daEmpresa("crm_pastas", a.pai_id))) {
        return fail("not_found", "Pasta não encontrada.", 404, { requestId });
      }
      const r = conferir(
        await db
          .from("crm_pastas")
          .insert({ organization_id: org, tipo: a.tipo, nome: a.nome, pai_id: a.pai_id })
          .select("id")
          .single(),
      );
      id = r.data!.id as string;
    } else if (a.acao === "renomear_pasta") {
      conferir(
        await db
          .from("crm_pastas")
          .update({ nome: a.nome })
          .eq("organization_id", org)
          .eq("id", a.id),
      );
    } else if (a.acao === "excluir_pasta") {
      const pasta = conferir(
        await db
          .from("crm_pastas")
          .select("pai_id")
          .eq("organization_id", org)
          .eq("id", a.id)
          .maybeSingle(),
      );
      if (!pasta.data) return fail("not_found", "Pasta não encontrada.", 404, { requestId });
      // O que estava dentro sobe um nível.
      const pai = pasta.data.pai_id as string | null;
      conferir(
        await db
          .from("crm_pastas")
          .update({ pai_id: pai })
          .eq("organization_id", org)
          .eq("pai_id", a.id),
      );
      conferir(
        await db
          .from("crm_itens_organizados")
          .update({ pasta_id: pai })
          .eq("organization_id", org)
          .eq("pasta_id", a.id),
      );
      conferir(await db.from("crm_pastas").delete().eq("organization_id", org).eq("id", a.id));
    } else if (a.acao === "ordenar") {
      if (a.de === "itens") {
        conferir(
          await db.from("crm_itens_organizados").upsert(
            a.ids.map((item_id, i) => ({
              organization_id: org,
              tipo: a.tipo,
              item_id,
              posicao: i + 1,
            })),
            { onConflict: "organization_id,tipo,item_id" },
          ),
        );
      } else {
        for (const [i, pasta] of a.ids.entries()) {
          conferir(
            await db
              .from("crm_pastas")
              .update({ posicao: i + 1 })
              .eq("organization_id", org)
              .eq("id", pasta),
          );
        }
      }
    } else if (a.acao === "organizar") {
      const certos = await Promise.all([
        daEmpresa("crm_pastas", a.pasta_id),
        daEmpresa("crm_categorias", a.categoria_id),
        daEmpresa("demand_campaigns", a.campanha_id),
      ]);
      if (certos.includes(false)) return fail("not_found", "Não encontrado.", 404, { requestId });
      const { acao: _, ...linha } = a;
      conferir(
        await db
          .from("crm_itens_organizados")
          .upsert(
            { organization_id: org, ...linha },
            { onConflict: "organization_id,tipo,item_id" },
          ),
      );
    } else if (a.acao === "criar_categoria") {
      const r = await db
        .from("crm_categorias")
        .insert({ organization_id: org, nome: a.nome })
        .select("id")
        .single();
      if (r.error?.code === "23505") {
        return fail("conflict", "Essa categoria já existe.", 409, { requestId });
      }
      conferir(r);
      id = r.data!.id as string;
    } else {
      conferir(await db.from("crm_categorias").delete().eq("organization_id", org).eq("id", a.id));
    }

    await audit({
      organizationId: org,
      actorUserId: userId,
      action: "organizacao.alterada",
      resourceType: "crm_pastas",
      resourceId: id,
      requestId,
      metadata: { acao: a.acao },
    });
    return ok({ id }, { requestId });
  } catch (e) {
    return falha(e, requestId);
  }
}
