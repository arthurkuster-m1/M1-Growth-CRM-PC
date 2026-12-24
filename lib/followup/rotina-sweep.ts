/**
 * O relógio do gatilho de ROTINA. A cada minuto, dentro do `followup-flow-worker`: acha as automações de rotina
 * ligadas, vê quais têm hora marcada para agora (`rodadaDevida`), reserva a rodada (a chave é única no banco) e começa
 * a automação em cada lead que cumpre as condições. A rodada fica registrada mesmo quando não acha ninguém.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { leadsDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { CHAVE_DAS_AUTOMACOES } from "@/lib/automation/ai-decide-da-org";
import { lerProtecoes } from "@/lib/automation/protecoes";
import { rodadaDevida, type Rotina } from "@/lib/automation/rotina";
import { logger } from "@/lib/logger";

import { triggerConfigSchema } from "./api-schemas";
import { iniciarNosLeads } from "./iniciar-nos-leads";
import { abrirRodada, fecharRodada, limparRodadasVazias } from "./rodadas";

export const MAX_LEADS_POR_RODADA = 500;
/** Ids guardados por rodada, para a tela listar quem foi encontrado. */
export const MAX_ALVOS_GUARDADOS = 200;

export interface ResumoDaRotina {
  rodadas: number;
  iniciados: number;
  falhas: number;
}

export async function rodarRotinas(admin: SupabaseClient, agora: Date): Promise<ResumoDaRotina> {
  const resumo: ResumoDaRotina = { rodadas: 0, iniciados: 0, falhas: 0 };
  if (agora.getUTCMinutes() === 0) await limparRodadasVazias(admin, agora);

  const { data, error } = await admin
    .from("followup_flow_pointers")
    .select("id, organization_id, active_version_id, trigger_config, surface")
    .in("surface", ["crm_automation", "followup"])
    .eq("status", "active")
    .eq("trigger_config->>kind", "rotina")
    .not("active_version_id", "is", null);
  if (error) throw new Error(error.message);
  const fluxos = data ?? [];
  if (fluxos.length === 0) return resumo;

  const orgs = await admin
    .from("organizations")
    .select("id, timezone, settings")
    .in("id", [...new Set(fluxos.map((f) => f.organization_id as string))]);
  if (orgs.error) throw new Error(orgs.error.message);
  const fusos = new Map(
    (orgs.data ?? []).map((o) => [o.id as string, o.timezone as string | null]),
  );

  const pausadas = new Set(
    (orgs.data ?? [])
      .filter((o) => {
        const settings = o.settings as Record<string, unknown> | null;
        return lerProtecoes(settings?.[CHAVE_DAS_AUTOMACOES]).pausadas !== null;
      })
      .map((o) => o.id as string),
  );

  for (const f of fluxos) {
    const org = f.organization_id as string;
    // «Pausar todas»: a hora marcada passa sem abrir rodada.
    if (pausadas.has(org)) continue;
    const pointer = f.id as string;
    let rodadaId: string | null = null;
    try {
      const lido = triggerConfigSchema.safeParse(f.trigger_config);
      if (!lido.success || lido.data.kind !== "rotina") continue;
      const chave = rodadaDevida(
        lido.data.params as Rotina,
        agora,
        fusos.get(org) ?? "America/Sao_Paulo",
      );
      if (!chave) continue;
      const aberta = await abrirRodada(admin, {
        organization_id: org,
        pointer_id: pointer,
        origem: "rotina",
        chave,
      });
      if ("repetida" in aberta) continue;
      // Sem a trava gravada, cada minuto dos próximos 15 rodaria de novo: melhor não rodar.
      if ("erro" in aberta) throw new Error(aberta.erro);
      rodadaId = aberta.id;

      const { alvos, cortado } = await leadsDoGatilho(admin, org, f.trigger_config, {
        limite: MAX_LEADS_POR_RODADA,
        agora,
      });
      const r = await iniciarNosLeads(admin, {
        organizationId: org,
        pointerId: pointer,
        versionId: f.active_version_id as string,
        alvos,
        origem: "rotina",
        rodadaId,
        exigeContato: f.surface !== "crm_automation",
      });
      await fecharRodada(admin, org, rodadaId, {
        encontrados: alvos.length,
        iniciados: r.iniciados,
        motivo: alvos.length === 0 ? "ninguem" : null,
        dados: {
          alvos: alvos.slice(0, MAX_ALVOS_GUARDADOS).map(idsDoAlvo),
          nao_comecaram: r.naoComecaram,
          cortado,
        },
      });
      resumo.rodadas += 1;
      resumo.iniciados += r.iniciados;
    } catch (e) {
      // Uma automação com defeito não para as outras.
      resumo.falhas += 1;
      const motivo = e instanceof Error ? e.message : String(e);
      logger.error("automacao_rotina_falhou", {
        organization_id: org,
        pointer_id: pointer,
        motivo,
      });
      if (rodadaId) await fecharRodada(admin, org, rodadaId, { motivo: "falhou" });
    }
  }
  return resumo;
}

export const idsDoAlvo = (a: {
  contact_id: string | null;
  lead_id: string | null;
  appointment_id: string | null;
}) => ({ contact_id: a.contact_id, lead_id: a.lead_id, appointment_id: a.appointment_id });
