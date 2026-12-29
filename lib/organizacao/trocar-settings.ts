import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

/**
 * Troca uma parte de `organizations.settings` sem mexer no resto. `false` = nada foi gravado.
 *
 * Usa a chave de serviço (a RLS só deixa a plataforma escrever em `organizations`): quem chama já
 * conferiu o papel e passa a empresa da SESSÃO.
 */
export async function trocarSettings(
  admin: SupabaseClient,
  orgId: string,
  mudar: (atual: unknown) => Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  // Leitura que falhou PARA aqui: gravar por cima apagaria as outras configurações da empresa.
  if (error || !data) return false;
  const { data: gravadas, error: erroAoGravar } = await admin
    .from("organizations")
    .update({ settings: mudar(data.settings) })
    .eq("id", orgId)
    .select("id");
  if (erroAoGravar)
    logger.error("[organizacao] configuração não gravada", {
      organization_id: orgId,
      detalhe: erroAoGravar.message,
    });
  return !erroAoGravar && gravadas?.length === 1;
}
