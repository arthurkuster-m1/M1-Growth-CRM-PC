/** PUT /api/v1/marketing/conteudo/pecas/[id]/resultados — os números de uma rede (manager+). */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { resultadoSchema } from "@/lib/conteudo/resultados";
import {
  autorizarConteudo,
  carregarPeca,
  dadosInvalidos,
  erroDoConteudo,
  pecaNaoEncontrada,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return pecaNaoEncontrada(a);
  const corpo = resultadoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { peca, erro } = await carregarPeca(a, id);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar a peça.");
  if (!peca) return pecaNaoEncontrada(a);
  const { error } = await a.supabase
    .from("conteudo_resultados")
    .upsert(
      { ...corpo.data, organization_id: a.orgId, peca_id: id, automatico: false },
      { onConflict: "peca_id,canal,janela" },
    );
  if (error) return erroDoConteudo(a, error, "Erro ao salvar os resultados.");
  await audit({
    action: "conteudo_resultado.saved",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_pecas",
    resourceId: id,
    metadata: { canal: corpo.data.canal, janela: corpo.data.janela },
    requestId: a.requestId,
  });
  return ok({ peca_id: id, ...corpo.data }, { requestId: a.requestId });
}
