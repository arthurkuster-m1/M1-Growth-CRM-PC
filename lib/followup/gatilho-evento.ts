/**
 * Gatilho EVENTO (`trigger_config.kind='event'`) — o gatilho único das AUTOMAÇÕES DE CRM
 * (`surface='crm_automation'`), Fase 2c do motor único (docs/PLANO-MOTOR-UNICO-M1.md).
 *
 * EVENT-DRIVEN, irmão de `gatilho-lead.ts` e `gatilho-etapa.ts`, mas genérico: o fato é qualquer linha do
 * `event_log` que o motor de regras já escutava (`TRIGGER_EVENTS`). Este arquivo reaproveita as MESMAS guardas
 * do motor de regras — anti-laço (`caused_by_rule`), entidade esperada por gatilho (sem rodar 2x o mesmo fato),
 * contato pessoal e condições — e inscreve o fluxo no SUJEITO do evento (lead, contato ou compromisso). Só o
 * fluxo que CONVERSA com o cliente (espera a resposta, a IA lê) nasce também com contato e conversa.
 *
 * Eventos APONTADOS (`payload.rule_id`, os relógios por tempo e data) só inscrevem o fluxo de mesmo id.
 *
 * Um fluxo vivo por (fluxo, sujeito): `23505` → `skipped_existing`. Trigger Postgres nunca faz HTTP: quem consome
 * é o drain do `event_log`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ServiceBoundary } from "@/lib/atendimento/fronteira";
import { beginServiceAtOrigin } from "@/lib/atendimento/origem";
import { evaluateConditions, type RuleCondition } from "@/lib/automation/conditions";
import { entidadeDoEvento } from "@/lib/automation/engine";
import { regraDoEvento } from "@/lib/automation/gatilho-de-data-do-funil";
import type { EventRow } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";
import { ENTIDADE_ESPERADA_POR_GATILHO } from "@/lib/schemas/webhooks";
import { triggerConfigSchema } from "./api-schemas";
import {
  createSupabaseFollowupGateDb,
  decidirAgenteDoEnrollmentAutomatico,
  noDeGatilhoDoGrafo,
} from "./agent-followup-gate";
import { flowGraphSchema } from "./graph-schema";
import type { EnrollmentRow } from "./node-handlers";
import { abrirRodada } from "./rodadas";
import { grafoPrecisaDeConversa, type SujeitoDoFluxo } from "./sujeito-do-fluxo";

export interface PointerDeEvento {
  id: string;
  organization_id: string;
  active_version_id: string;
  conditions: RuleCondition[];
  /** Roda sempre com contato e conversa, mesmo que nenhum passo converse. */
  exigeContato?: boolean;
  /** Quanto depois do acontecimento começar. Ausente = na hora. */
  atrasoMinutos?: number;
}

/** Por que o acontecimento não virou execução: vai para o histórico da automação. */
export type MotivoDeNaoComecar = "condicao" | "sem_conversa" | "sem_agente" | "ja_andando";

/**
 * Tag posta na PESSOA (ficha, lista de clientes) ou no NEGÓCIO (card): para quem montou «Lead ganhou uma tag» é a
 * mesma coisa. O gatilho antigo «Contato ganhou uma tag» continua ouvindo só a pessoa.
 */
export function gatilhoOuve(doFluxo: string, doEvento: string): boolean {
  return (
    doFluxo === doEvento || (doFluxo === "lead.tag_added" && doEvento === "contact.tag_added")
  );
}

/** O mesmo clique pode gravar a tag na pessoa e no negócio: o segundo evento não começa a automação de novo. */
const JANELA_DE_REPETICAO_MS = 10 * 60_000;

