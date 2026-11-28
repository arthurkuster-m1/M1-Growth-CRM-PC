/**
 * PUT /api/v1/guia/trilha/exigida — liga ou desliga a trava do app até as perguntas iniciais serem
 * respondidas: `{ exigida: true }`. Não mexe nas respostas. A org vem da org ativa, nunca do corpo.
 * Manager+, com a guarda do modo somente leitura do suporte antes do efeito, e deixa rastro
 * (`guia.trava_alterada`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { SEM_TRILHA, autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({ exigida: z.boolean() }).strict();

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;

  // Só `exigida` (e quem mexeu): um upsert sem `respostas` preserva as respostas de uma linha que já existe.
  const { error } = await supabase.from("guia_onboarding").upsert(
    {
      organization_id: orgId,
      exigida: corpo.dados.exigida,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );
  if (error) {
    if (faltaMigrationDoGuia(error))
      return fail("guia_sem_migration", SEM_TRILHA, 503, { requestId });
    return fail("internal_error", "Não foi possível alterar a trava.", 500, { requestId });
  }

  await audit({
    organizationId: orgId,
    actorUserId: userId,
    action: "guia.trava_alterada",
    resourceType: "guia_onboarding",
    resourceId: orgId,
    requestId,
    metadata: { exigida: corpo.dados.exigida },
  });
  return ok({ exigida: corpo.dados.exigida }, { requestId });
}
