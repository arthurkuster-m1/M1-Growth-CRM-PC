/** POST /api/v1/marketing/conteudo/ganchos — novo gancho no Playbook (manager+). */
import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { COLUNAS_DO_GANCHO, novoGanchoSchema } from "@/lib/conteudo/playbook";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoCadastro,
  proximaPosicao,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = novoGanchoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { data, error } = await a.supabase
    .from("conteudo_ganchos")
    .insert({
      ...corpo.data,
      organization_id: a.orgId,
      created_by: a.userId,
      position: await proximaPosicao(a, "conteudo_ganchos"),
    })
    .select(COLUNAS_DO_GANCHO)
    .single();
  if (error || !data) return erroDoCadastro(a, error);
  await audit({
    action: "conteudo_gancho.created",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_ganchos",
    resourceId: data.id,
    requestId: a.requestId,
  });
  return ok({ item: data }, { requestId: a.requestId, status: 201 });
}
