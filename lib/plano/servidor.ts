import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

import { lerPlano, type Plano } from "./planos";

/**
 * O PLANO DA EMPRESA, do lado do servidor.
 *
 * Memória de vinte segundos no próprio processo, como `lib/auth/cache-curto.ts`: toda chamada de API
 * passa por aqui. Quem troca o plano chama `esquecerPlano`.
 *
 * Erro de leitura vale `completo`. O plano é limite comercial, não isolamento (esse é da RLS): uma
 * falha do banco não pode trancar uma empresa para fora do que ela paga. A coluna também pode ainda
 * não existir (migration 0744, aplicada à mão), e aí nada muda para ninguém.
 */
const VALIDADE_MS = 20_000;
const memoria = new Map<string, { ate: number; plano: Plano }>();
const COLUNA_AUSENTE = new Set(["42703", "PGRST204"]);

export function esquecerPlano(orgId: string): void {
  memoria.delete(orgId);
}

export async function planoDaOrganizacao(db: SupabaseClient, orgId: string): Promise<Plano> {
  const guardado = memoria.get(orgId);
  if (guardado && guardado.ate > Date.now()) return guardado.plano;
  try {
    const { data, error } = await db
      .from("organizations")
      .select("plano")
      .eq("id", orgId)
      .maybeSingle();
    if (error) {
      if (!COLUNA_AUSENTE.has(error.code)) {
        logger.warn("plano da empresa: leitura recusada, valendo como completo", {
          organization_id: orgId,
          code: error.code,
        });
      }
      return "completo";
    }
    const plano = lerPlano((data as { plano?: unknown } | null)?.plano);
    if (process.env.NODE_ENV !== "test") {
      memoria.set(orgId, { ate: Date.now() + VALIDADE_MS, plano });
    }
    return plano;
  } catch (erro) {
    logger.warn("plano da empresa: leitura falhou, valendo como completo", {
      organization_id: orgId,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return "completo";
  }
}

/** Quais destas empresas estão no Essencial, numa consulta só. Falha vale "nenhuma", como acima. */
export async function empresasNoEssencial(
  db: SupabaseClient,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  try {
    const { data, error } = await db
      .from("organizations")
      .select("id")
      .in("id", [...new Set(ids)])
      .eq("plano", "essencial");
    if (error) return new Set();
    return new Set(((data ?? []) as Array<{ id: string }>).map((o) => o.id));
  } catch {
    return new Set();
  }
}

/** Tira as linhas de empresas no Essencial (rotinas de fundo de um recurso só do Completo). */
export async function soDoPlanoCompleto<T extends { organization_id: string }>(
  db: SupabaseClient,
  linhas: T[],
): Promise<T[]> {
  const essenciais = await empresasNoEssencial(
    db,
    linhas.map((l) => l.organization_id),
  );
  return linhas.filter((l) => !essenciais.has(l.organization_id));
}
