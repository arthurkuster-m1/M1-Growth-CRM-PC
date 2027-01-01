/** PATCH/DELETE /api/v1/marketing/cronograma/itens/[id] — edita ou apaga uma barra (manager+). */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { COLUNAS_DO_ITEM, edicaoDeItemSchema, itemDaLinha } from "@/lib/marketing/cronograma";
import { lerLinhaComTarefa, mudarTarefaDaLinha } from "@/lib/marketing/cronograma-leitura";
import { autorizarCronograma, naoEncontrado } from "@/lib/marketing/cronograma-servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
const CAMPOS_DA_TAREFA = ["acao", "status", "semana_inicio", "semana_fim"] as const;
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return naoEncontrado(a.t, a.requestId);
  const corpo = edicaoDeItemSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success || Object.keys(corpo.data).length === 0) {
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  }
  const dados = corpo.data;
  const mexeNaTarefa = CAMPOS_DA_TAREFA.some((k) => dados[k] !== undefined);
  try {
    // A linha com tarefa não tem título, situação nem datas próprias: a mudança vai para a tarefa.
    const ligacao = mexeNaTarefa ? await lerLinhaComTarefa(a.supabase, a.orgId, id) : null;
    const { data, error } = await a.supabase
      .from("marketing_cronograma_itens")
      .update({
        ...dados,
        // As semanas guardadas podem estar atrás das da tarefa: vão as duas juntas.
        ...(ligacao && (dados.semana_inicio !== undefined || dados.semana_fim !== undefined)
          ? {
              semana_inicio: dados.semana_inicio ?? ligacao.item.semana_inicio,
              semana_fim: dados.semana_fim ?? ligacao.item.semana_fim,
            }
          : {}),
      })
      .eq("id", id)
      .eq("organization_id", a.orgId)
      .select(COLUNAS_DO_ITEM)
      .maybeSingle();
    if (error) throw error;
    if (!data) return naoEncontrado(a.t, a.requestId);
    const item = itemDaLinha(data as Record<string, unknown>);
    if (ligacao) await mudarTarefaDaLinha(a.supabase, a.orgId, ligacao, dados);
    await audit({
      organizationId: a.orgId,
      actorUserId: a.userId,
      action: "marketing_cronograma.item_saved",
      resourceType: "marketing_cronograma_itens",
      resourceId: id,
      requestId: a.requestId,
      metadata: { campos: Object.keys(dados), tarefa: ligacao?.tarefa.id ?? null },
    });
    return ok({ item }, { requestId: a.requestId });
  } catch {
    return fail("internal_error", a.t("Erro ao salvar o item."), 500, { requestId: a.requestId });
  }
}

/**
 * Apaga a linha. A tarefa continua em Tarefas; `?com_tarefa=1` leva as duas (o Ctrl+Z de uma ação que
 * acabou de ser criada, que nasce com a tarefa dela).
 */
export async function DELETE(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return naoEncontrado(a.t, a.requestId);
  const comTarefa = req.nextUrl.searchParams.get("com_tarefa") === "1";
  const { data: linha } = comTarefa
    ? await a.supabase
        .from("marketing_cronograma_itens")
        .select("task_id")
        .eq("id", id)
        .eq("organization_id", a.orgId)
        .maybeSingle()
    : { data: null };
  const { error } = await a.supabase
    .from("marketing_cronograma_itens")
    .delete()
    .eq("id", id)
    .eq("organization_id", a.orgId);
  if (error)
    return fail("internal_error", a.t("Erro ao apagar o item."), 500, { requestId: a.requestId });
  const taskId = (linha as { task_id: string | null } | null)?.task_id ?? null;
  if (taskId)
    await a.supabase.from("crm_tasks").delete().eq("id", taskId).eq("organization_id", a.orgId);
  await audit({
    organizationId: a.orgId,
    actorUserId: a.userId,
    action: "marketing_cronograma.item_deleted",
    resourceType: "marketing_cronograma_itens",
    resourceId: id,
    requestId: a.requestId,
    metadata: { tarefa_apagada: taskId },
  });
  return ok({ deleted: true }, { requestId: a.requestId });
}
