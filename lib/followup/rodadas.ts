/**
 * AS RODADAS DE UMA AUTOMAÇÃO (migration 0738): cada vez que o gatilho foi avaliado, mesmo quando nada começou. É o
 * que responde «rodou e não achou ninguém» ou «aconteceu, mas a condição barrou» na aba Execuções.
 *
 * Guarda só ids e contagens, nunca nome ou telefone: a tela junta os nomes na leitura. Sem a tabela (servidor que
 * ainda não aplicou a 0738), as automações por acontecimento funcionam igual; só a rotina depende dela.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

export type OrigemDaRodada = "gatilho" | "manual" | "rotina" | "teste";

export interface NovaRodada {
  organization_id: string;
  pointer_id: string;
  origem: OrigemDaRodada;
  /** Única por automação: é a trava contra a mesma rotina rodar duas vezes. */
  chave?: string;
  disparado_por?: string | null;
  contact_id?: string | null;
  /** O desenho que «Executar» rodou sem ligar a automação. */
  versao_id?: string | null;
  encontrados?: number;
  iniciados?: number;
  motivo?: string | null;
  dados?: Record<string, unknown>;
}

const SEM_TABELA = new Set(["42P01", "PGRST205"]);

export type RodadaAberta = { id: string } | { repetida: true } | { erro: string };

export async function abrirRodada(
  admin: SupabaseClient,
  rodada: NovaRodada,
): Promise<RodadaAberta> {
  const { data, error } = await admin
    .from("automacao_rodadas")
    .insert(rodada)
    .select("id")
    .maybeSingle();
  if (!error && data) return { id: (data as { id: string }).id };
  if (error?.code === "23505") return { repetida: true };
  if (!error || !SEM_TABELA.has(error.code)) {
    logger.warn("automacao_rodada_nao_gravada", {
      organization_id: rodada.organization_id,
      pointer_id: rodada.pointer_id,
      error: error?.message,
    });
  }
  return { erro: error?.message ?? "sem_retorno" };
}

export async function fecharRodada(
  admin: SupabaseClient,
  organizationId: string,
  id: string,
  patch: Pick<NovaRodada, "encontrados" | "iniciados" | "motivo" | "dados">,
): Promise<void> {
  const { error } = await admin
    .from("automacao_rodadas")
    .update(patch)
    .eq("organization_id", organizationId)
    .eq("id", id);
  if (error)
    logger.warn("automacao_rodada_nao_fechou", {
      organization_id: organizationId,
      rodada_id: id,
      error: error.message,
    });
}

/** Versões que só existiram para o botão «Executar»: ninguém volta para elas. */
export async function versoesSoDeExecucao(
  db: SupabaseClient,
  organizationId: string,
  pointerId: string,
): Promise<ReadonlySet<string>> {
  const { data } = await db
    .from("automacao_rodadas")
    .select("versao_id")
    .eq("organization_id", organizationId)
    .eq("pointer_id", pointerId)
    .not("versao_id", "is", null);
  return new Set((data ?? []).map((r) => r.versao_id as string));
}

/** As que não começaram nada só servem para entender o que houve agora: ficam uma semana. */
export async function limparRodadasVazias(admin: SupabaseClient, agora: Date): Promise<void> {
  const { error } = await admin
    .from("automacao_rodadas")
    .delete()
    .eq("iniciados", 0)
    .lt("created_at", new Date(agora.getTime() - 7 * 86_400_000).toISOString());
  if (error && !SEM_TABELA.has(error.code)) {
    logger.warn("automacao_rodadas_limpeza_falhou", { error: error.message });
  }
}
