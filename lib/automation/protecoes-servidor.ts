import "server-only";

import { audit } from "@/lib/audit";
import { createAdminClient } from "@/lib/supabase/admin";

import { CHAVE_DAS_AUTOMACOES } from "./ai-decide-da-org";
import { lerProtecoes, paraGravar, type ProtecoesDasAutomacoes } from "./protecoes";

/**
 * Grava as proteções de UMA empresa. O `organizationId` vem sempre de quem já conferiu a permissão (a sessão, ou o
 * cliente validado do modo agência), nunca do corpo do pedido. `settings` é um bloco dividido com outras telas: lê,
 * junta e grava, para não apagar o que não é daqui.
 */
export async function gravarProtecoes(entrada: {
  organizationId: string;
  mudancas: Partial<ProtecoesDasAutomacoes>;
  usuarioId: string;
  requestId: string;
  origem?: "modo_agencia";
}): Promise<ProtecoesDasAutomacoes> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", entrada.organizationId)
    .maybeSingle();
  if (error || !data) throw new Error(error?.message ?? "organization_not_found");

  const settings = (data.settings ?? {}) as Record<string, unknown>;
  const automacoes = {
    ...((settings[CHAVE_DAS_AUTOMACOES] ?? {}) as Record<string, unknown>),
    ...paraGravar(entrada.mudancas),
  };
  const gravou = await admin
    .from("organizations")
    .update({ settings: { ...settings, [CHAVE_DAS_AUTOMACOES]: automacoes } as never })
    .eq("id", entrada.organizationId);
  if (gravou.error) throw new Error(gravou.error.message);

  await audit({
    action: "automacao.protecoes_alteradas",
    actorUserId: entrada.usuarioId,
    organizationId: entrada.organizationId,
    resourceType: "organization",
    resourceId: entrada.organizationId,
    requestId: entrada.requestId,
    metadata: {
      ...paraGravar(entrada.mudancas),
      ...(entrada.origem ? { origem: entrada.origem } : {}),
    },
  });
  return lerProtecoes(automacoes);
}
