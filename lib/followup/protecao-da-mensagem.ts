/**
 * O que as proteções das automações (`lib/automation/protecoes.ts`) dizem sobre a mensagem de um diagrama: pode sair,
 * tem de esperar (pausa ou limite do dia) ou só é simulada (modo de teste).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { esperaPeloLimite, protecoesDaEmpresa } from "@/lib/automation/protecoes";

export type ProtecaoDaMensagem =
  { tipo: "esperar"; ate: string; motivo: string } | { tipo: "simular" } | null;

export async function protecaoDaMensagem(
  admin: SupabaseClient,
  organizationId: string,
  contactId: string | null,
): Promise<ProtecaoDaMensagem> {
  const estado = await protecoesDaEmpresa(admin, organizationId);
  if (estado.modoDeTeste) return { tipo: "simular" };
  const espera = await esperaPeloLimite(admin, organizationId, contactId, estado);
  return espera ? { tipo: "esperar", ...espera } : null;
}

/** O evento que o histórico mostra no lugar do envio, no modo de teste. */
export function eventoDaSimulacao(texto: string | null): Record<string, unknown> {
  return {
    action_type: texto ? "send_whatsapp_message" : "mensagem_do_fluxo",
    status: "skipped",
    detail: {
      reason: "modo_de_teste",
      ...(texto ? { texto: texto.slice(0, 2000) } : {}),
    },
  };
}
