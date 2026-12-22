/**
 * GET /api/v1/marketing/conteudo/configuracoes — as redes e as linhas editoriais (manager+).
 * PUT /api/v1/marketing/conteudo/configuracoes — grava as duas listas (manager+).
 */
import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { configDoConteudoSchema } from "@/lib/conteudo/config";
import {
  autorizarConteudo,
  carregarConfig,
  dadosInvalidos,
  erroDoConteudo,
  linhasEscritasNoPlaybook,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const { config, erro } = await carregarConfig(a);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar as configurações.");
  return ok(
    { ...config, linhas_do_playbook: await linhasEscritasNoPlaybook(a) },
    { requestId: a.requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = configDoConteudoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { error } = await a.supabase
    .from("conteudo_config")
    .upsert({ organization_id: a.orgId, ...corpo.data }, { onConflict: "organization_id" });
  if (error) return erroDoConteudo(a, error, "Erro ao salvar as configurações.");
  await audit({
    action: "conteudo_config.updated",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_config",
    resourceId: a.orgId,
    metadata: { canais: corpo.data.canais, linhas: corpo.data.linhas.length },
    requestId: a.requestId,
  });
  return ok(corpo.data, { requestId: a.requestId });
}
