/**
 * O CATÁLOGO DE GATILHOS — o que pode começar uma automação, por categoria. Fonte única dos nomes que a pessoa lê
 * (lista, seletor, diagrama): três listas de rótulos já conviveram aqui, cada tela chamando a mesma coisa por um
 * nome.
 *
 * ═══ O QUE FICOU DE FORA, E POR QUÊ ═══
 *
 * O follow-up antigo tinha três gatilhos que repetem outros: `lead_created` (= Lead novo), `stage_change` (= Lead
 * mudou de etapa) e `appointment_no_show` (= Faltou ao horário). Automação que já os usa continua funcionando e
 * aparece com o nome certo (`GATILHOS_ANTIGOS`); só não se escolhem mais.
 */
import type { TRIGGER_EVENTS } from "@/lib/schemas/webhooks";

export type EventoDeGatilho = (typeof TRIGGER_EVENTS)[number];

export const CATEGORIAS_DE_GATILHO = [
  {
    id: "crm",
    titulo: "CRM e funil",
    descricao: "O lead entrou, andou no funil, foi ganho ou perdido",
  },
  {
    id: "clientes",
    titulo: "Clientes e listas",
    descricao: "Quem sumiu, quem está devendo, quem está numa lista",
  },
  { id: "tags", titulo: "Tags", descricao: "Alguém ganhou uma tag" },
  { id: "conversa", titulo: "WhatsApp e conversa", descricao: "Mensagens, respostas e silêncio" },
  { id: "agenda", titulo: "Agenda", descricao: "Horário marcado, confirmado, remarcado ou falta" },
  {
    id: "datas",
    titulo: "Rotina e datas",
    descricao: "A cada tantas horas ou dias, no aniversário e em datas do lead",
  },
  { id: "ia", titulo: "Inteligência artificial", descricao: "O que o agente de IA faz ou pede" },
  { id: "outras", titulo: "Outras", descricao: "Iniciada por outra automação" },
] as const;

export type CategoriaDeGatilho = (typeof CATEGORIAS_DE_GATILHO)[number]["id"];

/** Como o gatilho é guardado: um evento do CRM, ou um acompanhamento da conversa. */
export type ReferenciaDoGatilho =
  | { tipo: "evento"; evento: EventoDeGatilho }
  | { tipo: "conversa"; kind: "silence" | "inbound_after_silence" | "case_opened" | "webhook" }
  | { tipo: "rotina" };

export interface GatilhoDoCatalogo {
  id: string;
  categoria: CategoriaDeGatilho;
  titulo: string;
  descricao: string;
  icone: string;
  ref: ReferenciaDoGatilho;
}

const ev = (
  evento: EventoDeGatilho,
  categoria: CategoriaDeGatilho,
  icone: string,
  titulo: string,
  descricao: string,
): GatilhoDoCatalogo => ({
  id: evento,
  categoria,
  titulo,
  descricao,
  icone,
  ref: { tipo: "evento", evento },
});

export const GATILHOS: readonly GatilhoDoCatalogo[] = [
  ev(
    "lead.created",
    "crm",
    "UserPlus",
    "Lead novo",
    "Chegou por formulário, anúncio, WhatsApp ou cadastro",
  ),
  ev(
    "lead.stage_changed",
    "crm",
    "Kanban",
    "Lead mudou de etapa",
    "Entrou numa etapa do funil que você escolhe",
  ),
  ev(
    "lead.stage_stale",
    "crm",
    "Hourglass",
    "Lead parado na etapa",
    "Ficou dias sem sair do lugar",
  ),
  ev("lead.won", "crm", "Handshake", "Negócio ganho", "A venda foi fechada"),
  ev("lead.lost", "crm", "XCircle", "Negócio perdido", "A venda não aconteceu"),
  ev(
    "lead.reopened",
    "crm",
    "ArrowsClockwise",
    "Negócio reaberto",
    "Estava ganho ou perdido e voltou",
  ),
  ev("lead.assigned", "crm", "UserCircle", "Responsável mudou", "O lead passou para outra pessoa"),
  ev(
    "contact.inactive",
    "clientes",
    "Hourglass",
    "Cliente sumido",
    "Há tantos dias sem falar, visitar ou comprar, inclusive quem já comprou",
  ),
  ev(
    "contact.in_list",
    "clientes",
    "ListChecks",
    "Clientes de uma lista",
    "Uma lista sua ou um filtro: compraram, não compraram, parcela atrasada…",
  ),
  ev(
    "lead.tag_added",
    "tags",
    "Tag",
    "Lead ganhou uma tag",
    "Na ficha, na lista de clientes ou no card do funil",
  ),
  ev(
    "message.received",
    "conversa",
    "ChatCircle",
    "Mensagem recebida",
    "O cliente escreveu, com qualquer texto ou só com uma palavra",
  ),
  {
    id: "silence",
    categoria: "conversa",
    titulo: "Cliente parou de responder",
    descricao: "Conta minutos desde a última fala dele. Bom para chamar de volta",
    icone: "ClockCountdown",
    ref: { tipo: "conversa", kind: "silence" },
  },
  {
    id: "inbound_after_silence",
    categoria: "conversa",
    titulo: "Cliente voltou a falar",
    descricao: "Escreveu depois de muito tempo sumido",
    icone: "ArrowBendUpLeft",
    ref: { tipo: "conversa", kind: "inbound_after_silence" },
  },
  ev(
    "lead.silent_for",
    "conversa",
    "Clock",
    "Conversa parada há um tempo",
    "Horas ou dias sem mensagem, do cliente ou da equipe. Bom para cobrar a equipe",
  ),
  ev(
    "message.failed",
    "conversa",
    "Warning",
    "Mensagem não foi entregue",
    "O WhatsApp recusou ou falhou",
  ),
  ev(
    "appointment.created",
    "agenda",
    "CalendarPlus",
    "Horário marcado",
    "Um compromisso entrou na agenda",
  ),
  ev(
    "appointment.upcoming",
    "agenda",
    "Hourglass",
    "Horário chegando",
    "Tantas horas antes do compromisso, para quem não confirmou",
  ),
  ev(
    "appointment.confirmed",
    "agenda",
    "CalendarCheck",
    "Horário confirmado",
    "O cliente ou a equipe confirmou",
  ),
  ev(
    "appointment.rescheduled",
    "agenda",
    "CalendarDots",
    "Horário remarcado",
    "Mudou de dia ou de hora",
  ),
  ev(
    "appointment.cancelled",
    "agenda",
    "CalendarX",
    "Horário cancelado",
    "O compromisso saiu da agenda",
  ),
  ev(
    "appointment.completed",
    "agenda",
    "CheckCircle",
    "Compareceu",
    "A equipe marcou como realizado",
  ),
  ev(
    "appointment.no_show",
    "agenda",
    "WarningCircle",
    "Faltou ao horário",
    "A equipe marcou como falta",
  ),
  {
    id: "rotina",
    categoria: "datas",
    titulo: "Rotina",
    descricao: "A cada tantas horas ou dias, em dias da semana ou em dias do mês",
    icone: "ArrowsClockwise",
    ref: { tipo: "rotina" },
  },
  ev("contact.birthday", "datas", "Cake", "Aniversário", "No dia do aniversário do contato"),
  ev(
    "lead.date_field_due",
    "datas",
    "CalendarBlank",
    "Data guardada no lead",
    "Dias antes ou depois de uma data do funil: vacina, retorno, vencimento",
  ),
  {
    id: "case_opened",
    categoria: "ia",
    titulo: "A IA pediu ajuda",
    descricao: "O agente disse que precisa de uma pessoa",
    icone: "Robot",
    ref: { tipo: "conversa", kind: "case_opened" },
  },
  {
    id: "webhook",
    categoria: "outras",
    titulo: "Iniciada por outra automação",
    descricao: "Só começa quando outra automação usa o passo «Iniciar outra automação»",
    icone: "FlowArrow",
    ref: { tipo: "conversa", kind: "webhook" },
  },
];

