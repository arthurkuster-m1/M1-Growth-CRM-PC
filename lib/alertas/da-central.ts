/** Um aviso da Central (`agent_inbox_items`) no formato único de alerta. */
import type { AgentInboxItem } from "@/hooks/ai/useAgentInbox";
import type { InboxKind } from "@/lib/agent-engine/db/repository";
import { resumoDoAlerta } from "@/lib/ai/alerta-resumo";

import { impressao, type Alerta, type TomDoAlerta } from "./alertas";

const TOM: Record<string, TomDoAlerta> = { critical: "alta", warn: "media", info: "info" };

/**
 * O nome da linha quando o aviso não é de uma pessoa nem de algo com nome próprio. O `Record`
 * cobra: aviso novo sem nome aqui = erro de build. `other` usa o próprio título.
 */
const DO_SISTEMA = {
  case_stale: "Atendimento",
  canal_mudo_sem_numero: "Canal do WhatsApp",
  appointment_outcome_required: "Agenda",
  appointment_recovery_review: "Agenda",
  qr_rescan: "WhatsApp",
  routing_unassigned: "Atendimento",
  job_dead: "Tarefas automáticas",
  event_dead: "Eventos recebidos",
  budget_exceeded: "Orçamento de IA",
  budget_warning: "Orçamento de IA",
  handoff: "Atendimento",
  followup_dead: "Follow-up",
  snooze_expired: "Atendimento",
  next_action_ambiguous: "Oportunidades",
  risk_backlog_seeded: "Oportunidades",
  reactivation_expired: "Oportunidades",
  capabilities_missing: "Assistente de IA",
  message_send_stuck: "Mensagens",
  channel_template_review: "Modelos do WhatsApp",
  channel_number_alert: "Número do WhatsApp",
  midia_nao_lida: "Assistente de IA",
  promise_unfulfilled: "Atendimento",
  contact_proposal_expired: "Dados de contato",
  aviso_de_caso_nao_entregue: "Atendimento",
  conhecimento_nao_indexado: "Base de conhecimento",
  voice_call_missed: "Ligações",
  followup_sem_agente: "Follow-up",
  jev_pedido_de_humano: "Atendimento",
  jev_parar_de_receber: "Atendimento",
  proposta_pronta_para_revisao: "Propostas",
  org_reativada: "Conversas",
  other: "",
} as const satisfies Record<InboxKind, string>;

const VERIFICAR = {
  pessoa: "Verificar lead",
  conexao: "Verificar conexão",
  agente: "Verificar assistente",
  fluxo: "Verificar follow-up",
  material: "Verificar material",
} as const;

export function alertaDaCentral(
  item: AgentInboxItem,
  empresa: string | null = null,
  t: (texto: string) => string = (s) => s,
): Alerta {
  const avulso = item.kind === "other";
  const resumo = resumoDoAlerta(item.kind);
  const assunto = item.assunto ?? null;
  const destino = item.destination;
  // O registro do aviso ou, sem ele, a página do assunto.
  const lugar = destino?.estado === "disponivel" ? destino : destino?.pagina;
  const doSistema = (DO_SISTEMA as Record<string, string>)[item.kind] || "";
  // Título e corpo são linhas gravadas com dado de gente: saem como vieram, nunca por `t()`.
  const titulo = assunto?.nome || (doSistema ? t(doSistema) : item.title);
  const rotulo = avulso || !doSistema ? (assunto ? item.title : t("Conferir")) : t(resumo.curto);

  const dados = assunto
    ? [
        { rotulo: t(assunto.tipo === "pessoa" ? "Lead" : "Nome"), valor: assunto.nome },
        { rotulo: t("Telefone"), valor: assunto.telefone },
        { rotulo: t("Oportunidade"), valor: assunto.negocio?.titulo ?? "" },
        { rotulo: t("Etapa"), valor: assunto.negocio?.onde ?? "" },
      ]
    : [];
  if (empresa) dados.push({ rotulo: t("Cliente"), valor: empresa });
  const vistos = new Set<string>();

  return {
    id: item.id,
    chave: `${item.id}:${impressao(`${item.created_at}|${item.title}|${item.body ?? ""}`)}`,
    // Sem nome próprio, os avisos do mesmo tipo se juntam; os avulsos, só se forem iguais.
    assunto: assunto?.chave ?? (doSistema ? `tipo:${item.kind}` : `titulo:${item.title}`),
    titulo,
    rotulo,
    rotuloDoGrupo: t(assunto ? VERIFICAR[assunto.tipo] : "Verificar"),
    tom: TOM[item.severity] ?? "info",
    // Sem repetir: a oportunidade costuma se chamar pelo nome ou pelo telefone do lead.
    dados: dados.filter(({ valor }) => {
      if (!valor || vistos.has(valor)) return false;
      vistos.add(valor);
      return true;
    }),
    ficha: assunto?.ficha
      ? { rotulo: t(assunto.ficha.rotulo), href: assunto.ficha.href }
      : undefined,
    frase: item.title,
    textos: [
      avulso ? "" : t(resumo.oQueE),
      item.body ?? "",
      t(destino?.orientacao ?? item.orientacao ?? ""),
    ].filter(Boolean),
    botoes: lugar ? [{ rotulo: t(lugar.rotulo), href: lugar.href }] : [],
    quando: item.created_at,
  };
}
