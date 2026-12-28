/**
 * O gatilho «Horário chegando» (`appointment.upcoming`): o relógio transforma o compromisso que se aproxima em
 * evento, uma vez por automação e por horário marcado. É o anti no-show feito nas Automações.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { carregaRegrasDeRelogio } from "@/lib/automation/regras-de-relogio";
import { logger } from "@/lib/logger";

export const GATILHO_CHEGANDO = "appointment.upcoming";
export const HORAS_PADRAO = 3;

export function lerGatilhoChegando(bruto: unknown): { horas: number; soSemConfirmacao: boolean } {
  const c = (bruto ?? {}) as { horas?: unknown; so_sem_confirmacao?: unknown };
  const horas = Math.floor(Number(c.horas));
  return {
    horas: horas >= 1 && horas <= 168 ? horas : HORAS_PADRAO,
    soSemConfirmacao: c.so_sem_confirmacao !== false,
  };
}

/** `comAutomacao`: as empresas que já cuidam disso pelas Automações (a regra fixa de 3h se cala nelas). */
export async function varrerHorarios(
  admin: SupabaseClient,
  agora: Date,
  paradas: ReadonlySet<string>,
): Promise<{ emitidos: number; comAutomacao: Set<string> }> {
  const comAutomacao = new Set<string>();
  let emitidos = 0;
  const regras = await carregaRegrasDeRelogio(admin, [GATILHO_CHEGANDO]);
  if (regras.error) throw new Error(regras.error.message);
  for (const regra of regras.data ?? []) {
    const org = regra.organization_id;
    comAutomacao.add(org);
    if (paradas.has(org)) continue;
    const g = lerGatilhoChegando(regra.trigger_config);
    let consulta = admin
      .from("calendar_appointments")
      .select("id, starts_at, event_type_id")
      .eq("organization_id", org)
      .in("status", ["pending", "confirmed"])
      .gt("starts_at", agora.toISOString())
      .lte("starts_at", new Date(agora.getTime() + g.horas * 3_600_000).toISOString())
      .order("starts_at", { ascending: true })
      .limit(500);
    if (g.soSemConfirmacao) consulta = consulta.is("client_confirmation", null);
    const { data, error } = await consulta;
    // Sem a tabela de avisos (migration 0744) ou sem a coluna: nada a fazer.
    const jaAvisados = await admin
      .from("crm_horarios_disparos")
      .select("appointment_id, starts_at")
      .eq("organization_id", org)
      .eq("regra_id", regra.id)
      .in(
        "appointment_id",
        (data ?? []).map((a) => a.id as string),
      );
    if (error || jaAvisados.error) continue;
    const avisado = new Map(
      (jaAvisados.data ?? []).map((l) => [l.appointment_id as string, Date.parse(l.starts_at)]),
    );
    const novos = (data ?? []).filter(
      (a) => avisado.get(a.id as string) !== Date.parse(a.starts_at as string),
    );
    if (novos.length === 0) continue;
    const tipos = await admin
      .from("calendar_event_types")
      .select("id, name")
      .eq("organization_id", org);
    const nomeDoTipo = new Map((tipos.data ?? []).map((t) => [t.id as string, t.name as string]));
    for (const a of novos) {
      // Marca primeiro: duas rodadas concorrentes não disparam duas vezes.
      const marca = await admin.from("crm_horarios_disparos").upsert(
        {
          regra_id: regra.id,
          appointment_id: a.id,
          organization_id: org,
          starts_at: a.starts_at,
          disparado_em: agora.toISOString(),
        },
        { onConflict: "regra_id,appointment_id" },
      );
      if (marca.error) continue;
      const { error: erro } = await admin.rpc("emit_event", {
        p_organization_id: org,
        p_event_type: GATILHO_CHEGANDO,
        p_entity_kind: "calendar_appointment",
        p_entity_id: a.id,
        p_payload: {
          rule_id: regra.id,
          starts_at: a.starts_at,
          event_type_name: nomeDoTipo.get((a.event_type_id as string | null) ?? "") ?? null,
        },
        p_metadata: { actor_kind: "system", source: "cron/agenda-sem-confirmacao" },
      });
      if (erro) {
        logger.error("[agenda] horário chegando não foi emitido", {
          organization_id: org,
          appointment_id: a.id,
          error: erro.message,
        });
      } else emitidos += 1;
    }
  }
  return { emitidos, comAutomacao };
}
