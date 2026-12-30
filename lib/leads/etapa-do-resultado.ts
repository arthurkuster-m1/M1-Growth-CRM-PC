import type { SupabaseClient } from "@supabase/supabase-js";

import { moverLeadParaEtapa } from "@/lib/leads/appointment-stage-move";

/**
 * O resultado da prospecção muda o status do lead: leva-o para a etapa escolhida na configuração.
 * De fábrica só avança (quem já está qualificado não volta porque não atendeu uma ligação). Ganho,
 * perda e desqualificação ficam de fora: pedem pagamento ou motivo, e têm o próprio caminho.
 */
export async function levarParaAEtapaDoResultado(
  admin: SupabaseClient,
  p: {
    organizationId: string;
    leadId: string;
    etapaId: string;
    podeVoltar: boolean;
    userId: string;
  },
): Promise<{ atual: string | null; recusa: string | null }> {
  const { data: lead } = await admin
    .from("crm_leads")
    .select("id, pipeline_id, stage_id, contact_id, status, custom_fields, won_reason")
    .eq("organization_id", p.organizationId)
    .eq("id", p.leadId)
    .maybeSingle();
  if (!lead) return { atual: null, recusa: null };
  const atual = lead.stage_id as string;
  if (lead.status !== "open" || atual === p.etapaId) return { atual, recusa: null };

  const { data: etapas } = await admin
    .from("crm_stages")
    .select("id, name, position, is_won, is_lost, qualification")
    .eq("organization_id", p.organizationId)
    .eq("pipeline_id", lead.pipeline_id)
    .eq("is_archived", false)
    .in("id", [atual, p.etapaId]);
  const alvo = etapas?.find((e) => e.id === p.etapaId);
  const origem = etapas?.find((e) => e.id === atual);
  if (!alvo || alvo.is_won || alvo.is_lost || alvo.qualification === "disqualified")
    return { atual, recusa: "A etapa escolhida não existe mais neste funil." };
  if (!p.podeVoltar && origem && Number(alvo.position) < Number(origem.position))
    return { atual, recusa: null };

  const r = await moverLeadParaEtapa(admin, {
    organizationId: p.organizationId,
    leadRow: lead as Parameters<typeof moverLeadParaEtapa>[1]["leadRow"],
    etapaRow: alvo,
    origem: origem ? { name: origem.name as string } : null,
    motivoDoMovimento: "prospeccao:resultado",
    sourceModule: "prospeccao",
    actorId: "prospeccao",
    actorUserId: p.userId,
  });
  if (r.moveu) return { atual: p.etapaId, recusa: null };
  return { atual, recusa: r.detalhe ?? "Tente mudar o status à mão." };
}
