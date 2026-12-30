import { observeServiceOrigin } from "@/lib/atendimento/origem";
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { emitLeadActivity, stageChangeReason } from "@/lib/leads/activity-emitter";
import { registraFalhaDeAtividade } from "@/lib/leads/activity-write-failure";
import {
  recusaDeCamposObrigatorios,
  settingsDoFunil,
  validaCamposExigidos,
} from "@/lib/leads/campos-exigidos";
import type { Transicao } from "@/lib/agenda/laco";

/**
 * Espelha a transição de um agendamento (`calendar_appointments.status`) no
 * funil do CRM — MESMO padrão opt-in de `handoff-stage-move.ts`: a ponte é o
 * `slug` da etapa, e pipeline sem a etapa correspondente não muda de
 * comportamento nenhum (`sem_etapa_mapeada`, igual a `sem_etapa_de_handoff`).
 *
 * ⚠️ SÓ `pending`, `confirmed` E `completed` MOVEM O CARD, de propósito. As demais
 * transições (`rescheduled`, `cancelled`, `no_show`) não têm entrada no mapa:
 * cancelar ou faltar a UM compromisso não é o negócio esfriando — o cliente pode
 * remarcar, e quem decide que o negócio morreu continua sendo o agente
 * (`crm_stages.agent_stage_hint = 'lost'`) ou um humano arrastando o card, nunca o
 * agendamento sozinho.
 *
 * `completed` (a reunião aconteceu) leva o negócio a `reuniao-realizada`, e SÓ PARA
 * A FRENTE: um negócio que já está em negociação não volta uma etapa porque
 * alguém registrou o resultado de uma reunião antiga. O que acontece DEPOIS da
 * reunião (comprou, negociando, perdido) é decisão da pessoa — "comprou" abre o
 * pagamento, que é o que fecha a venda.
 */
export const SLUG_ETAPA_POR_TRANSICAO: Partial<Record<Transicao, string>> = {
  pending: "agendamento-solicitado",
  confirmed: "agendado",
  completed: "reuniao-realizada",
};

/** As transições que nunca puxam o negócio para trás. */
const SO_PARA_FRENTE: ReadonlySet<Transicao> = new Set<Transicao>(["completed"]);

export interface ResultadoDoMovimentoDeAgendamento {
  moveu: boolean;
  motivo:
    | "movido"
    | "transicao_nao_mapeada"
    | "sem_etapa_mapeada"
    | "ja_esta_la"
    | "lead_nao_encontrado"
    | "lead_fechado"
    /** O negócio já está numa etapa adiante da que a transição pediria. */
    | "ja_adiante"
    | "conflito_humano"
    /**
     * A etapa de agendamento exige CAMPOS que o negócio não tem (issue #1536) —
     * a MESMA régua do arrasto, do lote e do agente. Sem este rótulo, marcar um
     * horário seria a porta de trás da exigência: duas respostas para a mesma
     * pergunta, o defeito da #917 com outro nome.
     */
    | "campos_obrigatorios"
    | "falha_de_escrita"
    | "indisponivel";
  /** Só quando `motivo` é `campos_obrigatorios` — o que falta, em frase. */
  detalhe?: string;
}

