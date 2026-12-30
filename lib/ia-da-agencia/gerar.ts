/**
 * UMA CHAMADA à IA da agência em nome de uma empresa: confere a chave e o teto do mês, chama e registra o gasto.
 * Server-only. O texto volta cru; quem pediu lê e valida.
 */
import { generateText, type ModelMessage } from "ai";

import { MODELO_PADRAO } from "@/lib/guia/estudos";
import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";

import { chaveDoCliente } from "./servidor";
import { custoDaChamada, modeloDe, registrarUso, tetoAtingido } from "./uso";

type Admin = ReturnType<typeof createAdminClient>;
const UM_DIA = 86_400_000;

/** Quantas chamadas destes trabalhos a empresa (ou só uma pessoa dela) fez nas últimas 24 horas. */
export async function chamadasDoDia(
  admin: Admin,
  orgId: string,
  trabalhos: readonly string[],
  userId?: string,
): Promise<number> {
  let q = admin
    .from("guia_estudos_ia_uso")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .in("estudo", trabalhos)
    .gte("created_at", new Date(Date.now() - UM_DIA).toISOString());
  if (userId) q = q.eq("criado_por", userId);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function gerarComAChave(
  admin: Admin,
  p: {
    orgId: string;
    userId: string;
    /** Como o gasto aparece em `guia_estudos_ia_uso.estudo`. */
    trabalho: string;
    instrucoes: string;
    mensagens: ModelMessage[];
    /** Com folga: o que o modelo pensa antes de escrever também conta aqui. */
    maximo: number;
    prazoMs: number;
    /** Quanto o modelo pensa. Só os Claude 5 têm este ajuste. */
    esforco: "low" | "medium";
  },
): Promise<
  { ok: true; texto: string } | { ok: false; motivo: "sem_chave" | "teto_do_mes" | "ia_falhou" }
> {
  const chave = await chaveDoCliente(p.orgId, admin);
  if (!chave) return { ok: false, motivo: "sem_chave" };
  if (await tetoAtingido(admin, chave.chaveId)) return { ok: false, motivo: "teto_do_mes" };
  const modelo = chave.modelo ?? MODELO_PADRAO[chave.provider] ?? "";
  try {
    const r = await generateText({
      model: modeloDe(chave.provider, chave.apiKey, modelo),
      system: p.instrucoes,
      messages: p.mensagens,
      maxOutputTokens: p.maximo,
      ...(chave.provider === "anthropic" && /^claude-(sonnet|opus|fable|haiku)-5/.test(modelo)
        ? { providerOptions: { anthropic: { effort: p.esforco } } }
        : {}),
      abortSignal: AbortSignal.timeout(p.prazoMs),
    });
    const tokensEntrada = r.usage?.inputTokens ?? 0;
    const tokensSaida = r.usage?.outputTokens ?? 0;
    await registrarUso(admin, {
      orgId: p.orgId,
      userId: p.userId,
      trabalho: p.trabalho,
      chave,
      modelo,
      tokensEntrada,
      tokensSaida,
      custoCents: await custoDaChamada(modelo, tokensEntrada, tokensSaida),
    });
    return { ok: true, texto: r.text };
  } catch (e) {
    logger.warn("[ia-da-agencia] a IA falhou", {
      trabalho: p.trabalho,
      provider: chave.provider,
      modelo,
      erro: e instanceof Error ? e.name : "desconhecido",
    });
    return { ok: false, motivo: "ia_falhou" };
  }
}
