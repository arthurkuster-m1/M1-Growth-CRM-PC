/**
 * Estudos do Guia no servidor: ler, salvar à mão e gerar com a IA da agência. A IA usa a chave que a
 * agência atribuiu à empresa (`chaveDoCliente`), respeita o teto mensal da chave, grava SÓ rascunho
 * com a etiqueta e registra tokens e custo por empresa. Nunca publica nada.
 */
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, stepCountIs, type LanguageModel, type ToolSet } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";

import { computeCost } from "@/lib/ai/cost";
import { OPENROUTER_BASE_URL } from "@/lib/ai/gateway";
import { chaveDoCliente } from "@/lib/ia-da-agencia/servidor";
import { provedorTemPesquisa, type ProvedorDaAgencia } from "@/lib/ia-da-agencia/tipos";
import { createAdminClient } from "@/lib/supabase/admin";

import { PAGINA_DO_ESTUDO, estudoEmBlocos, rascunhoTemConteudo } from "./estudo-em-blocos";
import { faltaMigrationDoGuia } from "./guardado";
import {
  MODELO_PADRAO,
  estudoPesquisa,
  etiquetaDaIa,
  promptDoEstudo,
  type EstudoId,
  type ModoDoEstudo,
} from "./estudos";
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

/** A situação da página da Estratégia de cada estudo: publicada (data), só rascunho (null) ou ausente. */
export type PaginasDosEstudos = Partial<Record<EstudoId, { publicadaEm: string | null }>>;

