/**
 * Estudos do Guia no servidor: ler, salvar à mão e gerar com a IA da agência. A IA usa a chave que a
 * agência atribuiu à empresa (`chaveDoCliente`), respeita o teto mensal da chave, grava SÓ rascunho
 * com a etiqueta e registra tokens e custo por empresa. Nunca publica nada.
 */
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, type LanguageModel } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";

import { computeCost } from "@/lib/ai/cost";
import { OPENROUTER_BASE_URL } from "@/lib/ai/gateway";
import { chaveDoCliente } from "@/lib/ia-da-agencia/servidor";
import type { ProvedorDaAgencia } from "@/lib/ia-da-agencia/tipos";
import { createAdminClient } from "@/lib/supabase/admin";

import { faltaMigrationDoGuia } from "./guardado";
import { MODELO_PADRAO, promptDoEstudo, type EstudoId, type ModoDoEstudo } from "./estudos";
import type { CampoDoRaioX } from "./raio-x";

export interface EstudoGuardado {
  estudo: EstudoId;
  modo: ModoDoEstudo;
  texto: string;
  geradoPorIa: boolean;
  geradoEm: string | null;
  provider: string | null;
  modelo: string | null;
  atualizadoEm: string;
}

export interface EstudosDaEmpresa {
  disponivel: boolean;
  estudos: EstudoGuardado[];
  /** A agência atribuiu uma chave ativa a esta empresa? (A chave em si nunca sai do servidor.) */
  temChave: boolean;
  /** Custo de IA dos estudos deste mês, em centavos. */
  custoDoMesCents: number;
}

const inicioDoMes = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

export async function lerEstudos(
  supabase: SupabaseClient,
  orgId: string,
): Promise<EstudosDaEmpresa> {
  const { data, error } = await supabase
    .from("guia_estudos")
    .select("estudo,modo,texto,gerado_por_ia,gerado_em,provider,modelo,updated_at")
    .eq("organization_id", orgId);
  if (error) {
    if (faltaMigrationDoGuia(error)) {
      return { disponivel: false, estudos: [], temChave: false, custoDoMesCents: 0 };
    }
    throw new Error(`Não foi possível ler os estudos: ${error.message}`);
  }
  const uso = await supabase
    .from("guia_estudos_ia_uso")
    .select("custo_cents")
    .eq("organization_id", orgId)
    .gte("created_at", inicioDoMes());
  const custo = ((uso.data ?? []) as { custo_cents: number | string }[]).reduce(
    (t, l) => t + Number(l.custo_cents),
    0,
  );
  let temChave = false;
  try {
    temChave = (await chaveDoCliente(orgId)) !== null;
  } catch {
    temChave = false;
  }
  return {
    disponivel: true,
    temChave,
    custoDoMesCents: custo,
    estudos: (
      (data ?? []) as Array<{
        estudo: EstudoId;
        modo: ModoDoEstudo;
        texto: string;
        gerado_por_ia: boolean;
        gerado_em: string | null;
        provider: string | null;
        modelo: string | null;
        updated_at: string;
      }>
    ).map((l) => ({
      estudo: l.estudo,
      modo: l.modo,
      texto: l.texto,
      geradoPorIa: l.gerado_por_ia,
      geradoEm: l.gerado_em,
      provider: l.provider,
      modelo: l.modelo,
      atualizadoEm: l.updated_at,
    })),
  };
}

/** Salva à mão: o texto passa a ser de gente (a etiqueta de IA some) e o modo fica como escolhido. */
export async function salvarEstudo(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string; estudo: EstudoId; modo: ModoDoEstudo; texto: string },
) {
  return supabase.from("guia_estudos").upsert(
    {
      organization_id: p.orgId,
      estudo: p.estudo,
      modo: p.modo,
      texto: p.texto,
      gerado_por_ia: false,
      gerado_em: null,
      provider: null,
      modelo: null,
      updated_by: p.userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id,estudo" },
  );
}

function modeloDe(provider: ProvedorDaAgencia, apiKey: string, id: string): LanguageModel {
  if (provider === "anthropic") return createAnthropic({ apiKey })(id);
  if (provider === "google") return createGoogleGenerativeAI({ apiKey })(id);
  if (provider === "openrouter")
    return createOpenAI({ apiKey, baseURL: OPENROUTER_BASE_URL }).chat(id);
  return createOpenAI({ apiKey })(id);
}

export type ResultadoDaGeracao =
  | { ok: true; geradoEm: string; custoCents: number }
  | { ok: false; motivo: "sem_chave" | "teto_do_mes" | "ia_falhou" | "banco" };

export async function gerarEstudoComIa(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string; estudo: EstudoId; raioX: readonly CampoDoRaioX[] },
): Promise<ResultadoDaGeracao> {
  const admin = createAdminClient();
  const chave = await chaveDoCliente(p.orgId, admin);
  if (!chave) return { ok: false, motivo: "sem_chave" };

  // Teto mensal: soma do mês de TODAS as empresas que usam esta chave.
  const { data: chaveRow } = await admin
    .from("plataforma_ia_chaves")
    .select("teto_mensal_cents")
    .eq("id", chave.chaveId)
    .maybeSingle();
  const teto = (chaveRow as { teto_mensal_cents: number | null } | null)?.teto_mensal_cents ?? null;
  if (teto !== null) {
    const { data: gasto } = await admin
      .from("guia_estudos_ia_uso")
      .select("custo_cents")
      .eq("chave_id", chave.chaveId)
      .gte("created_at", inicioDoMes());
    const total = ((gasto ?? []) as { custo_cents: number | string }[]).reduce(
      (t, l) => t + Number(l.custo_cents),
      0,
    );
    if (total >= teto) return { ok: false, motivo: "teto_do_mes" };
  }

  const modelo = MODELO_PADRAO[chave.provider] ?? "";
  let texto: string;
  let tokensEntrada = 0;
  let tokensSaida = 0;
  try {
    const r = await generateText({
      model: modeloDe(chave.provider, chave.apiKey, modelo),
      prompt: promptDoEstudo(p.estudo, p.raioX),
      maxOutputTokens: 4000,
      abortSignal: AbortSignal.timeout(120_000),
    });
    texto = r.text.trim();
    tokensEntrada = r.usage?.inputTokens ?? 0;
    tokensSaida = r.usage?.outputTokens ?? 0;
  } catch {
    return { ok: false, motivo: "ia_falhou" };
  }
  if (!texto) return { ok: false, motivo: "ia_falhou" };

  const custoCents = await computeCost({
    model: modelo,
    promptTokens: tokensEntrada,
    completionTokens: tokensSaida,
  }).catch(() => 0);
  const agora = new Date().toISOString();

  const { error } = await supabase.from("guia_estudos").upsert(
    {
      organization_id: p.orgId,
      estudo: p.estudo,
      modo: "ia",
      texto: texto.slice(0, 20000),
      gerado_por_ia: true,
      gerado_em: agora,
      provider: chave.provider,
      modelo,
      updated_by: p.userId,
      updated_at: agora,
    },
    { onConflict: "organization_id,estudo" },
  );
  if (error) return { ok: false, motivo: "banco" };
  await admin.from("guia_estudos_ia_uso").insert({
    organization_id: p.orgId,
    estudo: p.estudo,
    chave_id: chave.chaveId,
    provider: chave.provider,
    modelo,
    tokens_entrada: tokensEntrada,
    tokens_saida: tokensSaida,
    custo_cents: custoCents,
    criado_por: p.userId,
  });
  return { ok: true, geradoEm: agora, custoCents };
}
