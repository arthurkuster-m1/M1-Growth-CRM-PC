/**
 * PUT /api/v1/guia/trilha/ordem — guarda a ordem que a pessoa deu às tarefas de uma área da trilha ou
 * de uma semana do Caminho: `{ acoes: ["F1.ON.03", "F1.ON.01"] }`, a lista inteira na ordem nova. A org
 * vem da org ativa. Manager+, com a guarda do modo somente leitura do suporte e rastro
 * (`guia.trilha_reordenada`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { ID_DE_ACAO } from "@/lib/guia/ajustes-da-tarefa";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { SEM_ORDEM, autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import { gravarOrdemDaTrilha } from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({
  acoes: z
    .array(z.string().regex(ID_DE_ACAO))
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, { message: "Tarefa repetida." }),
});

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { acoes } = corpo.dados;

  try {
    await gravarOrdemDaTrilha(supabase, orgId, userId, acoes);
  } catch (e) {
    if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
      return fail("guia_sem_migration", SEM_ORDEM, 503, { requestId });
    return fail("internal_error", "Não foi possível guardar a ordem.", 500, { requestId });
  }
  await audit({
    organizationId: orgId,
    actorUserId: userId,
    action: "guia.trilha_reordenada",
    resourceType: "guia_trilha_ordem",
    resourceId: orgId,
    requestId,
    metadata: { acoes },
  });
  return ok({ acoes }, { requestId });
}