export interface GatilhoEventoDb {
  /** `soEste`: o evento é apontado para UM fluxo (relógios) — só ele vale. */
  carregaPointersDeEvento(
    orgId: string,
    eventType: string,
    soEste?: string,
  ): Promise<PointerDeEvento[]>;
  /** O contexto que as condições leem (lead, contato, compromisso, evento) — o mesmo do motor de regras. */
  carregaContexto(row: EventRow): Promise<Record<string, unknown>>;
  carregaNoDeGatilho(
    orgId: string,
    versionId: string,
  ): Promise<{ id: string; pedeAgente: boolean; precisaDeConversa: boolean } | null>;
  /**
   * A conversa do contato, aberta (ou reaberta) agora. `null` = não há como falar com ele (sem canal, sem
   * telefone). Só é chamada para fluxo que conversa.
   */
  abreAtendimento(orgId: string, contactId: string): Promise<ServiceBoundary | null>;
  /** O agente de IA que conduz o fluxo; `barrado` quando o fluxo usa IA e nenhum agente publicado o assume. */
  decideAgente(
    orgId: string,
    pointerId: string,
    pedeAgente: boolean,
  ): Promise<{ agentId: string | null; barrado: boolean }>;
  insereEnrollment(input: {
    organization_id: string;
    pointer_id: string;
    version_id: string;
    current_node_id: string;
    subject: SujeitoDoFluxo;
    /** `null` = não nasceu de um evento (botão «Executar», rotina). */
    source_event_id: string | null;
    /** ISO; ausente = agora. */
    comeca_em?: string;
    /** ISO; reserva a inscrição para quem a criou rodar já. */
    claimed_until?: string;
    /** Só em fluxo que conversa com o cliente. */
    atendimento: ServiceBoundary | null;
    agent_id: string | null;
  }): Promise<{ inserted: boolean; id: string | null; linha?: EnrollmentRow }>;
  /** Este fluxo já começou pela MESMA tag, gravada na outra ponta (pessoa ↔ negócio)? */
  jaVeioPelaOutraPonta?(
    row: EventRow,
    pointerId: string,
    sujeitos: SujeitoDoFluxo[],
  ): Promise<boolean>;
  /** Anota que o gatilho aconteceu e a automação não começou. */
  registraNaoComecou?(
    row: EventRow,
    pointerId: string,
    motivo: MotivoDeNaoComecar,
    sujeito: SujeitoDoFluxo,
    contactId: string | null,
  ): Promise<void>;
  insereEventoDoEnrollment(evento: {
    organization_id: string;
    enrollment_id: string;
    node_id: string;
    event_type: string;
    payload: Record<string, unknown>;
    idempotency_key: string;
  }): Promise<void>;
}

export interface GatilhoEventoSummary {
  /** O evento é um gatilho que este motor entende (passou das guardas). */
  matched: boolean;
  motivo_de_pular?: string;
  pointers_armados: number;
  skipped_condicao: number;
  enrolled: number;
  skipped_existing: number;
  /** O fluxo conversa com o cliente e não há com quem (sem contato ou sem canal). */
  sem_conversa: number;
  /** O fluxo usa IA e nenhum agente publicado o assume. */
  sem_agente: number;
}

export interface GatilhoEventoDeps {
  db: GatilhoEventoDb;
}

const vazio = (): GatilhoEventoSummary => ({
  matched: false,
  pointers_armados: 0,
  skipped_condicao: 0,
  enrolled: 0,
  skipped_existing: 0,
  sem_conversa: 0,
  sem_agente: 0,
});

const texto = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v : null;

/** Quem é o sujeito do evento: o lead, o contato ou o compromisso a que ele se refere. */
export function sujeitoDoEvento(row: EventRow): SujeitoDoFluxo | null {
  const entidade = entidadeDoEvento(row);
  if (entidade === "crm_lead") {
    const id = texto(row.entity_id) ?? texto(row.payload?.lead_id);
    return id ? { kind: "lead", id } : null;
  }
  if (entidade === "contact") {
    const id = texto(row.entity_id);
    return id ? { kind: "contact", id } : null;
  }
  if (entidade === "calendar_appointment") {
    const id = texto(row.entity_id);
    return id ? { kind: "appointment", id } : null;
  }
  if (entidade === "message") {
    const id = texto(row.payload?.contact_id);
    return id ? { kind: "contact", id } : null;
  }
  return null;
}

