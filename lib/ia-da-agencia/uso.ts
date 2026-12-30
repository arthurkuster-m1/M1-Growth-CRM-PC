/**
 * O GASTO da IA da agência (servidor): o modelo da chave, o teto do mês e o registro de cada chamada. Vale para tudo
 * que usa a chave da empresa (Estudos do Guia e o cliente simulado de Vendas), numa conta só: `guia_estudos_ia_uso`.
 */
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { computeCost } from "@/lib/ai/cost";
import { OPENROUTER_BASE_URL } from "@/lib/ai/gateway";
import { resolverCambio } from "@/lib/dashboards/cambio";
import { lerTodas } from "@/lib/financas/servidor";
import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";

import type { ProvedorDaAgencia } from "./tipos";

type Admin = ReturnType<typeof createAdminClient>;

export const inicioDoMes = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

export function modeloDe(provider: ProvedorDaAgencia, apiKey: string, id: string): LanguageModel {
  if (provider === "anthropic") return createAnthropic({ apiKey })(id);
  if (provider === "google") return createGoogleGenerativeAI({ apiKey })(id);
  if (provider === "openrouter")
    return createOpenAI({ apiKey, baseURL: OPENROUTER_BASE_URL }).chat(id);
  return createOpenAI({ apiKey })(id);
}

/** O gasto do mês passou do teto da chave? Soma TODAS as empresas que usam a chave, em páginas de 1000. */
export async function tetoAtingido(admin: Admin, chaveId: string): Promise<boolean> {
  const { data } = await admin
    .from("plataforma_ia_chaves")
    .select("teto_mensal_cents")
    .eq("id", chaveId)
    .maybeSingle();
  const teto = (data as { teto_mensal_cents: number | null } | null)?.teto_mensal_cents ?? null;
  if (teto === null) return false;
  const gasto = await lerTodas<{ custo_cents: number | string }>((de, ate) =>
    admin
      .from("guia_estudos_ia_uso")
      .select("custo_cents")
      .eq("chave_id", chaveId)
      .gte("created_at", inicioDoMes())
      .order("id")
      .range(de, ate),
  );
  if (gasto.error) throw new Error(gasto.error.message);
  return gasto.data.reduce((t, l) => t + Number(l.custo_cents), 0) >= teto;
}

/**
 * Centavos de DÓLAR por milhão de tokens quando o catálogo não tem o preço: o do modelo padrão, ou um valor alto. Custo
 * zero deixaria o teto sem efeito.
 */
const PRECO_DE_RESERVA = (modelo: string) =>
  /claude-sonnet-5/.test(modelo) ? { entrada: 200, saida: 1000 } : { entrada: 300, saida: 1500 };
/** Reais por dólar quando a cotação do dia não responde. Alto de propósito: erra para mais. */
const DOLAR_DE_RESERVA = 6.5;

/** O custo em centavos de REAL, com câmbio e IOF: o teto e as telas falam em reais, e os provedores cobram em dólar. */
export async function custoDaChamada(
  modelo: string,
  entrada: number,
  saida: number,
): Promise<number> {
  const [doCatalogo, cambio] = await Promise.all([
    computeCost({ model: modelo, promptTokens: entrada, completionTokens: saida }).catch(() => 0),
    resolverCambio(null),
  ]);
  const reserva = PRECO_DE_RESERVA(modelo);
  const dolar = doCatalogo || (entrada * reserva.entrada + saida * reserva.saida) / 1_000_000;
  return dolar * (cambio.taxa ?? DOLAR_DE_RESERVA) * (1 + cambio.iofPct / 100);
}

export async function registrarUso(
  admin: Admin,
  u: {
    orgId: string;
    userId: string;
    /** O trabalho: o id do estudo, ou `simulacao`. */
    trabalho: string;
    chave: { chaveId: string; provider: ProvedorDaAgencia };
    modelo: string;
    tokensEntrada: number;
    tokensSaida: number;
    /** Centavos de real (`custoDaChamada`). */
    custoCents: number;
    comPesquisa?: boolean;
  },
): Promise<void> {
  const { error } = await admin.from("guia_estudos_ia_uso").insert({
    organization_id: u.orgId,
    estudo: u.trabalho,
    chave_id: u.chave.chaveId,
    provider: u.chave.provider,
    modelo: u.modelo,
    tokens_entrada: u.tokensEntrada,
    tokens_saida: u.tokensSaida,
    custo_cents: u.custoCents,
    com_pesquisa: u.comPesquisa ?? false,
    criado_por: u.userId,
  });
  // Sem o registro, o teto não enxerga o gasto: não derruba o trabalho pronto, mas não passa calado.
  if (error) logger.error("[ia-da-agencia] gasto não registrado", { error: error.message });
}
