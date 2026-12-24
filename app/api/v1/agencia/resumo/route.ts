/**
 * GET /api/v1/agencia/resumo  a situação de cada cliente num pedido só: campanhas ativas (investido e leads no
 * período), avisos abertos e se as automações estão pausadas ou em teste.
 * O service role só entra depois de `autorizarAgencia`; toda consulta é recortada pelos clientes da pessoa.
 */
import { autorizarAgencia } from "@/lib/agencia/rota-da-agencia";
import type { ClienteNoResumo } from "@/lib/agencia/resumo";
import { fail, ok } from "@/lib/api/wrappers";
import { CHAVE_DAS_AUTOMACOES } from "@/lib/automation/ai-decide-da-org";
import { lerProtecoes } from "@/lib/automation/protecoes";
import { estadoDasCampanhas } from "@/lib/marketing/estado-das-campanhas";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const db = createAdminClient();
  const [orgs, campanhas] = await Promise.all([
    db.from("organizations").select("id, timezone, currency, settings").in("id", a.ids),
    db
      .from("demand_campaigns")
      .select("id, organization_id, name")
      .in("organization_id", a.ids)
      .eq("status", "ativa")
      .order("position", { ascending: true })
      .limit(1000),
  ]);
  if (orgs.error || campanhas.error) {
    return fail("internal_error", "Erro ao ler a situação dos clientes.", 500, {
      requestId: a.requestId,
    });
  }
  const lista = (campanhas.data ?? []) as Array<{
    id: string;
    organization_id: string;
    name: string;
  }>;
  const clientes: ClienteNoResumo[] = await Promise.all(
    (orgs.data ?? []).map(async (o) => {
      const ativas = lista.filter((c) => c.organization_id === o.id);
      const [estados, avisos] = await Promise.all([
        estadoDasCampanhas(
          db,
          o,
          ativas.map((c) => c.id),
        ),
        db
          .from("agent_inbox_items")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", o.id)
          .eq("status", "open"),
      ]);
      const protecoes = lerProtecoes(
        (o.settings as Record<string, unknown> | null)?.[CHAVE_DAS_AUTOMACOES],
      );
      return {
        id: o.id,
        moeda: o.currency || "BRL",
        campanhas: ativas.map((c) => ({
          id: c.id,
          nome: c.name,
          ...(estados.get(c.id) ?? { investido: 0, leads: 0, de: null, ate: null }),
        })),
        avisos: avisos.count ?? 0,
        automacoes: { pausadas: protecoes.pausadas !== null, modoDeTeste: protecoes.modoDeTeste },
      };
    }),
  );
  return ok({ clientes }, { requestId: a.requestId });
}