export async function aplicaGatilhoDeEvento(
  deps: GatilhoEventoDeps,
  row: EventRow,
): Promise<GatilhoEventoSummary> {
  const summary = vazio();
  const pula = (motivo: string): GatilhoEventoSummary => ({ ...summary, motivo_de_pular: motivo });

  // Anti-laço: o que uma regra ou um fluxo de automação gravou não reaciona automações.
  const requestId = row.metadata?.request_id;
  if (
    row.metadata?.caused_by_rule ||
    (typeof requestId === "string" &&
      (requestId.startsWith("rule:") || requestId.startsWith("followup:")))
  ) {
    return pula("caused_by_rule");
  }

  // Evento APONTADO (os relógios por tempo/data): vale só para o fluxo de mesmo id. Para as regras antigas,
  // o `rule_id` é o da regra e aqui não casa com nenhum fluxo — as duas fontes nunca respondem ao mesmo evento.
  const apontado = regraDoEvento(row.payload);

  const esperada = (ENTIDADE_ESPERADA_POR_GATILHO as Record<string, string>)[row.event_type];
  if (!esperada) return pula("evento_sem_gatilho");
  if (entidadeDoEvento(row) !== esperada) return pula("entity_kind_mismatch");

  const sujeito = sujeitoDoEvento(row);
  if (!sujeito) return pula("sem_sujeito");
  summary.matched = true;

  const armados = await deps.db.carregaPointersDeEvento(
    row.organization_id,
    row.event_type,
    apontado ?? undefined,
  );
  summary.pointers_armados = armados.length;
  if (armados.length === 0) return summary;

  const contexto = await deps.db.carregaContexto(row);
  // Contato pessoal (spec 21): evento de pessoal não casa com automação nenhuma.
  if ((contexto.contact as { is_personal?: boolean } | undefined)?.is_personal === true) {
    return { ...summary, matched: false, motivo_de_pular: "contato_pessoal" };
  }

  const idDe = (chave: string) => texto((contexto[chave] as { id?: unknown } | undefined)?.id);
  const contatoId = idDe("contact");
  const naoComecou = async (pointerId: string, motivo: MotivoDeNaoComecar) =>
    deps.db.registraNaoComecou?.(row, pointerId, motivo, sujeito, contatoId);
  const deTag = row.event_type === "lead.tag_added" || row.event_type === "contact.tag_added";
  const daMesmaPessoa: SujeitoDoFluxo[] = [
    ...(contatoId ? [{ kind: "contact" as const, id: contatoId }] : []),
    ...(idDe("lead") ? [{ kind: "lead" as const, id: idDe("lead")! }] : []),
  ];

  for (const pointer of armados) {
    if (!evaluateConditions(pointer.conditions, contexto)) {
      summary.skipped_condicao++;
      await naoComecou(pointer.id, "condicao");
      continue;
    }
    if (
      deTag &&
      daMesmaPessoa.length > 1 &&
      (await deps.db.jaVeioPelaOutraPonta?.(row, pointer.id, daMesmaPessoa))
    ) {
      summary.skipped_existing++;
      continue;
    }
    const noDeGatilho = await deps.db.carregaNoDeGatilho(
      row.organization_id,
      pointer.active_version_id,
    );
    if (!noDeGatilho) continue;

    // Fluxo que conversa: nasce com contato e conversa, e com o agente se algum passo usa IA.
    let atendimento: ServiceBoundary | null = null;
    let agentId: string | null = null;
    if (pointer.exigeContato || noDeGatilho.precisaDeConversa) {
      atendimento = contatoId
        ? await deps.db.abreAtendimento(row.organization_id, contatoId)
        : null;
      if (!atendimento) {
        summary.sem_conversa++;
        await naoComecou(pointer.id, "sem_conversa");
        continue;
      }
      const agente = await deps.db.decideAgente(
        row.organization_id,
        pointer.id,
        noDeGatilho.pedeAgente,
      );
      if (agente.barrado) {
        summary.sem_agente++;
        await naoComecou(pointer.id, "sem_agente");
        continue;
      }
      agentId = agente.agentId;
    }

    const { inserted, id } = await deps.db.insereEnrollment({
      organization_id: row.organization_id,
      pointer_id: pointer.id,
      version_id: pointer.active_version_id,
      current_node_id: noDeGatilho.id,
      subject: sujeito,
      source_event_id: row.id,
      atendimento,
      agent_id: agentId,
      ...(pointer.atrasoMinutos
        ? { comeca_em: new Date(Date.now() + pointer.atrasoMinutos * 60_000).toISOString() }
        : {}),
    });
    if (!inserted) {
      summary.skipped_existing++;
      await naoComecou(pointer.id, "ja_andando");
      continue;
    }
    summary.enrolled++;
    if (id) {
      await deps.db.insereEventoDoEnrollment({
        organization_id: row.organization_id,
        enrollment_id: id,
        node_id: noDeGatilho.id,
        event_type: "enrolled_by_event",
        payload: { event_type: row.event_type, subject_kind: sujeito.kind, event_log_id: row.id },
        idempotency_key: `gatilho-evento:${row.id}`,
      });
    }
  }
  return summary;
}

