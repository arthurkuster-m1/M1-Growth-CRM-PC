/**
 * O QUE O BANCO GUARDA DA FASE 0 E DA TRILHA (0708): as respostas das perguntas iniciais e as marcas
 * à mão. Server-only; lê e grava pelo client de SESSÃO (a RLS vale). Se a migration 0708 ainda não foi
 * aplicada, `disponivel` vem falso e o resto do Guia segue funcionando.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { faltaMigrationDoGuia } from "./guardado";
import { limparResposta, liberada, perguntaPorId, type RespostasDaFase0 } from "./onboarding";

export interface TrilhaGuardada {
  disponivel: boolean;
  respostas: RespostasDaFase0;
  liberadoEm: string | null;
  exigida: boolean;
  /** Ids (de ação ou de configuração) marcados à mão. */
  feitas: string[];
}

const VAZIA: TrilhaGuardada = {
  disponivel: false,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
};

/** O JSON do banco → só as respostas que ainda valem no catálogo (pergunta apagada some). */
export function respostasDoBanco(bruto: unknown): RespostasDaFase0 {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const saida: Record<string, RespostasDaFase0[string]> = {};
  for (const [id, r] of Object.entries(bruto as Record<string, unknown>)) {
    const p = perguntaPorId(id);
    if (!p || !r || typeof r !== "object") continue;
    const limpa = limparResposta(p, r as { valor?: unknown; naoSei?: boolean; por?: string });
    if (limpa) saida[id] = limpa;
  }
  return saida;
}

export async function lerTrilhaGuardada(
  supabase: SupabaseClient,
  orgId: string,
): Promise<TrilhaGuardada> {
  const [onb, marcas] = await Promise.all([
    supabase
      .from("guia_onboarding")
      .select("respostas,liberado_em,exigida")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase.from("guia_trilha_marcas").select("item_id").eq("organization_id", orgId),
  ]);
  for (const e of [onb.error, marcas.error]) {
    if (e) {
      if (faltaMigrationDoGuia(e)) return VAZIA;
      throw new Error(`Não foi possível ler a trilha do Guia: ${e.message}`);
    }
  }
  const linha = onb.data as {
    respostas?: unknown;
    liberado_em?: string | null;
    exigida?: boolean;
  } | null;
  return {
    disponivel: true,
    respostas: respostasDoBanco(linha?.respostas),
    liberadoEm: linha?.liberado_em ?? null,
    exigida: linha?.exigida === true,
    feitas: ((marcas.data ?? []) as Array<{ item_id: string }>).map((m) => m.item_id),
  };
}

export type EntradaDeResposta = { valor?: unknown; naoSei?: boolean; por?: string } | null;

/**
 * Junta as respostas novas às que já existem. `null` apaga a resposta. Devolve `invalidas` (os ids
 * que não valem) sem gravar nada se houver alguma: ou grava tudo, ou nada.
 */
export function mesclarRespostas(
  atuais: RespostasDaFase0,
  entradas: Readonly<Record<string, EntradaDeResposta>>,
): { ok: true; respostas: RespostasDaFase0; ids: string[] } | { ok: false; invalidas: string[] } {
  const invalidas: string[] = [];
  const respostas: Record<string, RespostasDaFase0[string]> = { ...atuais };
  for (const [id, entrada] of Object.entries(entradas)) {
    const p = perguntaPorId(id);
    if (!p) {
      invalidas.push(id);
      continue;
    }
    if (entrada === null) {
      delete respostas[id];
      continue;
    }
    const limpa = limparResposta(p, entrada);
    if (!limpa) invalidas.push(id);
    else respostas[id] = limpa;
  }
  return invalidas.length > 0
    ? { ok: false, invalidas }
    : { ok: true, respostas, ids: Object.keys(entradas) };
}

/** Grava as respostas e marca `liberado_em` quando as obrigatórias estão todas respondidas. */
export async function gravarRespostas(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  respostas: RespostasDaFase0,
  liberadoAntes: string | null,
): Promise<{ liberadoEm: string | null }> {
  const agora = new Date().toISOString();
  const liberadoEm = liberada(respostas) ? (liberadoAntes ?? agora) : null;
  const { error } = await supabase.from("guia_onboarding").upsert(
    {
      organization_id: orgId,
      respostas,
      liberado_em: liberadoEm,
      updated_by: userId,
      updated_at: agora,
    },
    { onConflict: "organization_id" },
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return { liberadoEm };
}

export async function marcarItem(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  itemId: string,
  feito: boolean,
): Promise<void> {
  const { error } = feito
    ? await supabase.from("guia_trilha_marcas").upsert(
        {
          organization_id: orgId,
          item_id: itemId,
          marcado_por: userId,
          marcado_em: new Date().toISOString(),
        },
        { onConflict: "organization_id,item_id" },
      )
    : await supabase
        .from("guia_trilha_marcas")
        .delete()
        .eq("organization_id", orgId)
        .eq("item_id", itemId);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}
