/**
 * PUT /api/v1/admin/guia/prompts — a agência edita o texto de um prompt da Estratégia (`{ id, texto }`)
 * ou volta ao padrão (`{ id, texto: null }`). Só platform admin com escrita; vale para todas as empresas.
 */
import { randomUUID } from "node:crypto";

import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { PROMPTS, TAMANHO_DO_PROMPT } from "@/lib/guia/prompts";
import { SEM_PROMPTS } from "@/lib/guia/prompts-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpoSchema = z
  .object({
    id: z.enum(PROMPTS.map((p) => p.id) as [string, ...string[]]),
    texto: z.string().trim().min(TAMANHO_DO_PROMPT.minimo).max(TAMANHO_DO_PROMPT.maximo).nullable(),
  })
  .strict();

export async function PUT(req: Request): Promise<Response> {
  const requestId = randomUUID();
  let userId: string;
  try {
    userId = (await requirePlatformAdminEscrita()).user.id;
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { id, texto } = corpo.data;

  const tabela = createAdminClient().from("plataforma_guia_prompts");
  const { error } =
    texto === null
      ? await tabela.delete().eq("id", id)
      : await tabela.upsert(
          { id, texto, updated_by: userId, updated_at: new Date().toISOString() },
          { onConflict: "id" },
        );
  if (error) {
    if (faltaMigrationDoGuia(error))
      return fail("guia_sem_migration", SEM_PROMPTS, 503, { requestId });
    return fail("internal_error", "Não foi possível salvar o prompt.", 500, { requestId });
  }

  await audit({
    action: "guia_config.prompt_alterado",
    actorUserId: userId,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_guia_prompts",
    resourceId: userId,
    metadata: { prompt: id, acao: texto === null ? "voltou_ao_padrao" : "editado" },
  });
  return ok({ id }, { requestId });
}