export function createSupabaseGatilhoEventoDb(
  admin: SupabaseClient,
  contexto: (row: EventRow) => Promise<Record<string, unknown>>,
): GatilhoEventoDb {
  return {
    async carregaPointersDeEvento(orgId, eventType, soEste) {
      const { data, error } = await admin
        .from("followup_flow_pointers")
        .select("id, organization_id, active_version_id, trigger_config, surface")
        .eq("organization_id", orgId)
        .in("surface", ["crm_automation", "followup"])
        .eq("status", "active")
        .not("active_version_id", "is", null);
      if (error) throw new Error(error.message);

      const pointers: PointerDeEvento[] = [];
      for (const row of (data ?? []) as Array<{
        id: string;
        organization_id: string;
        active_version_id: string | null;
        trigger_config: unknown;
        surface: string;
      }>) {
        if (!row.active_version_id) continue;
        if (soEste !== undefined && row.id !== soEste) continue;
        const parsed = triggerConfigSchema.safeParse(row.trigger_config);
        if (!parsed.success || parsed.data.kind !== "event") continue;
        if (!gatilhoOuve(parsed.data.params.event_type, eventType)) continue;
        pointers.push({
          id: row.id,
          organization_id: row.organization_id,
          active_version_id: row.active_version_id,
          conditions: parsed.data.params.conditions as RuleCondition[],
          // Fluxo que nasceu na tela de Follow-ups sempre roda com contato (o banco exige).
          exigeContato: row.surface !== "crm_automation",
          ...(parsed.data.atraso_minutos ? { atrasoMinutos: parsed.data.atraso_minutos } : {}),
        });
      }
      return pointers;
    },

    carregaContexto: contexto,

    async carregaNoDeGatilho(orgId, versionId) {
      const { data, error } = await admin
        .from("followup_flow_versions")
        .select("graph")
        .eq("organization_id", orgId)
        .eq("id", versionId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const graph = flowGraphSchema.parse(data.graph);
      const no = noDeGatilhoDoGrafo(graph);
      return no ? { ...no, precisaDeConversa: grafoPrecisaDeConversa(graph) } : null;
    },

    async abreAtendimento(orgId, contactId) {
      try {
        return await beginServiceAtOrigin(admin, orgId, contactId);
      } catch (error) {
        logger.warn("automacao_sem_conversa", {
          organization_id: orgId,
          contact_id: contactId,
          error: error instanceof Error ? error.message : String(error),
        });
        return null;
      }
    },

    decideAgente: (orgId, pointerId, pedeAgente) =>
      decidirAgenteDoEnrollmentAutomatico(
        createSupabaseFollowupGateDb(admin),
        orgId,
        pointerId,
        pedeAgente,
      ),

    async insereEnrollment(input) {
      const { data, error } = await admin
        .from("followup_enrollments")
        .insert({
          organization_id: input.organization_id,
          pointer_id: input.pointer_id,
          version_id: input.version_id,
          contact_id: input.atendimento?.contact_id ?? null,
          conversation_id: input.atendimento?.conversation_id ?? null,
          service_boundary: input.atendimento,
          subject_kind: input.subject.kind,
          subject_id: input.subject.id,
          source_event_id: input.source_event_id,
          current_node_id: input.current_node_id,
          status: "active",
          // Sem horário próprio, começa AGORA, e quem diz "agora" é o relógio do BANCO (default now()).
          ...(input.comeca_em ? { next_eval_at: input.comeca_em } : {}),
          ...(input.claimed_until ? { claimed_until: input.claimed_until } : {}),
          agent_id: input.agent_id,
        })
        .select("*")
        .maybeSingle();
      if (error) {
        if (error.code === "23505") return { inserted: false, id: null };
        throw new Error(error.message);
      }
      const linha = (data as EnrollmentRow | null) ?? undefined;
      return { inserted: true, id: linha?.id ?? null, linha };
    },

    async jaVeioPelaOutraPonta(row, pointerId, sujeitos) {
      const recentes = await admin
        .from("followup_enrollments")
        .select("source_event_id")
        .eq("organization_id", row.organization_id)
        .eq("pointer_id", pointerId)
        .in(
          "subject_id",
          sujeitos.map((s) => s.id),
        )
        .not("source_event_id", "is", null)
        .gte("started_at", new Date(Date.now() - JANELA_DE_REPETICAO_MS).toISOString());
      if (recentes.error) throw new Error(recentes.error.message);
      const ids = (recentes.data ?? []).map((r) => r.source_event_id as string);
      if (ids.length === 0) return false;
      const eventos = await admin
        .from("event_log")
        .select("event_type, payload")
        .eq("organization_id", row.organization_id)
        .in("id", ids);
      if (eventos.error) throw new Error(eventos.error.message);
      const tagsDe = (p: unknown) => {
        const t = (p as { added_tags?: unknown } | null)?.added_tags;
        return Array.isArray(t) ? t.map((x) => String(x).toLowerCase()) : [];
      };
      const desta = new Set(tagsDe(row.payload));
      return (eventos.data ?? []).some(
        (e) => e.event_type !== row.event_type && tagsDe(e.payload).some((t) => desta.has(t)),
      );
    },

    async registraNaoComecou(row, pointerId, motivo, sujeito, contactId) {
      await abrirRodada(admin, {
        organization_id: row.organization_id,
        pointer_id: pointerId,
        origem: "gatilho",
        chave: `evento:${row.id}`,
        contact_id: contactId,
        encontrados: 1,
        iniciados: 0,
        motivo,
        dados: { evento: row.event_type, alvos: [{ [`${sujeito.kind}_id`]: sujeito.id }] },
      });
    },

    async insereEventoDoEnrollment(evento) {
      const { error } = await admin.from("followup_enrollment_events").insert(evento);
      if (error && error.code !== "23505") throw new Error(error.message);
    },
  };
}
