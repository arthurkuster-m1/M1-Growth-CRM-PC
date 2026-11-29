/**
 * GET  /api/v1/guia/trilha/raio-x — o Raio-X do cliente: os 13 campos montados das respostas da
 *      Fase 0, com o que foi corrigido à mão. Só leitura (manager+).
 * PUT  /api/v1/guia/trilha/raio-x — corrige à mão um campo (`{ campo, texto }`) ou devolve ao texto
 *      automático (`{ campo, texto: null }`). A org vem da org ativa, nunca do corpo. Manager+, com a
 *      guarda do modo somente leitura do suporte, rastro em `audit()` (`guia.raio_x_alterado`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { CHAVES_DO_RAIO_X, raioXDasRespostas } from "@/lib/guia/raio-x";
import { SEM_RAIO_X, autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import { lerRaioXEditado, lerTrilhaGuardada } from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z
  .object({
    campo: z.enum(CHAVES_DO_RAIO_X as unknown as [string, ...string[]]),
    texto: z.string().trim().min(1).max(4000).nullable(),
  })
  .strict();

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a;
  try {
    const [trilha, editado] = await Promise.all([
      lerTrilhaGuardada(supabase, orgId),
      lerRaioXEditado(supabase, orgId),
    ]);
    return ok(
      {
        disponivel: editado.disponivel,
        campos: raioXDasRespostas(trilha.respostas, editado.editados),
      },
      { requestId },
    );
  } catch {
    return fail("internal_error", "Não foi possível ler o Raio-X.", 500, { requestId });
  }
}

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { campo, texto } = corpo.dados;

  const { error } =
    texto === null
      ? await supabase
          .from("guia_raio_x_campos")
          .delete()
          .eq("organization_id", orgId)
          .eq("campo", campo)
      : await supabase.from("guia_raio_x_campos").upsert(
          {
            organization_id: orgId,
            campo,
            texto,
            editado_por: userId,
            editado_em: new Date().toISOString(),
          },
          { onConflict: "organization_id,campo" },
        );
  if (error) {
    if (faltaMigrationDoGuia(error))
      return fail("guia_sem_migration", SEM_RAIO_X, 503, { requestId });
    return fail("internal_error", "Não foi possível salvar o campo.", 500, { requestId });
  }

  await audit({
    organizationId: orgId,
    actorUserId: userId,
    action: "guia.raio_x_alterado",
    resourceType: "guia_raio_x_campos",
    resourceId: orgId,
    requestId,
    metadata: { campo, acao: texto === null ? "voltou_ao_automatico" : "editado" },
  });
  return ok({ campo }, { requestId });
}
