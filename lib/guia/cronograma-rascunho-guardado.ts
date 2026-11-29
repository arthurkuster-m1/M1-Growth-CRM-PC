/**
 * O rascunho do cronograma no servidor: gerar (a partir da trilha), ler, tirar uma barra, descartar
 * e APROVAR (só então as barras viram itens do cronograma de marketing, que o cliente enxerga).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { contextoDoCliente } from "./cronograma";
import {
  itensDoRascunho,
  marcaDoGuia,
  semanasNecessarias,
  type ItemDoRascunho,
} from "./cronograma-rascunho";
import { faltaMigrationDoGuia } from "./guardado";
import { lerPassosFeitos } from "./passos-feitos";
import { lerMotoresLigados, lerTrilhaGuardada } from "./trilha-guardado";

export interface RascunhoDoCronograma {
  /** `false` quando falta a migration 0715. */
  disponivel: boolean;
  itens: ItemDoRascunho[];
}

export async function lerRascunho(
  supabase: SupabaseClient,
  orgId: string,
): Promise<RascunhoDoCronograma> {
  const { data, error } = await supabase
    .from("guia_cronograma_rascunho")
    .select("acao_id,acao,semana_inicio,semana_fim,fase,notas,ordem")
    .eq("organization_id", orgId)
    .order("ordem", { ascending: true });
  if (error) {
    if (faltaMigrationDoGuia(error)) return { disponivel: false, itens: [] };
    throw new Error(`Não foi possível ler o rascunho do cronograma: ${error.message}`);
  }
  return {
    disponivel: true,
    itens: (
      (data ?? []) as Array<{
        acao_id: string;
        acao: string;
        semana_inicio: number;
        semana_fim: number;
        fase: string;
        notas: string;
        ordem: number | string;
      }>
    ).map((l) => ({
      acaoId: l.acao_id,
      acao: l.acao,
      semanaInicio: l.semana_inicio,
      semanaFim: l.semana_fim,
      fase: l.fase,
      notas: l.notas,
      ordem: Number(l.ordem),
    })),
  };
}

/** Gera o rascunho de novo a partir da trilha (troca o rascunho anterior; não toca no cronograma real). */
export async function gerarRascunho(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string },
): Promise<{ ok: true; total: number } | { ok: false; motivo: "sem_migration" | "erro" }> {
  const [trilha, motores, passos] = await Promise.all([
    lerTrilhaGuardada(supabase, p.orgId),
    lerMotoresLigados(supabase, p.orgId),
    lerPassosFeitos(supabase, p.orgId),
  ]);
  const ctx = contextoDoCliente(
    trilha.respostas,
    motores.motores.map((m) => m.motorId),
  );
  const itens = itensDoRascunho(ctx, new Set(trilha.feitas), passos);
  const apaga = await supabase
    .from("guia_cronograma_rascunho")
    .delete()
    .eq("organization_id", p.orgId);
  if (apaga.error) {
    return { ok: false, motivo: faltaMigrationDoGuia(apaga.error) ? "sem_migration" : "erro" };
  }
  if (itens.length === 0) return { ok: true, total: 0 };
  const { error } = await supabase.from("guia_cronograma_rascunho").insert(
    itens.map((i) => ({
      organization_id: p.orgId,
      acao_id: i.acaoId,
      acao: i.acao,
      semana_inicio: i.semanaInicio,
      semana_fim: i.semanaFim,
      fase: i.fase,
      notas: i.notas,
      ordem: i.ordem,
      criado_por: p.userId,
    })),
  );
  if (error) return { ok: false, motivo: "erro" };
  return { ok: true, total: itens.length };
}

/** Tira uma barra do rascunho (`acaoId`) ou o rascunho inteiro (sem `acaoId`). */
export async function descartarRascunho(
  supabase: SupabaseClient,
  p: { orgId: string; acaoId?: string },
): Promise<boolean> {
  let q = supabase.from("guia_cronograma_rascunho").delete().eq("organization_id", p.orgId);
  if (p.acaoId) q = q.eq("acao_id", p.acaoId);
  const { error } = await q;
  return !error;
}

/**
 * Aprova: as barras do rascunho viram itens do cronograma de marketing (as que já vieram do Guia não
 * se repetem), a janela do cronograma cresce o que for preciso (até 26 semanas) e o rascunho some.
 */
export async function aprovarRascunho(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string },
): Promise<{ ok: true; criados: number } | { ok: false; motivo: "vazio" | "erro" }> {
  const r = await lerRascunho(supabase, p.orgId);
  if (!r.disponivel || r.itens.length === 0) return { ok: false, motivo: "vazio" };

  const { data: existentes } = await supabase
    .from("marketing_cronograma_itens")
    .select("notas")
    .eq("organization_id", p.orgId)
    .limit(520);
  const notas = ((existentes ?? []) as { notas: string }[]).map((x) => x.notas);
  const novos = r.itens.filter((i) => !notas.some((n) => n.includes(marcaDoGuia(i.acaoId))));

  if (novos.length > 0) {
    const { error } = await supabase.from("marketing_cronograma_itens").insert(
      novos.map((i) => ({
        organization_id: p.orgId,
        acao: i.acao,
        semana_inicio: i.semanaInicio,
        semana_fim: i.semanaFim,
        status: "planejado",
        destaque: false,
        notas: i.notas,
        fase: i.fase,
      })),
    );
    if (error) return { ok: false, motivo: "erro" };
  }

  const preciso = Math.min(26, semanasNecessarias(r.itens));
  const { data: cfg } = await supabase
    .from("marketing_cronograma_config")
    .select("total_semanas")
    .eq("organization_id", p.orgId)
    .maybeSingle();
  const atual = (cfg as { total_semanas: number } | null)?.total_semanas ?? 0;
  if (atual < preciso) {
    await supabase.from("marketing_cronograma_config").upsert(
      {
        organization_id: p.orgId,
        total_semanas: Math.max(preciso, atual || 8),
        updated_by: p.userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" },
    );
  }
  await descartarRascunho(supabase, { orgId: p.orgId });
  return { ok: true, criados: novos.length };
}
