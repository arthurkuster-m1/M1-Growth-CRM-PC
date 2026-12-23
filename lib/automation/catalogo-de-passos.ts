/**
 * O CATÁLOGO DE PASSOS — o que uma automação pode fazer depois do gatilho. Cada item diz que nó do grafo ele é
 * (`tipo`) e com que configuração nasce. Vários nascem INCOMPLETOS de propósito (sem canal, sem etapa): o editor
 * abre a janela do passo na hora e marca o que falta.
 *
 * Um jeito só de fazer cada coisa: `move_lead`, `edit_lead_tag` e `internal_task` (do follow-up antigo) fazem o
 * mesmo que as ações daqui; automação que já os tem continua, mas não se criam mais.
 */
import type { NodeType } from "@/lib/followup/graph-schema";

export const GRUPOS_DE_PASSO = [
  { id: "mensagens", titulo: "Mensagens" },
  { id: "logica", titulo: "Esperar e decidir" },
  { id: "crm", titulo: "CRM" },
  { id: "equipe", titulo: "Equipe" },
  { id: "integracoes", titulo: "Anúncios e integrações" },
] as const;

export type GrupoDePasso = (typeof GRUPOS_DE_PASSO)[number]["id"];

export interface PassoDoCatalogo {
  id: string;
  grupo: GrupoDePasso;
  titulo: string;
  descricao: string;
  icone: string;
  tipo: NodeType;
  config: () => Record<string, unknown>;
}

const acao = (
  type: string,
  grupo: GrupoDePasso,
  icone: string,
  titulo: string,
  descricao: string,
  config: Record<string, unknown>,
): PassoDoCatalogo => ({
  id: type,
  grupo,
  titulo,
  descricao,
  icone,
  tipo: "crm_action",
  config: () => ({ action: { type, config: structuredClone(config) } }),
});

export const PASSOS: readonly PassoDoCatalogo[] = [
  acao(
    "send_whatsapp_message",
    "mensagens",
    "WhatsappLogo",
    "Enviar WhatsApp",
    "Texto pronto, pelo número que você escolher",
    {
      channel_session_id: "",
      template: "",
    },
  ),
  {
    id: "action",
    grupo: "mensagens",
    titulo: "Responder na conversa",
    descricao: "Na conversa já aberta: texto, modelo aprovado ou escrito pela IA",
    icone: "PaperPlaneTilt",
    tipo: "action",
    config: () => ({ mode: "text", body: "" }),
  },
  acao(
    "send_ai_message",
    "mensagens",
    "Sparkle",
    "Mensagem escrita pela IA",
    "Você diz o objetivo e o agente escreve",
    {
      agent_id: "",
      channel_session_id: "",
      instruction: "",
    },
  ),
  {
    id: "wait",
    grupo: "logica",
    titulo: "Esperar",
    descricao: "Minutos, horas ou dias antes do próximo passo",
    icone: "Clock",
    tipo: "wait",
    config: () => ({ mode: "fixed", duration_ms: 86_400_000 }),
  },
  {
    id: "condition",
    grupo: "logica",
    titulo: "Se… senão",
    descricao: "Segue caminhos diferentes pela etapa ou pela tag",
    icone: "GitBranch",
    tipo: "condition",
    config: () => ({ combinator: "and", checks: [{ field: "tag", op: "eq", value: "" }] }),
  },
  {
    id: "match_reply",
    grupo: "logica",
    titulo: "Esperar a resposta",
    descricao: "Um caminho para cada resposta do cliente, e um para quem não responde",
    icone: "ChatsCircle",
    tipo: "match_reply",
    config: () => ({
      branches: [{ id: "br_sim", label: "Sim", op: "contains", pattern: "sim" }],
      grace_timeout_ms: 86_400_000,
    }),
  },
  {
    id: "ai_classify",
    grupo: "logica",
    titulo: "A IA entende a resposta",
    descricao: "A IA lê o que o cliente disse e escolhe o caminho",
    icone: "Brain",
    tipo: "ai_classify",
    config: () => ({
      classes: ["Interessado", "Sem interesse"],
      grace_timeout_ms: 86_400_000,
      target: "last_reply",
    }),
  },
  acao("add_tag", "crm", "Tag", "Adicionar tag", "Uma ou mais tags do cadastro, na ficha do lead", { tags: [] }),
  acao(
    "create_or_move_lead",
    "crm",
    "Funnel",
    "Mover de etapa",
    "Leva o lead para a etapa; cria o negócio se não existir",
    {
      pipeline_id: "",
      stage_id: "",
    },
  ),
  acao(
    "assign_owner",
    "crm",
    "UserCircle",
    "Definir responsável",
    "Passa o lead para alguém da equipe",
    { user_id: "" },
  ),
  acao(
    "create_task",
    "equipe",
    "ListChecks",
    "Criar tarefa",
    "Um lembrete para a equipe, sem mensagem ao cliente",
    {
      titulo: "Falar com {{contact.name}}",
      vence_em_dias: 0,
      atribuir_a: "dono_do_lead",
      prioridade: "medium",
    },
  ),
  acao(
    "apply_task_plan",
    "equipe",
    "ClipboardText",
    "Aplicar plano de tarefas",
    "Várias tarefas de uma vez, na ordem",
    {
      plano_id: "",
    },
  ),
  acao(
    "send_meta_event",
    "integracoes",
    "FacebookLogo",
    "Enviar evento para a Meta",
    "Avisa o Pixel (CAPI) o que aconteceu com o lead do anúncio",
    {
      evento: "",
    },
  ),
  acao(
    "call_webhook",
    "integracoes",
    "WebhooksLogo",
    "Avisar outro sistema",
    "Manda os dados para o n8n ou outra ferramenta",
    { url: "" },
  ),
  acao(
    "start_message_flow",
    "integracoes",
    "FlowArrow",
    "Iniciar outra automação",
    "Uma automação cujo gatilho é «Iniciada por outra automação»",
    {
      flow_pointer_id: "",
    },
  ),
];

/** Passos que só existem em automações antigas, ou que não se criam pela tela. */
const PASSOS_ANTIGOS: Record<string, { titulo: string; icone: string; grupo: GrupoDePasso }> = {
  move_lead: { titulo: "Mover de etapa", icone: "Funnel", grupo: "crm" },
  edit_lead_tag: { titulo: "Adicionar tag", icone: "Tag", grupo: "crm" },
  internal_task: { titulo: "Criar tarefa", icone: "ListChecks", grupo: "equipe" },
  repeat: { titulo: "Repetir", icone: "ArrowsClockwise", grupo: "logica" },
  end: { titulo: "Fim", icone: "Flag", grupo: "logica" },
  ai_decide: { titulo: "A IA decide", icone: "Brain", grupo: "logica" },
};

const POR_ID = new Map(PASSOS.map((p) => [p.id, p]));

export function passoPorId(id: string): PassoDoCatalogo | undefined {
  return POR_ID.get(id);
}

/** A identidade (nome, ícone, grupo) de um nó do grafo. */
export function identidadeDoPasso(
  tipo: string,
  config: unknown,
): { id: string; titulo: string; icone: string; grupo: GrupoDePasso } {
  const id =
    tipo === "crm_action"
      ? String((config as { action?: { type?: unknown } })?.action?.type ?? "")
      : tipo;
  const p = POR_ID.get(id) ?? PASSOS_ANTIGOS[id];
  return p
    ? { id, titulo: p.titulo, icone: p.icone, grupo: p.grupo }
    : { id, titulo: "Passo", icone: "Lightning", grupo: "crm" };
}
