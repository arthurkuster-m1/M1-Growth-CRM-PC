/** POST /api/v1/marketing/cronograma/itens — nova barra do cronograma geral (manager+). */
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { COLUNAS_DO_ITEM, itemDaLinha, itemSchema } from "@/lib/marketing/cronograma";
import { criarTarefaDaLinha } from "@/lib/marketing/cronograma-leitura";
import { autorizarCronograma } from "@/lib/marketing/cronograma-servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const corpo = itemSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success)
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  const { guia_acao_id, task_id, ...dados } = corpo.data;
  // Só ao desfazer um apagar a linha volta ligada, e só a uma tarefa desta empresa.
  const { data: tarefa } = task_id
    ? await a.supabase
        .from("crm_tasks")
        .select("id")
        .eq("id", task_id)
        .eq("organization_id", a.orgId)
        .maybeSingle()
    : { data: null };
  const { data, error } = await a.supabase
    .from("marketing_cronograma_itens")
    .insert({
      organization_id: a.orgId,
      ...dados,
      ...(guia_acao_id ? { guia_acao_id } : {}),
      ...(tarefa ? { task_id } : {}),
    })
    .select(COLUNAS_DO_ITEM)
    .single();
  if (error || !data)
    return fail("internal_error", a.t("Erro ao salvar o item."), 500, { requestId: a.requestId });
  const item = {
    ...itemDaLinha(data as Record<string, unknown>),
    guia_acao_id: guia_acao_id ?? null,
    task_id: tarefa ? task_id! : null,
  };
  // A ação nova já nasce em Tarefas. Sem a 0754 (ou se falhar), ela vale sozinha e a ficha oferece criar.
  if (!item.task_id) {
    const { data: cfg } = await a.supabase
      .from("marketing_cronograma_config")
      .select("data_inicio")
      .eq("organization_id", a.orgId)
      .maybeSingle();
    item.task_id = await criarTarefaDaLinha(a.supabase, {
      orgId: a.orgId,
      userId: a.userId,
      item,
      dataInicio: (cfg as { data_inicio: string | null } | null)?.data_inicio ?? null,
    }).catch(() => null);
  }
  await audit({
    organizationId: a.orgId,
    actorUserId: a.userId,
    action: "marketing_cronograma.item_saved",
    resourceType: "marketing_cronograma_itens",
    resourceId: item.id,
    requestId: a.requestId,
    metadata: { criada: true, com_tarefa: item.task_id !== null },
  });
  return ok({ item }, { requestId: a.requestId, status: 201 });
}
