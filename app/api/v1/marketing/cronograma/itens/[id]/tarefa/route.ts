/** POST /api/v1/marketing/cronograma/itens/[id]/tarefa — cria em Tarefas a tarefa desta linha (manager+). */
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { garantirTarefaDaLinha } from "@/lib/guia/cronograma-do-plano-guardado";
import { comTrilhaDaEmpresa } from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { autorizarCronograma, naoEncontrado } from "@/lib/marketing/cronograma-servidor";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    try {
      const taskId = await garantirTarefaDaLinha(a.supabase, {
        orgId: a.orgId,
        userId: a.userId,
        itemId: id,
      });
      if (!taskId) return naoEncontrado(a.t, a.requestId);
      await audit({
        organizationId: a.orgId,
        actorUserId: a.userId,
        action: "marketing_cronograma.task_added",
        resourceType: "crm_tasks",
        resourceId: taskId,
        requestId: a.requestId,
        metadata: { item_id: id },
      });
      return ok({ task_id: taskId }, { requestId: a.requestId, status: 201 });
    } catch {
      return fail("internal_error", "Não foi possível criar a tarefa.", 500, {
        requestId: a.requestId,
      });
    }
  });
}
