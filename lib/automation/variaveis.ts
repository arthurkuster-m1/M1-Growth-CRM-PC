/**
 * AS VARIÁVEIS DE UMA AUTOMAÇÃO: os dados que atravessam o fluxo, com o nome que a pessoa lê e a marcação que ela
 * usa nos textos (`{{telefone}}`). Puro: a tela, o motor e o histórico leem daqui.
 *
 * Duas origens: o LEAD (iguais em todos os passos, com o valor da hora) e o que CADA PASSO produziu
 * (`{{passos.<id do passo>.<campo>}}`: o texto enviado, a resposta do cliente, a escolha da IA...).
 */

/** O retrato do lead num instante: é o que um passo recebe e o que ele entrega. */
export interface FotoDoLead {
  contact_id: string | null;
  lead_id: string | null;
  nome: string | null;
  telefone: string | null;
  email: string | null;
  tags: string[];
  etapa: string | null;
  funil: string | null;
  valor: string | null;
  situacao: string | null;
  origem: string | null;
  responsavel: string | null;
  nascimento: string | null;
  /** Os campos personalizados do negócio e do contato. */
  campos: Record<string, string>;
}

/** O que um passo produziu, além do lead: `{ texto: "Oi Ana" }`. */
export type SaidaDoPasso = Record<string, string>;

export interface Variavel {
  /** O que vai entre chaves: `telefone`, `passos.passo-2.texto`. */
  chave: string;
  rotulo: string;
  valor: string;
}

const FIXAS: ReadonlyArray<{
  chave: string;
  rotulo: string;
  le: (f: FotoDoLead) => string | null;
}> = [
  { chave: "nome", rotulo: "Nome", le: (f) => f.nome },
  {
    chave: "primeiro_nome",
    rotulo: "Primeiro nome",
    le: (f) => f.nome?.trim().split(/\s+/)[0] ?? null,
  },
  { chave: "telefone", rotulo: "Telefone", le: (f) => f.telefone },
  { chave: "email", rotulo: "E-mail", le: (f) => f.email },
  { chave: "tags", rotulo: "Tags", le: (f) => f.tags.join(", ") },
  { chave: "etapa", rotulo: "Etapa do funil", le: (f) => f.etapa },
  { chave: "funil", rotulo: "Funil", le: (f) => f.funil },
  { chave: "valor", rotulo: "Valor do negócio", le: (f) => f.valor },
  { chave: "situacao", rotulo: "Situação", le: (f) => f.situacao },
  { chave: "origem", rotulo: "Origem", le: (f) => f.origem },
  { chave: "responsavel", rotulo: "Responsável", le: (f) => f.responsavel },
  { chave: "nascimento", rotulo: "Nascimento", le: (f) => f.nascimento },
];

const NOMES_FIXOS = new Set(FIXAS.map((v) => v.chave));

