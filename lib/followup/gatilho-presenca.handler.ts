import { protecoesDaEmpresa } from "@/lib/automation/protecoes";
import type { EventHandler } from "@/lib/event-log/dispatcher";
import { createAdminClient } from "@/lib/supabase/admin";

export const followupGatilhoPresencaHandler: EventHandler = {
  key: "followup-gatilho-presenca.v1",
  naOrgParada: "pula",
  events: ["appointment.outcome_confirmed"],
  async handle(row) {
    const admin = createAdminClient();
    if ((await protecoesDaEmpresa(admin, row.organization_id)).pausadas) {
      return { consumer_key: this.key, status: "skipped", detail: "automacoes_pausadas" };
    }
    const { data, error } = await admin.rpc("fn_appointment_recover", {
      p_org: row.organization_id,
      p_event: row.id,
    });
    return {
      consumer_key: this.key,
      status: error ? "error" : "ok",
      detail: error ? `Recuperação indisponível: ${error.message}` : String(data?.result),
    };
  },
};
