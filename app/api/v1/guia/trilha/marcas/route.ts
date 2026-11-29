/**
 * PUT /api/v1/guia/trilha/marcas — marca ou desmarca à mão uma ação (ou configuração) da trilha:
 * `{ itemId: "F1.ON.01", feito: true }`. O id precisa existir no catálogo. A org vem da org ativa.
 * Manager+, com a guarda do modo somente leitura do suporte, e deixa rastro (`guia.trilha_marcada`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { SEM_TRILHA, autorizarGuia, comTrilhaDaEmpresa, lerCorpo } from "@/lib/guia/servidor";
import { itemDaTrilhaExiste } from "@/lib/guia/trilha";
import { marcarItem } from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({
  itemId: z.string().regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}(\.c[0-9]{1,2})?$/),
  feito: z.boolean(),
});

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, corpoSchema, requestId);
    if (!corpo.ok) return corpo.response;
    const { itemId, feito } = corpo.dados;
    if (!itemDaTrilhaExiste(itemId))
      return fail("not_found", "Essa ação não existe na trilha.", 404, { requestId });

    try {
      await marcarItem(supabase, orgId, userId, itemId, feito);
    } catch (e) {
      if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
        return fail("guia_sem_migration", SEM_TRILHA, 503, { requestId });
      return fail("internal_error", "Não foi possível marcar.", 500, { requestId });
    }

    await audit({
      organizationId: orgId,
      actorUserId: userId,
      action: "guia.trilha_marcada",
      resourceType: "guia_trilha_marcas",
      // `api_audit_log.resource_id` é uuid: o id da ação (texto) vai nos metadados, não aqui.
      resourceId: orgId,
      requestId,
      metadata: { itemId, feito },
    });
    return ok({ itemId, feito }, { requestId });
  });
}