/** Gatilhos antigos que repetem outro: mostrados com o nome certo, sem poder ser escolhidos. */
const GATILHOS_ANTIGOS: Record<string, Omit<GatilhoDoCatalogo, "ref">> = {
  lead_created: {
    id: "lead_created",
    categoria: "crm",
    titulo: "Lead novo",
    descricao: "",
    icone: "UserPlus",
  },
  "contact.tag_added": {
    id: "contact.tag_added",
    categoria: "tags",
    titulo: "Contato ganhou uma tag",
    descricao: "",
    icone: "Tag",
  },
  stage_change: {
    id: "stage_change",
    categoria: "crm",
    titulo: "Lead entrou na etapa",
    descricao: "",
    icone: "Kanban",
  },
  appointment_no_show: {
    id: "appointment_no_show",
    categoria: "agenda",
    titulo: "Faltou ao horário",
    descricao: "",
    icone: "WarningCircle",
  },
};

const POR_ID = new Map(GATILHOS.map((g) => [g.id, g]));

export function gatilhoPorId(id: string): GatilhoDoCatalogo | undefined {
  return POR_ID.get(id);
}

/** O gatilho de um `trigger_config` gravado; `null` = ainda não escolhido. */
export function gatilhoDoConfig(config: unknown): Omit<GatilhoDoCatalogo, "ref"> | null {
  if (!config || typeof config !== "object") return null;
  const { kind, params } = config as { kind?: unknown; params?: { event_type?: unknown } };
  const id = kind === "event" ? params?.event_type : kind;
  if (typeof id !== "string" || id === "manual") return null;
  return POR_ID.get(id) ?? GATILHOS_ANTIGOS[id] ?? null;
}

/** O `trigger_config` com que um gatilho recém-escolhido nasce. */
export function configInicialDoGatilho(g: GatilhoDoCatalogo): Record<string, unknown> {
  if (g.ref.tipo === "evento") {
    const config =
      g.ref.evento === "lead.silent_for"
        ? { dias: 24, unidade: "horas", direcao: "sem_atendimento" }
        : g.ref.evento === "lead.stage_stale"
          ? { dias: 5 }
          : g.ref.evento === "appointment.upcoming"
            ? { horas: 3, so_sem_confirmacao: true }
            : g.ref.evento === "contact.inactive"
            ? { filtro: { sumido_ha_dias: 30, agendamento: "sem_marcado" }, repetir_dias: 0 }
            : g.ref.evento === "contact.in_list"
              ? { lista_id: null, filtro: {}, repetir_dias: 0 }
              : undefined;
    return {
      kind: "event",
      params: { event_type: g.ref.evento, conditions: [], ...(config ? { config } : {}) },
    };
  }
  if (g.ref.tipo === "rotina") {
    return { kind: "rotina", params: { frequencia: "dias", a_cada: 1, hora: "09:00", conditions: [] } };
  }
  if (g.ref.kind === "silence") {
    return { kind: "silence", params: { threshold_minutes: 60 }, cancel_on_reply: true };
  }
  if (g.ref.kind === "inbound_after_silence") {
    return { kind: "inbound_after_silence", params: { threshold_minutes: 43_200 } };
  }
  return { kind: g.ref.kind };
}
