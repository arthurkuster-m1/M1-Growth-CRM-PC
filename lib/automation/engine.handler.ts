import { createAdminClient } from "@/lib/supabase/admin";
import type { EventHandler } from "@/lib/event-log/dispatcher";
import { canalDoEventoDesativado } from "@/lib/channels/desativado";
import { protecoesDaEmpresa } from "@/lib/automation/protecoes";
import { AUTOMATION_CONSUMER_KEY, runAutomationForEvent } from "@/lib/automation/engine";
import { TRIGGER_EVENTS } from "@/lib/schemas/webhooks";
// Importa os executores para que se registrem (side-effect imports — Tasks 9-11):
import "@/lib/automation/actions/register-all";

export const automationRulesHandler: EventHandler = {
  key: AUTOMATION_CONSUMER_KEY,
  naOrgParada: "pula",
  // Assina EXATAMENTE o que a tela deixa escolher. Enquanto esta lista era
  // escrita à mão ao lado de `TRIGGER_EVENTS`, um gatilho novo podia existir no
  // seletor e não chegar aqui — e aí a regra é salva, o evento acontece e nada
  // roda, sem erro nem log.
  events: [...TRIGGER_EVENTS],
  async handle(row) {
    const admin = createAdminClient();
    // Canal DESATIVADO (#2329) — o vazamento DE VERDADE desta issue: uma regra
    // com gatilho `message.received` disparava um webhook HTTP de SAÍDA para
    // fora com mensagem de um canal que o operador desligou. A guarda vai ANTES
    // do motor, porque é lá que a regra casa e o `fetch` sai.
    if (await canalDoEventoDesativado(admin, row.organization_id, row.payload)) {
      return {
        consumer_key: AUTOMATION_CONSUMER_KEY,
        status: "skipped",
        detail: "canal_desativado",
      };
    }
    // «Pausar todas»: nada começa. O evento passa; o que ele faria não é refeito ao retomar.
    if ((await protecoesDaEmpresa(admin, row.organization_id)).pausadas) {
      return {
        consumer_key: AUTOMATION_CONSUMER_KEY,
        status: "skipped",
        detail: "automacoes_pausadas",
      };
    }
    return runAutomationForEvent(admin, row);
  },
};
