/**
 * PATCH/DELETE /api/v1/marketing/cronograma/metas/[id] — edita ou apaga uma meta (manager+).
 * O id pode ser `guia:vendas`: a meta que vem do Guia e ainda não foi guardada no cronograma. Mexer nela a
 * guarda. Trocar o alvo de uma meta do Guia a solta do valor de lá (`alvo_manual: false` volta); apagar só
 * a esconde, senão ela voltaria na próxima leitura.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  COLUNAS_DA_META,
  COLUNAS_DA_META_COM_GUIA,
  colunasDaMeta,
  edicaoDeMetaSchema,
  metaDaLinha,
  type MetaDoCronograma,
} from "@/lib/marketing/cronograma";
import { metaDoId } from "@/lib/marketing/cronograma-do-guia";
import { falta0754, guardarMetaDoGuia, lerMetasDoGuia } from "@/lib/marketing/cronograma-leitura";
import { autorizarCronograma, naoEncontrado } from "@/lib/marketing/cronograma-servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** A meta guardada desta empresa; a do Guia que ainda não existe é guardada na hora. */
async function acharMeta(
  db: SupabaseClient,
  orgId: string,
  id: string,
): Promise<MetaDoCronograma | null> {
  const chave = metaDoId(id);
  if (!chave && !z.string().uuid().safeParse(id).success) return null;
  const ler = (colunas: string) => {
    const q = db.from("marketing_cronograma_metas").select(colunas).eq("organization_id", orgId);
    return (chave ? q.eq("guia_meta", chave) : q.eq("id", id)).maybeSingle();
  };
  let r = await ler(COLUNAS_DA_META_COM_GUIA);
  if (!chave && falta0754(r.error)) r = await ler(COLUNAS_DA_META);
  if (r.error) throw r.error;
  if (r.data) return metaDaLinha(r.data as unknown as Record<string, unknown>);
  if (!chave) return null;
  const g = (await lerMetasDoGuia(createAdminClient(), orgId)).find((x) => x.guia_meta === chave);
  if (!g) return null;
  const novo = await guardarMetaDoGuia(db, orgId, g, null);
  return { ...g, id: novo, ordem: 0, alvo_manual: false, oculta: false };
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const corpo = edicaoDeMetaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success || Object.keys(corpo.data).length === 0) {
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  }
  try {
    const atual = await acharMeta(a.supabase, a.orgId, (await ctx.params).id);
    if (!atual) return naoEncontrado(a.t, a.requestId);
    const { alvo_manual, oculta, ...dados } = corpo.data;
    const doGuia = atual.guia_meta
      ? {
          ...(alvo_manual !== undefined
            ? { alvo_manual }
            : dados.valor_alvo !== undefined
              ? { alvo_manual: true }
              : {}),
          ...(oculta !== undefined ? { oculta } : {}),
        }
      : {};
    const mudancas = { ...colunasDaMeta(dados), ...doGuia };
    if (Object.keys(mudancas).length === 0) return ok({ meta: atual }, { requestId: a.requestId });
    const { data, error } = await a.supabase
      .from("marketing_cronograma_metas")
      .update(mudancas)
      .eq("id", atual.id)
      .eq("organization_id", a.orgId)
      .select(atual.guia_meta ? COLUNAS_DA_META_COM_GUIA : COLUNAS_DA_META)
      .maybeSingle();
    if (error) throw error;
    if (!data) return naoEncontrado(a.t, a.requestId);
    await audit({
      organizationId: a.orgId,
      actorUserId: a.userId,
      action: "marketing_cronograma.goal_saved",
      resourceType: "marketing_cronograma_metas",
      resourceId: atual.id,
      requestId: a.requestId,
      metadata: { campos: Object.keys(mudancas), guia_meta: atual.guia_meta ?? null },
    });
    return ok(
      { meta: metaDaLinha(data as unknown as Record<string, unknown>) },
      { requestId: a.requestId },
    );
  } catch {
    return fail("internal_error", a.t("Erro ao salvar a meta."), 500, { requestId: a.requestId });
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  try {
    const atual = await acharMeta(a.supabase, a.orgId, (await ctx.params).id);
    if (!atual) return ok({ deleted: true }, { requestId: a.requestId });
    const tabela = a.supabase.from("marketing_cronograma_metas");
    const { error } = await (atual.guia_meta ? tabela.update({ oculta: true }) : tabela.delete())
      .eq("id", atual.id)
      .eq("organization_id", a.orgId);
    if (error) throw error;
    await audit({
      organizationId: a.orgId,
      actorUserId: a.userId,
      action: "marketing_cronograma.goal_deleted",
      resourceType: "marketing_cronograma_metas",
      resourceId: atual.id,
      requestId: a.requestId,
      metadata: { escondida: !!atual.guia_meta },
    });
    return ok({ deleted: true }, { requestId: a.requestId });
  } catch {
    return fail("internal_error", a.t("Erro ao apagar a meta."), 500, { requestId: a.requestId });
  }
}
