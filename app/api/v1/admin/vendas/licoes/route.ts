/**
 * PUT /api/v1/admin/vendas/licoes — a agência edita uma lição de Vendas › Métodos ou uma técnica de
 * Vendas › Técnicas (`{ id, texto }`) ou volta ao
 * original (`{ id, texto: null }`). Só platform admin com escrita; vale para todas as empresas.
 */
import { randomUUID } from "node:crypto";

import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";
import { falhaDeVendas } from "@/lib/vendas/guardado";
import { LICOES, textoDaLicaoSchema } from "@/lib/vendas/metodos";
import { TECNICAS, textoDaTecnicaSchema } from "@/lib/vendas/tecnicas";

export const dynamic = "force-dynamic";

const ids = (de: ReadonlyArray<{ id: string }>) =>
  z.enum(de.map((x) => x.id) as [string, ...string[]]);
const corpoSchema = z.union([
  z.object({ id: ids(LICOES), texto: textoDaLicaoSchema.nullable() }).strict(),
  z.object({ id: ids(TECNICAS), texto: textoDaTecnicaSchema.nullable() }).strict(),
]);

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
          {
            id,
            texto: JSON.stringify(texto),
            updated_by: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );
  if (error) return falhaDeVendas(error, requestId);

  await audit({
    action: "vendas.licao_alterada",
    actorUserId: userId,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_guia_prompts",
    resourceId: userId,
    metadata: { licao: id, acao: texto === null ? "voltou_ao_original" : "editada" },
  });
  return ok({ id }, { requestId });
}
