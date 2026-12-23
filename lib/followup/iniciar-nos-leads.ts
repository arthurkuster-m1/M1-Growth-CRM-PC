/**
 * Começa uma automação numa LISTA de leads: o botão «Executar» (leads escolhidos) e a rotina (leads que cumprem as
 * condições). Mesma inscrição do gatilho por acontecimento, só que sem evento de origem.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import {
  createSupabaseGatilhoEventoDb,
  type MotivoDeNaoComecar,
} from "@/lib/followup/gatilho-evento";
import type { EnrollmentRow } from "@/lib/followup/node-handlers";
import type { SujeitoDoFluxo } from "@/lib/followup/sujeito-do-fluxo";
import { logger } from "@/lib/logger";

const EM_PARALELO = 10;
/** Tempo reservado para quem criou a inscrição andar com ela antes de o relógio poder pegá-la. */
const RESERVA_MS = 120_000;

export interface InicioNosLeads {
  iniciados: number;
  /** Quantos não começaram, por motivo. */
  naoComecaram: Partial<Record<MotivoDeNaoComecar | "falhou", number>>;
  /** As primeiras, reservadas para rodar já (`rodarInscricaoAgora`). */
  reservadas: EnrollmentRow[];
}

function sujeitoDoAlvo(a: AlvoDoGatilho): SujeitoDoFluxo | null {
  if (a.appointment_id) return { kind: "appointment", id: a.appointment_id };
  if (a.lead_id) return { kind: "lead", id: a.lead_id };
  return a.contact_id ? { kind: "contact", id: a.contact_id } : null;
}

export async function iniciarNosLeads(
  admin: SupabaseClient,
  entrada: {
    organizationId: string;
    pointerId: string;
    versionId: string;
    alvos: readonly AlvoDoGatilho[];
    origem: "manual" | "rotina";
    rodadaId: string | null;
    /** Automação que nasceu na tela de Follow-ups: o banco exige contato. */
    exigeContato: boolean;
    /** Quantas reservar para rodar agora. */
    reservar?: number;
  },
): Promise<InicioNosLeads> {
  const { organizationId: org, pointerId, versionId } = entrada;
  const db = createSupabaseGatilhoEventoDb(admin, async () => ({}));
  const r: InicioNosLeads = { iniciados: 0, naoComecaram: {}, reservadas: [] };
  const nao = (m: MotivoDeNaoComecar | "falhou") => {
    r.naoComecaram[m] = (r.naoComecaram[m] ?? 0) + 1;
  };
  const no = await db.carregaNoDeGatilho(org, versionId);
  if (!no) throw new Error("automacao_sem_gatilho_no_desenho");
  const conversa = entrada.exigeContato || no.precisaDeConversa;
  const agente = conversa ? await db.decideAgente(org, pointerId, no.pedeAgente) : null;
  if (agente?.barrado) return { ...r, naoComecaram: { sem_agente: entrada.alvos.length } };

  const comecar = async (alvo: AlvoDoGatilho, posicao: number) => {
    const sujeito = sujeitoDoAlvo(alvo);
    if (!sujeito) return nao("falhou");
    const atendimento =
      conversa && alvo.contact_id ? await db.abreAtendimento(org, alvo.contact_id) : null;
    if (conversa && !atendimento) return nao("sem_conversa");
    const reservada = posicao < (entrada.reservar ?? 0);
    const { inserted, id, linha } = await db.insereEnrollment({
      organization_id: org,
      pointer_id: pointerId,
      version_id: versionId,
      current_node_id: no.id,
      subject: sujeito,
      source_event_id: null,
      atendimento,
      agent_id: agente?.agentId ?? null,
      ...(reservada ? { claimed_until: new Date(Date.now() + RESERVA_MS).toISOString() } : {}),
    });
    if (!inserted) return nao("ja_andando");
    r.iniciados += 1;
    if (reservada && linha) r.reservadas.push(linha);
    if (id) {
      await db.insereEventoDoEnrollment({
        organization_id: org,
        enrollment_id: id,
        node_id: no.id,
        event_type: `enrolled_by_${entrada.origem}`,
        payload: {
          subject_kind: sujeito.kind,
          ...(entrada.rodadaId ? { rodada_id: entrada.rodadaId } : {}),
          dados: alvo.foto,
        },
        idempotency_key: `inicio:${entrada.origem}`,
      });
    }
  };

  for (let i = 0; i < entrada.alvos.length; i += EM_PARALELO) {
    await Promise.all(
      entrada.alvos.slice(i, i + EM_PARALELO).map(async (alvo, j) => {
        try {
          await comecar(alvo, i + j);
        } catch (e) {
          // Um lead com problema não derruba os outros.
          nao("falhou");
          logger.warn("automacao_nao_comecou_no_lead", {
            organization_id: org,
            pointer_id: pointerId,
            error: e instanceof Error ? e.message : String(e),
          });
        }
      }),
    );
  }
  return r;
}
