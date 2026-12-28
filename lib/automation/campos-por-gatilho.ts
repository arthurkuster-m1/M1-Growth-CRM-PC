/**
 * OS CAMPOS QUE CADA GATILHO DEIXA FILTRAR: a lista que o formulário do gatilho oferece. O que falta aqui é
 * automação que dispara para quem não devia (sem "Etapa de destino", "mudou de etapa" vale para QUALQUER etapa).
 */
import type { TRIGGER_EVENTS } from "@/lib/schemas/webhooks";

type Op = "eq" | "neq" | "contains";

export interface CampoDoGatilho {
  value: string;
  label: string;
  op: Op;
  kind?: "stage";
  /**
   * O campo guarda uma LISTA (tags). Em lista, `contains` é pertinência — a tag
   * inteira, sem diferenciar caixa (decisão do dono, #956) —, e chamar isso de
   * "contém" na tela promete o que o motor não faz: quem lê "contém Google"
   * espera pegar `Google Ads`. O rótulo vira "tem a tag" só nesses campos.
   */
  lista?: true;
}

const LEAD_FIELDS: CampoDoGatilho[] = [
  { value: "lead.title", label: "Nome do lead", op: "eq" },
  { value: "lead.tags", label: "Tags do lead", op: "contains", lista: true },
  // utm_* entram pelo webhook em source_metadata (decisão da rota inbound),
  // não em custom_fields — o path aqui tem que apontar pra onde o dado mora.
  { value: "lead.source_metadata.utm_source", label: "Origem (utm_source)", op: "eq" },
  // Os quatro níveis que a ficha do contato mostra, com as MESMAS palavras —
  // dois vocabulários para o mesmo dado fariam o operador montar a regra sobre
  // um campo e ler o resultado em outro.
  { value: "lead.source_metadata.utm_campaign", label: "Campanha (utm_campaign)", op: "eq" },
  { value: "lead.source_metadata.utm_adset", label: "Conjunto (utm_adset)", op: "eq" },
  { value: "lead.source_metadata.utm_ad", label: "Anúncio (utm_ad)", op: "eq" },
  {
    value: "lead.source_metadata.utm_placement",
    label: "Posicionamento (utm_placement)",
    op: "eq",
  },
];
const STAGE_FIELD: CampoDoGatilho = {
  value: "event.to_stage_id",
  label: "Etapa de destino",
  op: "eq",
  kind: "stage",
};
const MESSAGE_FIELDS: CampoDoGatilho[] = [
  { value: "event.body_preview", label: "Texto da mensagem", op: "contains" },
  // "Mandou N mensagens": igual a N dispara uma vez só por conversa (só há uma 3ª mensagem).
  { value: "conversation.inbound_count", label: "Nº da mensagem do cliente na conversa", op: "eq" },
  { value: "contact.tags", label: "Tags do contato", op: "contains", lista: true },
];
const CONTACT_FIELDS: CampoDoGatilho[] = [
  { value: "contact.tags", label: "Tags do contato", op: "contains", lista: true },
  { value: "contact.name", label: "Nome do contato", op: "contains" },
];
const TAG_ADDED_FIELD: CampoDoGatilho = {
  value: "event.added_tags",
  label: "Tag adicionada",
  op: "contains",
  lista: true,
};

/**
 * O tipo vem do PAYLOAD, não da linha do compromisso, e é de propósito: a linha
 * guarda `event_type_id`, um uuid que ninguém digita numa condição. O nome
 * viajou no evento justamente para caber aqui, e `contém` resolve o caso real
 * ("Manutenção" pega as três).
 */
const AGENDAMENTO_FIELDS: CampoDoGatilho[] = [
  { value: "event.event_type_name", label: "Tipo de atendimento", op: "contains" },
  { value: "contact.tags", label: "Tags do contato", op: "contains", lista: true },
];