export interface EstudosDaEmpresa {
  /** O que a Estratégia já tem: estudo com página publicada conta como feito, sem preencher de novo. */
  paginas: PaginasDosEstudos;
  disponivel: boolean;
  estudos: EstudoGuardado[];
  /** A agência atribuiu uma chave ativa a esta empresa? (A chave em si nunca sai do servidor.) */
  temChave: boolean;
  /** O provedor da chave tem busca na web (nível 1 da pesquisa)? */
  pesquisaNaWeb: boolean;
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
      return {
        disponivel: false,
        paginas: {},
        estudos: [],
        temChave: false,
        pesquisaNaWeb: false,
        custoDoMesCents: 0,
      };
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
  const paginas: PaginasDosEstudos = {};
  const modulos = Object.entries(PAGINA_DO_ESTUDO) as Array<[EstudoId, string]>;
  const lidas = await supabase
    .from("marketing_pages")
    .select("module_key,published_at")
    .eq("organization_id", orgId)
    .in(
      "module_key",
      modulos.map(([, m]) => m),
    );
  for (const [estudo, modulo] of modulos) {
    const l = ((lidas.data ?? []) as { module_key: string; published_at: string | null }[]).find(
      (x) => x.module_key === modulo,
    );
    if (l) paginas[estudo] = { publicadaEm: l.published_at };
  }
  let temChave = false;
  let pesquisaNaWeb = false;
  try {
    const chave = await chaveDoCliente(orgId);
    temChave = chave !== null;
    pesquisaNaWeb = chave !== null && provedorTemPesquisa(chave.provider);
  } catch {
    temChave = false;
  }
  return {
    disponivel: true,
    paginas,
    temChave,
    pesquisaNaWeb,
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

/** A busca na web do próprio provedor (nível 1 da pesquisa). */
function ferramentaDePesquisa(provider: ProvedorDaAgencia, apiKey: string): ToolSet {
  return ferramentasBrutas(provider, apiKey) as unknown as ToolSet;
}

function ferramentasBrutas(provider: ProvedorDaAgencia, apiKey: string) {
  if (provider === "anthropic") {
    return { web_search: createAnthropic({ apiKey }).tools.webSearch_20250305({ maxUses: 5 }) };
  }
  if (provider === "google") {
    return { google_search: createGoogleGenerativeAI({ apiKey }).tools.googleSearch({}) };
  }
  return { web_search: createOpenAI({ apiKey }).tools.webSearch({}) };
}

export type ResultadoDaGeracao =
  | { ok: true; geradoEm: string; custoCents: number }
  | { ok: false; motivo: "sem_chave" | "teto_do_mes" | "ia_falhou" | "banco" | "sem_pesquisa" };

export async function gerarEstudoComIa(
  supabase: SupabaseClient,
  p: {
    orgId: string;
    userId: string;
    estudo: EstudoId;
    raioX: readonly CampoDoRaioX[];
    comPesquisa?: boolean;
    /** Base do cronograma, calculada pelas regras (só o estudo "cronograma" usa). */
    base?: string;
  },
): Promise<ResultadoDaGeracao> {
  const admin = createAdminClient();
  const chave = await chaveDoCliente(p.orgId, admin);
  if (!chave) return { ok: false, motivo: "sem_chave" };

  const pesquisar = !!p.comPesquisa && estudoPesquisa(p.estudo);
  if (pesquisar && !provedorTemPesquisa(chave.provider))
    return { ok: false, motivo: "sem_pesquisa" };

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

  const modelo = chave.modelo ?? MODELO_PADRAO[chave.provider] ?? "";
  let texto: string;
  let tokensEntrada = 0;
  let tokensSaida = 0;
  try {
    const r = await generateText({
      model: modeloDe(chave.provider, chave.apiKey, modelo),
      prompt: promptDoEstudo(p.estudo, p.raioX, pesquisar ? "ferramenta" : "nao", p.base),
      ...(pesquisar
        ? { tools: ferramentaDePesquisa(chave.provider, chave.apiKey), stopWhen: stepCountIs(6) }
        : {}),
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
    com_pesquisa: pesquisar,
    criado_por: p.userId,
  });
  return { ok: true, geradoEm: agora, custoCents };
}

export type ResultadoDoEnvio =
  | { ok: true; pagina: string }
  | { ok: false; motivo: "sem_pagina" | "sem_texto" | "rascunho_existente" | "erro" };

/**
 * Coloca o texto do estudo como RASCUNHO da página da Estratégia (nunca publica). Se a página já tem
 * rascunho com conteúdo, só substitui com `substituir: true` (o cliente confirma antes).
 */
export async function enviarEstudoParaPagina(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string; estudo: EstudoId; substituir: boolean },
): Promise<ResultadoDoEnvio> {
  const modulo = PAGINA_DO_ESTUDO[p.estudo];
  if (!modulo) return { ok: false, motivo: "sem_pagina" };
  const { data: estudo } = await supabase
    .from("guia_estudos")
    .select("texto,gerado_por_ia,gerado_em")
    .eq("organization_id", p.orgId)
    .eq("estudo", p.estudo)
    .maybeSingle();
  const e = estudo as { texto: string; gerado_por_ia: boolean; gerado_em: string | null } | null;
  if (!e || !e.texto.trim()) return { ok: false, motivo: "sem_texto" };

  const { data: pagina } = await supabase
    .from("marketing_pages")
    .select("id")
    .eq("organization_id", p.orgId)
    .eq("module_key", modulo)
    .maybeSingle();
  const paginaId = (pagina as { id: string } | null)?.id;
  if (paginaId && !p.substituir) {
    const { data: rascunho } = await supabase
      .from("marketing_page_drafts")
      .select("blocks")
      .eq("page_id", paginaId)
      .maybeSingle();
    if (rascunhoTemConteudo((rascunho as { blocks: unknown } | null)?.blocks)) {
      return { ok: false, motivo: "rascunho_existente" };
    }
  }

  const aviso =
    e.gerado_por_ia && e.gerado_em
      ? `${etiquetaDaIa(e.gerado_em)} (estudo do Guia). Revise antes de publicar.`
      : "Texto vindo do estudo do Guia. Revise antes de publicar.";
  const { data: criada, error } = await supabase
    .from("marketing_pages")
    .upsert(
      { organization_id: p.orgId, module_key: modulo },
      { onConflict: "organization_id,module_key" },
    )
    .select("id")
    .single();
  if (error || !criada) return { ok: false, motivo: "erro" };
  const { error: erroRascunho } = await supabase.from("marketing_page_drafts").upsert(
    {
      page_id: (criada as { id: string }).id,
      organization_id: p.orgId,
      blocks: estudoEmBlocos(e.texto, aviso),
      updated_by: p.userId,
    },
    { onConflict: "page_id" },
  );
  if (erroRascunho) return { ok: false, motivo: "erro" };
  return { ok: true, pagina: modulo };
}
