import type { SupabaseClient } from "@supabase/supabase-js";

import { lerPlano, type Plano } from "./planos";

/**
 * O plano da empresa que a sessão está usando, para o porteiro das páginas (`proxy.ts`). A escolha da
 * empresa é da função do banco (`fn_plano_da_sessao`, migration 0745), com a sessão da própria pessoa.
 *
 * Memória de vinte segundos por pessoa e empresa: a navegação do app pede várias páginas de uma vez.
 * Falha (ou função que ainda não existe no banco) vale `completo`; o porquê está em `servidor.ts`.
 */
const VALIDADE_MS = 20_000;
const LIMITE = 5_000;
const memoria = new Map<string, { ate: number; plano: Plano }>();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function planoDaSessao(
  db: Pick<SupabaseClient, "rpc">,
  sessao: { userId: string; empresaPedida?: string | null; acompanhamento?: string | null },
): Promise<Plano> {
  const pedida =
    sessao.empresaPedida && UUID.test(sessao.empresaPedida) ? sessao.empresaPedida : null;
  const chave = `${sessao.userId}:${pedida ?? ""}:${sessao.acompanhamento ?? ""}`;
  const guardado = memoria.get(chave);
  if (guardado && guardado.ate > Date.now()) return guardado.plano;
  try {
    const { data, error } = await db.rpc("fn_plano_da_sessao", { p_org: pedida });
    if (error) return "completo";
    const plano = lerPlano(data);
    if (process.env.NODE_ENV !== "test") {
      if (memoria.size >= LIMITE) memoria.clear();
      memoria.set(chave, { ate: Date.now() + VALIDADE_MS, plano });
    }
    return plano;
  } catch {
    return "completo";
  }
}
