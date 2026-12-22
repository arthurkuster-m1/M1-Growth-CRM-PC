/**
 * Grava (uma vez) o RASCUNHO da página do motor na Estratégia. Não sobrescreve nada: se a página já
 * existe com rascunho ou publicada, fica como está (a agência pode ter editado).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { rascunhoTemConteudo } from "./estudo-em-blocos";
import type { MotorId } from "./trilha";
import {
  blocosDoMotor,
  chaveDaPaginaDoMotor,
  tituloDaPaginaDoMotor,
  type DadosDoMotor,
} from "./pagina-do-motor";

export async function prepararPaginaDoMotor(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string; motor: MotorId; dados: DadosDoMotor },
): Promise<{ chave: string; criada: boolean }> {
  const chave = chaveDaPaginaDoMotor(p.motor);
  const { data: existente } = await supabase
    .from("marketing_pages")
    .select("id,published_at")
    .eq("organization_id", p.orgId)
    .eq("module_key", chave)
    .maybeSingle();
  const e = existente as { id: string; published_at: string | null } | null;
  if (e) {
    if (e.published_at) return { chave, criada: false };
    const { data: rascunho } = await supabase
      .from("marketing_page_drafts")
      .select("blocks")
      .eq("page_id", e.id)
      .maybeSingle();
    const blocos = (rascunho as { blocks: unknown } | null)?.blocks;
    if (rascunhoTemConteudo(blocos)) return { chave, criada: false };
  }
  const { data: pagina, error } = await supabase
    .from("marketing_pages")
    .upsert(
      { organization_id: p.orgId, module_key: chave, title: tituloDaPaginaDoMotor(p.motor) },
      { onConflict: "organization_id,module_key" },
    )
    .select("id")
    .single();
  if (error || !pagina) return { chave, criada: false };
  const { error: erroRascunho } = await supabase.from("marketing_page_drafts").upsert(
    {
      page_id: (pagina as { id: string }).id,
      organization_id: p.orgId,
      blocks: blocosDoMotor(p.motor, p.dados),
      updated_by: p.userId,
    },
    { onConflict: "page_id" },
  );
  return { chave, criada: !erroRascunho };
}