export const rotuloDoCampo = (chave: string) => {
  const s = chave.replaceAll("_", " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** As variáveis do lead. Sem foto (ninguém rodou ainda), a lista vem com os valores vazios. */
export function variaveisDoLead(
  foto: FotoDoLead | null,
  rotulos: Readonly<Record<string, string>> = {},
): Variavel[] {
  const chaves = [...new Set([...Object.keys(rotulos), ...Object.keys(foto?.campos ?? {})])];
  return [
    ...FIXAS.map(({ chave, rotulo, le }) => ({
      chave,
      rotulo,
      valor: (foto ? le(foto) : null) ?? "",
    })),
    ...chaves
      .filter((c) => /^\w+$/.test(c))
      .map((c) => ({
        // Campo com o mesmo nome de uma variável fixa só se alcança pelo caminho inteiro.
        chave: NOMES_FIXOS.has(c) ? `lead.custom_fields.${c}` : c,
        rotulo: rotulos[c] ?? rotuloDoCampo(c),
        valor: foto?.campos[c] ?? "",
      })),
  ];
}

/** O que cada tipo de passo entrega, para a tela oferecer a variável antes de a automação rodar. */
const PRODUZ: Record<string, ReadonlyArray<{ campo: string; rotulo: string }>> = {
  send_whatsapp_message: [
    { campo: "texto", rotulo: "Mensagem enviada" },
    { campo: "para", rotulo: "Número que recebeu" },
  ],
  send_ai_message: [{ campo: "texto", rotulo: "Mensagem escrita pela IA" }],
  match_reply: [{ campo: "resposta", rotulo: "Resposta do cliente" }],
  ai_classify: [{ campo: "classe", rotulo: "O que a IA entendeu" }],
  ai_decide: [{ campo: "escolha", rotulo: "Escolha da IA" }],
  add_tag: [{ campo: "tags_novas", rotulo: "Tags adicionadas" }],
  create_task: [{ campo: "titulo", rotulo: "Título da tarefa" }],
  call_webhook: [{ campo: "codigo", rotulo: "Código da resposta" }],
  send_meta_event: [{ campo: "evento", rotulo: "Evento enviado" }],
};

/** O passo pelo que ele FAZ: `crm_action` diz pouco, e a tag e a tarefa têm dois nomes no diagrama. */
export function tipoDoPasso(no: { type: string; config: unknown }): string {
  if (no.type === "edit_lead_tag") return "add_tag";
  if (no.type === "internal_task") return "create_task";
  if (no.type !== "crm_action") return no.type;
  return (no.config as { action?: { type?: string } } | null)?.action?.type ?? no.type;
}

export function variaveisDoPasso(
  passo: { id: string; tipo: string },
  saida: SaidaDoPasso | null,
): Variavel[] {
  return (PRODUZ[passo.tipo] ?? []).map(({ campo, rotulo }) => ({
    chave: `passos.${passo.id}.${campo}`,
    rotulo,
    valor: saida?.[campo] ?? "",
  }));
}

const texto = (v: unknown): string | null =>
  typeof v === "string" && v ? v.slice(0, 2000) : typeof v === "number" ? String(v) : null;

/** Traduz o `detail` técnico de uma ação para os campos de `PRODUZ`. */
export function saidaDaAcao(
  tipo: string,
  detail: Record<string, unknown> | undefined,
): SaidaDoPasso {
  const d = detail ?? {};
  const campos: Record<string, unknown> =
    {
      send_whatsapp_message: { texto: d.texto, para: d.para },
      send_ai_message: { texto: d.texto_gerado },
      ai_decide: { escolha: d.escolha },
      add_tag: { tags_novas: Array.isArray(d.added) ? d.added.join(", ") : undefined },
      create_task: { titulo: d.titulo },
      call_webhook: { codigo: d.response_status },
      send_meta_event: { evento: d.evento },
    }[tipo] ?? {};
  const saida: SaidaDoPasso = {};
  for (const [k, v] of Object.entries(campos)) {
    const t = texto(v);
    if (t !== null) saida[k] = t;
  }
  return saida;
}

/** O que cada passo produziu, lido dos eventos da inscrição. O último resultado de um passo vale. */
export function saidasPorPasso(
  eventos: ReadonlyArray<{ node_id: string | null; event_type: string; payload: unknown }>,
): Record<string, SaidaDoPasso> {
  const saidas: Record<string, SaidaDoPasso> = {};
  for (const e of eventos) {
    if (!e.node_id) continue;
    const saida = saidaDoEvento(e.event_type, e.payload);
    if (Object.keys(saida).length > 0) saidas[e.node_id] = { ...saidas[e.node_id], ...saida };
  }
  return saidas;
}

export function saidaDoEvento(tipo: string, payload: unknown): SaidaDoPasso {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (tipo === "crm_action_result") {
    return saidaDaAcao(String(p.action_type ?? ""), p.detail as Record<string, unknown>);
  }
  const saida: SaidaDoPasso = {};
  const resposta = texto(p.resposta);
  const classe = texto(p.class);
  if (resposta) saida.resposta = resposta;
  if (classe) saida.classe = classe;
  return saida;
}