/** Quem a rotina percorre: os leads em aberto, filtrados por onde estão e pelas tags. */
export const CAMPOS_DA_ROTINA: CampoDoGatilho[] = [
  LEAD_FIELDS[1]!,
  { value: "lead.stage_id", label: "Etapa do lead", op: "eq", kind: "stage" },
  LEAD_FIELDS[0]!,
  ...LEAD_FIELDS.slice(2),
];

// ponytail: etapa de destino usa o funil default (cobre o caso comum de 1
// funil); se o produto ganhar múltiplos funis relevantes aqui, trocar por um
// seletor de funil antes do de etapa.
export const CAMPOS_POR_GATILHO: Record<(typeof TRIGGER_EVENTS)[number], CampoDoGatilho[]> = {
  "lead.created": LEAD_FIELDS,
  "lead.stage_changed": [...LEAD_FIELDS, STAGE_FIELD],
  // #1528 — os quatro do encerramento/reabertura/atribuição: as condições são
  // as do NEGÓCIO (é dele o desfecho). O motivo da perda não é condição — quem
  // filtra por motivo de perda filtra o campo livre na própria etapa/linha; o
  // que dá para filtrar aqui é o que o lead é (funil, tags, origem).
  "lead.won": LEAD_FIELDS,
  "lead.lost": LEAD_FIELDS,
  "lead.reopened": LEAD_FIELDS,
  "lead.assigned": LEAD_FIELDS,
  "message.received": MESSAGE_FIELDS,
  // O que a regra quer filtrar numa falha é o MOTIVO (só o 131047, só o
  // timeout) e de QUEM é o contato — `event.erro.codigo` é o mesmo valor que a
  // coluna `messages.error_code` grava, então quem compara com o webhook da
  // Meta compara com o mesmo texto aqui.
  "message.failed": [
    { value: "event.erro.codigo", label: "Código do erro", op: "eq" },
    { value: "contact.tags", label: "Tags do contato", op: "contains", lista: true },
  ],
  "lead.tag_added": [...LEAD_FIELDS, TAG_ADDED_FIELD],
  "contact.tag_added": [TAG_ADDED_FIELD],
  "appointment.upcoming": AGENDAMENTO_FIELDS,
  "appointment.created": AGENDAMENTO_FIELDS,
  "appointment.confirmed": AGENDAMENTO_FIELDS,
  "appointment.rescheduled": AGENDAMENTO_FIELDS,
  "appointment.cancelled": AGENDAMENTO_FIELDS,
  // Mesmos campos dos irmãos (#1612): quem filtra o desfecho quer filtrar por
  // QUEM é o contato e de QUEM é o atendimento — "só a Limpeza, e só quem tem
  // a tag cliente". A situação em si NÃO vira condição: ela é o gatilho. Um
  // gatilho "compareceu" com a condição "situação = compareceu" é uma regra
  // que só pode ser verdadeira, e que parece filtro sem filtrar nada.
  "appointment.completed": AGENDAMENTO_FIELDS,
  "appointment.no_show": AGENDAMENTO_FIELDS,
  // O aniversário não tem campo próprio para filtrar: o que a organização quer
  // decidir é sobre QUEM faz aniversário, e não sobre a data. Por isso os campos
  // são os do contato — "só quem tem a tag cliente", tipicamente.
  "contact.birthday": CONTACT_FIELDS,
  "contact.inactive": CONTACT_FIELDS,
  "contact.in_list": CONTACT_FIELDS,
  // A data do funil dispara sobre o NEGÓCIO, então as condições são as do lead:
  // "só os que estão com a etiqueta vip", "só o que veio do Instagram". O
  // campo de data em si NÃO entra como condição — quem o escolhe é a
  // configuração do gatilho, logo acima.
  "lead.date_field_due": LEAD_FIELDS,
  // #1540 — gatilhos por TEMPO: o N e a direção são da CONFIGURAÇÃO do gatilho,
  // não da condição. Como condição sobra o que a regra sempre quis filtrar —
  // funil (via etapa/tags) e tags do contato.
  "lead.silent_for": LEAD_FIELDS,
  "lead.stage_stale": [...LEAD_FIELDS, STAGE_FIELD],
};
