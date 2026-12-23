/**
 * GET /api/v1/tags/existentes — o cadastro de tags da empresa (para escolher em vez de digitar), mais usadas
 * primeiro: as que estão em algum lead, as que têm categoria e as que uma automação usa (a tag criada no editor
 * passa a existir para todas as telas ao salvar). Viewer+.
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { lerConfigDeCategorias } from "@/lib/tags/categorias";
import { tagsDasAutomacoes } from "@/lib/tags/tags-das-automacoes";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  const supabase = await createClient();
  const org = authz.org.orgId;
  const comTags = (tabela: "contacts" | "crm_leads") =>
    supabase
      .from(tabela)
      .select("tags")
      .eq("organization_id", org)
      .not("tags", "eq", "{}")
      .limit(5000);
  const [contatos, negocios, empresa, fluxos] = await Promise.all([
    comTags("contacts"),
    comTags("crm_leads"),
    supabase.from("organizations").select("settings").eq("id", org).maybeSingle(),
    supabase
      .from("followup_flow_pointers")
      .select("trigger_config, draft_graph")
      .eq("organization_id", org),
  ]);
  if (contatos.error) {
    return fail("internal_error", "Erro ao carregar as tags.", 500, { requestId });
  }
  const contagem = new Map<string, number>();
  const conhecidas = new Set<string>();
  const somar = (tag: string, n: number) => {
    // As demais fontes só completam: "VIP" do lead e "vip" da categoria são a mesma.
    if (n === 0 && conhecidas.has(tag.toLowerCase())) return;
    conhecidas.add(tag.toLowerCase());
    contagem.set(tag, (contagem.get(tag) ?? 0) + n);
  };
  for (const c of (contatos.data ?? []) as Array<{ tags: string[] | null }>) {
    for (const tag of c.tags ?? []) somar(tag, 1);
  }
  for (const l of (negocios.data ?? []) as Array<{ tags: string[] | null }>) {
    for (const tag of l.tags ?? []) somar(tag, 0);
  }
  for (const f of fluxos.data ?? []) for (const tag of tagsDasAutomacoes(f)) somar(tag, 0);
  for (const tag of Object.keys(lerConfigDeCategorias(empresa.data?.settings ?? null).tags)) {
    somar(tag, 0);
  }
  const tags = [...contagem.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
  return ok({ tags }, { requestId });
}