export async function moverLeadParaEtapaDeAgendamento(
  admin: SupabaseClient,
  input: {
    organizationId: string;
    leadId: string;
    transicao: Transicao;
  },
): Promise<ResultadoDoMovimentoDeAgendamento> {
  const slugAlvo = SLUG_ETAPA_POR_TRANSICAO[input.transicao];
  if (!slugAlvo) {
    return { moveu: false, motivo: "transicao_nao_mapeada" };
  }

  const { data: lead, error: erroLead } = await admin
    .from("crm_leads")
    // `custom_fields` e `won_reason` são lidos POR CAUSA da régua de campos
    // obrigatórios (#1536): sem eles, `validaCamposExigidos` só veria ausência.
    .select("id, pipeline_id, stage_id, contact_id, status, custom_fields, won_reason")
    .eq("id", input.leadId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  if (erroLead) {
    logger.warn("[appointment-stage-move] leitura do lead falhou", {
      lead_id: input.leadId,
      organization_id: input.organizationId,
      error: erroLead.message,
    });
    return { moveu: false, motivo: "indisponivel" };
  }
  if (!lead) {
    return { moveu: false, motivo: "lead_nao_encontrado" };
  }
  const leadRow = lead as {
    id: string;
    pipeline_id: string;
    stage_id: string;
    contact_id: string | null;
    status: string;
    custom_fields: Record<string, unknown> | null;
    won_reason: string | null;
  };

  // Negócio já fechado (ganho/perdido) não volta a se mexer por causa de um
  // agendamento — moveria um card que a organização já considera encerrado.
  if (leadRow.status !== "open") {
    return { moveu: false, motivo: "lead_fechado" };
  }

  const { data: etapaData, error: erroEtapa } = await admin
    .from("crm_stages")
    .select("id, name, is_won, is_lost, position")
    .eq("pipeline_id", leadRow.pipeline_id)
    .eq("slug", slugAlvo)
    .eq("is_archived", false)
    .maybeSingle();
  if (erroEtapa) {
    logger.warn("[appointment-stage-move] leitura da etapa alvo falhou", {
      lead_id: leadRow.id,
      organization_id: input.organizationId,
      error: erroEtapa.message,
    });
    return { moveu: false, motivo: "indisponivel" };
  }
  let etapa = etapaData;
  if (!etapa && slugAlvo.includes("-")) {
    const { data: etapaLegada, error: erroLegada } = await admin
      .from("crm_stages")
      .select("id, name, is_won, is_lost, position")
      .eq("pipeline_id", leadRow.pipeline_id)
      .eq("slug", slugAlvo.replace(/-/g, "_"))
      .eq("is_archived", false)
      .maybeSingle();
    if (erroLegada) {
      logger.warn("[appointment-stage-move] leitura da etapa alvo (slug legado) falhou", {
        lead_id: leadRow.id,
        organization_id: input.organizationId,
        error: erroLegada.message,
      });
      return { moveu: false, motivo: "indisponivel" };
    }
    if (etapaLegada) {
      etapa = etapaLegada;
    }
  }
  if (!etapa) {
    return { moveu: false, motivo: "sem_etapa_mapeada" };
  }
  const etapaRow = etapa as {
    id: string;
    name: string;
    is_won?: boolean | null;
    is_lost?: boolean | null;
    position?: number | null;
  };

  if (leadRow.stage_id === etapaRow.id) {
    return { moveu: false, motivo: "ja_esta_la" };
  }

  // Nome (e posição) da etapa de origem: enfeita a timeline e, nas transições que só andam para
  // a frente, diz se o negócio já passou do destino. Erro descartado de propósito, mesmo
  // raciocínio de `agent-stage-sync.ts` e `handoff-stage-move.ts`: sem ela só se perde o enfeite.
  const { data: origem } = await admin
    .from("crm_stages")
    .select("name, position")
    .eq("id", leadRow.stage_id)
    .maybeSingle();
  const posicaoDaOrigem = (origem as { position?: number | null } | null)?.position;
  if (
    SO_PARA_FRENTE.has(input.transicao) &&
    typeof posicaoDaOrigem === "number" &&
    typeof etapaRow.position === "number" &&
    posicaoDaOrigem >= etapaRow.position
  ) {
    return { moveu: false, motivo: "ja_adiante" };
  }

  return moverLeadParaEtapa(admin, {
    organizationId: input.organizationId,
    leadRow,
    etapaRow,
    origem: origem as { name: string } | null,
    motivoDoMovimento: `agendamento:${input.transicao}`,
    sourceModule: "agenda",
    actorId: "appointment-stage-move",
    metadataExtra: { transicao: input.transicao },
  });
}

/** O que `moverLeadParaEtapa` precisa saber de quem pede o movimento. */
export interface PedidoDeMovimento {
  organizationId: string;
  leadRow: {
    id: string;
    pipeline_id: string;
    stage_id: string;
    contact_id: string | null;
    status: string;
    custom_fields: Record<string, unknown> | null;
    won_reason: string | null;
  };
  etapaRow: { id: string; name: string; is_won?: boolean | null; is_lost?: boolean | null };
  origem: { name: string } | null;
  /** Vai no `payload.motivo_do_movimento` da atividade. */
  motivoDoMovimento: string;
  /** `source_module` da atividade (agenda, cadencia…). */
  sourceModule: string;
  /** Também é o `id` do ator e o `source` do evento. */
  actorId: string;
  /** Quem pediu, quando foi uma pessoa: a linha do tempo mostra o nome dela. */
  actorUserId?: string;
  metadataExtra?: Record<string, unknown>;
}

/**
 * O movimento em si, com a régua de campos obrigatórios, a atividade na timeline e o evento
 * `lead.stage_changed` — o mesmo para a Agenda e para o fim da cadência.
 */
export async function moverLeadParaEtapa(
  admin: SupabaseClient,
  pedido: PedidoDeMovimento,
): Promise<ResultadoDoMovimentoDeAgendamento> {
  const { organizationId, leadRow, etapaRow, origem, motivoDoMovimento, sourceModule, actorId } =
    pedido;
  const metadataExtra = pedido.metadataExtra ?? {};
  // ── A RÉGUA DE CAMPOS OBRIGATÓRIOS (issue #1536) ────────────────────────────
  //
  // Agendar também move `stage_id`, então a pergunta é a MESMA do arrasto, do
  // lote e do agente (`validaCamposExigidos`): entrar nesta etapa exige campo
  // que o negócio não tem? Sem esta linha, marcar um horário seria a porta de
  // trás da régua — duas respostas para a mesma pergunta, o defeito da #917 com
  // outro nome. A recusa não move, devolve o motivo e deixa `detalhe` com a
  // frase do que falta. O rastro é o warn DESTE módulo: o chamador não lê o
  // retorno.
  const settings = await settingsDoFunil(admin, leadRow.pipeline_id);
  const vereditoDeCampos = validaCamposExigidos({
    lead: leadRow as unknown as Record<string, unknown>,
    settingsDoFunil: settings,
    destino: {
      stageId: etapaRow.id,
      desfecho: etapaRow.is_won ? "won" : etapaRow.is_lost ? "lost" : null,
    },
  });
  if (vereditoDeCampos.faltando.length > 0) {
    const detalhe = recusaDeCamposObrigatorios(vereditoDeCampos.faltando, null).mensagem;
    // Nenhum chamador lê o retorno (só tratam exceção): este warn é o único rastro.
    logger.warn("[stage-move] etapa exige campos; card não movido", {
      lead_id: leadRow.id,
      organization_id: organizationId,
      detalhe,
    });
    return { moveu: false, motivo: "campos_obrigatorios", detalhe };
  }

  const serviceOrigin = await observeServiceOrigin(admin, organizationId, leadRow.contact_id);
  const { data: atualizadas, error: erroUpdate } = await admin
    .from("crm_leads")
    .update({ stage_id: etapaRow.id })
    .eq("id", leadRow.id)
    // Trava otimista pelo estágio de ORIGEM: se um humano moveu o card entre a
    // leitura e a escrita, a decisão dele vence.
    .eq("stage_id", leadRow.stage_id)
    .select("id");
  if (erroUpdate) {
    logger.warn("[stage-move] update de stage_id falhou", {
      lead_id: leadRow.id,
      organization_id: organizationId,
      error: erroUpdate.message,
    });
    return { moveu: false, motivo: "falha_de_escrita" };
  }
  if ((atualizadas ?? []).length === 0) {
    return { moveu: false, motivo: "conflito_humano" };
  }

  const atividade = await emitLeadActivity(admin, {
    organizationId: organizationId,
    leadId: leadRow.id,
    contactId: leadRow.contact_id,
    type: "stage_changed",
    sourceModule,
    sourceId: leadRow.id,
    actor: pedido.actorUserId
      ? { type: "user", id: pedido.actorUserId }
      : { type: "webhook_source", id: actorId },
    reason: stageChangeReason((origem as { name: string } | null)?.name ?? null, etapaRow.name),
    payload: { motivo_do_movimento: motivoDoMovimento, de: leadRow.stage_id, para: etapaRow.id },
  });
  if (!atividade.ok) {
    await registraFalhaDeAtividade(admin, {
      organizationId: organizationId,
      leadId: leadRow.id,
      tipo: "stage_changed",
      origem: "lib/leads/appointment-stage-move",
      erro: atividade.error,
    });
  }

  // Mesmo evento que `agent-stage-sync.ts` e `handoff-stage-move.ts` emitem ao
  // mover o card — para que regras de automação e follow-up que escutam
  // `lead.stage_changed` reajam igual, seja qual for a mão que moveu o card.
  const { error: erroEvento } = await admin.rpc(
    "emit_event" as never,
    {
      p_event_type: "lead.stage_changed",
      p_entity_kind: "crm_lead",
      p_entity_id: leadRow.id,
      p_payload: {
        service_origin: serviceOrigin,
        pipeline_id: leadRow.pipeline_id,
        from_stage_id: leadRow.stage_id,
        to_stage_id: etapaRow.id,
        status: leadRow.status,
      },
      p_metadata: { actor_kind: "system", source: actorId, ...metadataExtra },
      p_organization_id: organizationId,
    } as never,
  );
  if (erroEvento) {
    logger.error("[stage-move] emit_event lead.stage_changed falhou", {
      lead_id: leadRow.id,
      organization_id: organizationId,
      error: (erroEvento as { message?: string }).message ?? String(erroEvento),
    });
  }

  return { moveu: true, motivo: "movido" };
}
