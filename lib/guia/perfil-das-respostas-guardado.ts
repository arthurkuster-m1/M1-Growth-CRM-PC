/**
 * Mantém `guia_perfil` em dia com as perguntas iniciais (server-only, client de SESSÃO: a RLS vale).
 * Nunca derruba a gravação da resposta: se o perfil falhar, registra no log e segue; a próxima
 * resposta tenta de novo.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

import type { RespostasDaFase0 } from "./onboarding";
import { linhaDoPerfil, perfilDaLinha, perfilDasRespostas } from "./perfil";

export async function atualizarPerfilPelasRespostas(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  respostas: RespostasDaFase0,
): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("guia_perfil")
      .select("*")
      .eq("organization_id", orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const atual = data ? perfilDaLinha(data as Record<string, unknown>) : null;
    const novo = perfilDasRespostas(respostas, atual);
    if (!novo || JSON.stringify(novo) === JSON.stringify(atual)) return;
    const { error: erroAoGravar } = await supabase.from("guia_perfil").upsert(
      {
        organization_id: orgId,
        ...linhaDoPerfil(novo),
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" },
    );
    if (erroAoGravar) throw new Error(erroAoGravar.message);
  } catch (e) {
    logger.warn("[guia.perfil] não acompanhou as respostas", {
      orgId,
      erro: e instanceof Error ? e.message : String(e),
    });
  }
}
