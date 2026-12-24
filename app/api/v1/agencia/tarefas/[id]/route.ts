/**
 * PATCH  /api/v1/agencia/tarefas/[id]               muda uma tarefa de um cliente, sem entrar nele.
 * DELETE /api/v1/agencia/tarefas/[id]?cliente=uuid  apaga.
 *
 * O cliente vem no pedido e é reconferido: a escrita leva `organization_id` junto, então um id de tarefa de outro
 * cliente não casa linha nenhuma e responde 404.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { autorizarAgencia, semAcessoAoCliente } from "@/lib/agencia/rota-da-agencia";
import { COLUNAS_DA_TAREFA, edicaoDaTarefaDaAgenciaSchema } from "@/lib/agencia/tarefas-schema";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createClient } from "@/lib/supabase/server";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";
import { comNomeDoCliente } from "@/lib/tarefas/cliente-da-tarefa";
import type { Tarefa } from "@/lib/tarefas/tipos";

export const dynamic = "force-dynamic";

interface Contexto {
  params: Promise<{ id: string }>;
}

const naoAchei = (requestId: string) =>
  fail("not_found", "Tarefa não encontrada.", 404, { requestId });

export async function PATCH(req: NextRequest, ctx: Contexto): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return naoAchei(a.requestId);
  const corpo = edicaoDaTarefaDaAgenciaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Dados inválidos.", 422, { requestId: a.requestId });
  }
  const cliente = a.cliente(corpo.data.cliente_id);
  if (!cliente) return semAcessoAoCliente(a.requestId);

  const supabase = await createClient();
  const { data: antes } = await supabase
    .from("crm_tasks")
    .select("status")
    .eq("id", id)
    .eq("organization_id", cliente.id)
    .maybeSingle();
  if (!antes) return naoAchei(a.requestId);
  const { data, error } = await supabase
    .from("crm_tasks")
    .update(corpo.data.mudancas)
    .eq("id", id)
    .eq("organization_id", cliente.id)
    .select(COLUNAS_DA_TAREFA)
    .single();
  if (error) {
    return error.code === "PGRST116"
      ? naoAchei(a.requestId)
      : fail("internal_error", "Erro ao salvar a tarefa.", 500, { requestId: a.requestId });
  }
  const tarefa = comNomeDoCliente(data as unknown as Record<string, unknown>) as unknown as Tarefa;
  await audit({
    organizationId: cliente.id,
    actorUserId: a.user.id,
    action: "crm_task.updated",
    resourceType: "crm_tasks",
    resourceId: tarefa.id,
    requestId: a.requestId,
    metadata: { campos: Object.keys(corpo.data.mudancas), origem: "modo_agencia" },
  });
  if (tarefa.status === "done" && antes.status !== "done") {
    await registraAtividadeDaTarefa(supabase, {
      organizationId: cliente.id,
      tarefa,
      tipo: "task_completed",
      actor: { type: "user", id: a.user.id },
    });
  }
  return ok({ tarefa }, { requestId: a.requestId });
}

export async function DELETE(req: NextRequest, ctx: Contexto): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return naoAchei(a.requestId);
  const cliente = a.cliente(new URL(req.url).searchParams.get("cliente"));
  if (!cliente) return semAcessoAoCliente(a.requestId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_tasks")
    .delete()
    .eq("id", id)
    .eq("organization_id", cliente.id)
    .select("id");
  if (error) {
    return fail("internal_error", "Erro ao apagar a tarefa.", 500, { requestId: a.requestId });
  }
  if (!data?.length) return naoAchei(a.requestId);
  await audit({
    organizationId: cliente.id,
    actorUserId: a.user.id,
    action: "crm_task.deleted",
    resourceType: "crm_tasks",
    resourceId: id,
    requestId: a.requestId,
    metadata: { origem: "modo_agencia" },
  });
  return ok({ deleted: true }, { requestId: a.requestId });
}
