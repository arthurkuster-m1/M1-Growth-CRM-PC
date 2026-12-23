/**
 * EXECUTAR UM PASSO SOZINHO, a partir do editor: roda só ele, para os leads escolhidos, e devolve o que saiu de cada
 * um. É de verdade (a mensagem é enviada, a tag é gravada), pelas mesmas funções que a automação ligada usa; o que
 * não existe é a inscrição, então o passo que depende da conversa (esperar a resposta) só roda na automação inteira.
 */
import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { lerFoto } from "@/lib/automation/foto-do-lead";
import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { fraseDoMotivo } from "@/lib/automation/motivos-de-parada";
import type { ActionResultDetail } from "@/lib/automation/types";
import { saidaDaAcao, type FotoDoLead, type SaidaDoPasso } from "@/lib/automation/variaveis";
import { adiarAcaoDeCrm, executarAcaoDeCrm } from "@/lib/followup/acao-de-crm";
import { createSupabaseAdminClient } from "@/lib/followup/engine";
import type { FlowEdge, FlowNode } from "@/lib/followup/graph-schema";
import { ramoDaCondicao } from "@/lib/followup/node-handlers";
import type { SujeitoDoFluxo } from "@/lib/followup/sujeito-do-fluxo";
import { logger } from "@/lib/logger";

export type ResultadoDoTeste = "ok" | "pulou" | "falhou";

export interface ItemTestado {
  contact_id: string | null;
  lead_id: string | null;
  appointment_id: string | null;
  resultado: ResultadoDoTeste;
  explicacao: string | null;
  /** O lead depois do passo. */
  foto: FotoDoLead;
  /** O que o passo produziu (a mensagem enviada, a escolha da IA). */
  saida: SaidaDoPasso;
  /** Por qual saída ele seguiu; `null` = a única. */
  ramo: FlowEdge["condition"] | null;
}

const SO_NA_AUTOMACAO =
  "Este passo depende da conversa e só funciona com a automação inteira. Use «Executar» no topo.";

export async function testarPasso(
  admin: SupabaseClient,
  entrada: {
    organizationId: string;
    pointerId: string;
    no: FlowNode;
    alvos: ReadonlyArray<AlvoDoGatilho & { passos: Record<string, SaidaDoPasso> }>;
  },
): Promise<ItemTestado[]> {
  const itens: ItemTestado[] = [];
  // Um por vez: o ritmo de envio do número é o mesmo da automação ligada.
  for (const alvo of entrada.alvos) {
    itens.push(await testarNoLead(admin, entrada, alvo));
  }
  return itens;
}

async function testarNoLead(
  admin: SupabaseClient,
  { organizationId, pointerId, no }: { organizationId: string; pointerId: string; no: FlowNode },
  alvo: AlvoDoGatilho & { passos: Record<string, SaidaDoPasso> },
): Promise<ItemTestado> {
  const base = {
    contact_id: alvo.contact_id,
    lead_id: alvo.lead_id,
    appointment_id: alvo.appointment_id,
    foto: alvo.foto,
    saida: {},
    ramo: null,
  };
  const subject: SujeitoDoFluxo | null = alvo.lead_id
    ? { kind: "lead", id: alvo.lead_id }
    : alvo.contact_id
      ? { kind: "contact", id: alvo.contact_id }
      : null;
  const item = {
    organization_id: organizationId,
    enrollment_id: randomUUID(),
    contact_id: alvo.contact_id,
    subject,
  };
  const db = createSupabaseAdminClient(admin);

  try {
    let r: ActionResultDetail | void = undefined;
    switch (no.type) {
      case "condition": {
        const fatos = await db.loadLeadFactsDoSujeito?.(organizationId, subject);
        if (!fatos) return { ...base, resultado: "falhou", explicacao: "O lead não existe mais." };
        const classe = Object.values(alvo.passos).findLast((s) => s.classe)?.classe ?? null;
        const ramo = ramoDaCondicao(no.config, { ...fatos, steps_taken: 0, last_outcome: classe });
        return { ...base, resultado: "ok", explicacao: null, ramo };
      }
      case "wait":
        return {
          ...base,
          resultado: "ok",
          explicacao: "No teste não há espera: o lead segue direto.",
        };
      case "crm_action": {
        const acao = {
          ...item,
          pointer_id: pointerId,
          node_id: no.id,
          source_event_id: null,
          action: no.config.action,
          indice: 0,
          acoes: [no.config.action],
          passos: alvo.passos,
        } as Parameters<typeof executarAcaoDeCrm>[1];
        const ate = await adiarAcaoDeCrm(admin, acao);
        if (ate) {
          return {
            ...base,
            resultado: "pulou",
            explicacao:
              "Fora do horário de envio do número ou no limite do dia. Na automação ligada, sai sozinho quando puder.",
          };
        }
        r = await executarAcaoDeCrm(admin, acao);
        break;
      }
      case "internal_task":
        r = await db.criarTarefaInterna?.({ ...item, config: no.config, passos: alvo.passos });
        break;
      case "move_lead":
        r = await db.moverLeadNoFunil?.({ ...item, config: no.config });
        break;
      case "edit_lead_tag":
        r = await db.editarTagDoLead?.({ ...item, config: no.config });
        break;
      default:
        return { ...base, resultado: "pulou", explicacao: SO_NA_AUTOMACAO };
    }
    const status = r?.status ?? "success";
    return {
      ...base,
      resultado: status === "success" ? "ok" : status === "failed" ? "falhou" : "pulou",
      explicacao: status === "success" ? null : fraseDoMotivo(r?.detail, r?.error),
      saida: r ? saidaDaAcao(r.type, r.detail) : {},
      foto:
        (await lerFoto(admin, organizationId, {
          contactId: alvo.contact_id,
          leadId: alvo.lead_id,
        })) ?? alvo.foto,
    };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    logger.warn("automacao_teste_de_passo_falhou", {
      organization_id: organizationId,
      pointer_id: pointerId,
      node_id: no.id,
      error,
    });
    return { ...base, resultado: "falhou", explicacao: fraseDoMotivo(undefined, error) };
  }
}
