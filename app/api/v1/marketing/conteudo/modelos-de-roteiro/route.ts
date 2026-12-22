/**
 * GET  /api/v1/marketing/conteudo/modelos-de-roteiro — os modelos da empresa e os das outras
 *      empresas que a pessoa atende (manager+). Os prontos moram no código.
 * POST /api/v1/marketing/conteudo/modelos-de-roteiro — novo modelo na empresa aberta (manager+).
 */
import { type NextRequest } from "next/server";

import { clientesDaAgencia } from "@/lib/agencia/acesso";
import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  COLUNAS_DO_MODELO,
  modeloDaLinha,
  novoModeloSchema,
} from "@/lib/conteudo/modelos-de-roteiro";
import { autorizarConteudo, dadosInvalidos, erroDoConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const { data, error } = await a.supabase
    .from("conteudo_modelos_de_roteiro")
    .select(COLUNAS_DO_MODELO)
    .eq("organization_id", a.orgId)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) return erroDoConteudo(a, error, "Erro ao carregar os modelos de roteiro.");
  const modelos = (data ?? []).map((l) => modeloDaLinha(l));

  // A lista de empresas vem da pessoa logada, nunca do pedido. Em suporte, só a empresa aberta.
  const outras = a.usuario.support
    ? []
    : (await clientesDaAgencia(a.usuario)).filter((c) => c.id !== a.orgId);
  if (outras.length > 0) {
    const nomes = new Map(outras.map((c) => [c.id, c.name]));
    const { data: deFora, error: erro } = await createAdminClient()
      .from("conteudo_modelos_de_roteiro")
      .select(`organization_id, ${COLUNAS_DO_MODELO}`)
      .in("organization_id", [...nomes.keys()])
      .order("created_at", { ascending: true })
      .limit(200);
    if (erro) return erroDoConteudo(a, erro, "Erro ao carregar os modelos de roteiro.");
    modelos.push(
      ...(deFora ?? []).map((l) => modeloDaLinha(l, nomes.get(String(l.organization_id)) ?? "")),
    );
  }
  return ok({ modelos, org_id: a.orgId }, { requestId: a.requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = novoModeloSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { data, error } = await a.supabase
    .from("conteudo_modelos_de_roteiro")
    .insert({ ...corpo.data, organization_id: a.orgId, created_by: a.userId })
    .select(COLUNAS_DO_MODELO)
    .single();
  if (error || !data) return erroDoConteudo(a, error, "Erro ao salvar o modelo.");
  await audit({
    action: "conteudo_modelo.created",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_modelos_de_roteiro",
    resourceId: data.id,
    requestId: a.requestId,
  });
  return ok({ modelo: modeloDaLinha(data) }, { requestId: a.requestId, status: 201 });
}
