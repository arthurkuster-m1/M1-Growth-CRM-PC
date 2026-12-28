/**
 * MODELOS PRONTOS da Central: automações completas (com espera, resposta do cliente e caminhos) que viram um
 * diagrama de verdade ao clicar em «Usar como molde». Dado puro; `montarModelo` devolve o que a rota de criar
 * recebe, e o teste passa cada um pelo MESMO schema e pela MESMA validação de ligar.
 */
import {
  arrumar,
  fecharDesenho,
  type Desenho,
  type NoDoEditor,
} from "@/lib/automation/editor-de-fluxo";
import { gatilhoDoConfig, type CategoriaDeGatilho } from "@/lib/automation/catalogo-de-gatilhos";
import { passoPorId } from "@/lib/automation/catalogo-de-passos";
import { MODELOS_DA_CENTRAL } from "@/lib/automation/modelos-prontos";
import { nodeBranches, type FlowGraph, type FlowNode } from "@/lib/followup/graph-schema";

export interface PassoDoModelo {
  /** Id do catálogo de passos. */
  passo: string;
  /** O que o passo faz, na linha que a pessoa lê. Também é o nome dele no diagrama. */
  nome: string;
  /** Sobre a configuração inicial do catálogo (em `crm_action`, a da própria ação). */
  config?: Record<string, unknown>;
  /** Caminhos por saída (id do ramo). Um passo que abre caminhos é o último da sequência. */
  caminhos?: Array<{ saida: string; rotulo: string; passos: PassoDoModelo[] }>;
}

export interface ModeloDeAutomacao {
  id: string;
  titulo: string;
  descricao: string;
  /** Para quem serve bem, quando é de um nicho. */
  bomPara?: string;
  gatilho: Record<string, unknown>;
  passos: PassoDoModelo[];
}

const evento = (
  event_type: string,
  extra: { conditions?: unknown[]; config?: Record<string, unknown> } = {},
) => ({
  kind: "event",
  params: {
    event_type,
    conditions: extra.conditions ?? [],
    ...(extra.config ? { config: extra.config } : {}),
  },
});

const DIA = 86_400_000;
const zap = (nome: string, template: string): PassoDoModelo => ({
  passo: "send_whatsapp_message",
  nome,
  config: { template },
});
const esperar = (dias: number): PassoDoModelo => ({
  passo: "wait",
  nome: dias === 1 ? "Esperar 1 dia" : `Esperar ${dias} dias`,
  config: { mode: "fixed", duration_ms: dias * DIA },
});
const tarefa = (nome: string, titulo: string, prioridade = "high"): PassoDoModelo => ({
  passo: "create_task",
  nome,
  config: { titulo, vence_em_dias: 0, atribuir_a: "dono_do_lead", prioridade },
});
const tag = (t: string): PassoDoModelo => ({
  passo: "add_tag",
  nome: `Marcar como “${t}”`,
  config: { tags: [t], alvo: "contato" },
});

const COM_WHATSAPP: readonly ModeloDeAutomacao[] = [
  {
    id: "boas-vindas-whatsapp",
    titulo: "Boas-vindas ao lead novo",
    descricao:
      "Responde na hora quem acabou de chegar e avisa a equipe se a pessoa não voltar em um dia.",
    bomPara: "Todos os negócios",
    gatilho: evento("lead.created"),
    passos: [
      zap(
        "Dar boas-vindas",
        "Oi {{primeiro_nome}}, tudo bem? Recebemos o seu contato e já vamos te atender. Me conta: o que você está procurando?",
      ),
      {
        passo: "match_reply",
        nome: "Esperar a resposta",
        config: {
          branches: [
            {
              id: "br_preco",
              label: "Perguntou preço",
              op: "contains",
              pattern: "preço, valor, quanto",
            },
          ],
          grace_timeout_ms: DIA,
        },
        caminhos: [
          { saida: "br_preco", rotulo: "Perguntou preço", passos: [tag("quer preço")] },
          {
            saida: "no_reply",
            rotulo: "Não respondeu",
            passos: [
              tarefa(
                "Avisar a equipe",
                "Ligar para {{contact.name}} (não respondeu às boas-vindas)",
              ),
            ],
          },
        ],
      },
    ],
  },
  {
    id: "confirmar-horario-whatsapp",
    titulo: "Confirmar o horário marcado",
    descricao:
      "Pede a confirmação pelo WhatsApp. Quem diz não, ou não responde, vira tarefa para a equipe.",
    bomPara: "Clínicas, barbearias, reuniões",
    gatilho: evento("appointment.created"),
    passos: [
      zap(
        "Pedir a confirmação",
        "Oi {{primeiro_nome}}! O seu horário está marcado. Posso confirmar a sua presença? Responda SIM ou NÃO.",
      ),
      {
        passo: "match_reply",
        nome: "Esperar a resposta",
        config: {
          branches: [
            { id: "br_sim", label: "Sim", op: "contains", pattern: "sim" },
            { id: "br_nao", label: "Não", op: "contains", pattern: "não" },
          ],
          grace_timeout_ms: DIA,
        },
        caminhos: [
          { saida: "br_sim", rotulo: "Sim", passos: [tag("confirmou")] },
          {
            saida: "br_nao",
            rotulo: "Não",
            passos: [tarefa("Remarcar", "Remarcar o horário de {{contact.name}}")],
          },
          {
            saida: "no_reply",
            rotulo: "Não respondeu",
            passos: [tarefa("Ligar para confirmar", "Confirmar por telefone com {{contact.name}}")],
          },
        ],
      },
    ],
  },
  {
    id: "faltou-remarcar-whatsapp",
    titulo: "Faltou: chamar para remarcar",
    descricao:
      "Marca quem faltou, convida para um novo horário e cobra a equipe se nada acontecer em dois dias.",
    bomPara: "Clínicas, barbearias, reuniões",
    gatilho: evento("appointment.no_show"),
    passos: [
      tag("faltou"),
      zap(
        "Convidar para remarcar",
        "Oi {{primeiro_nome}}, sentimos a sua falta hoje. Quer que eu veja um novo horário para você?",
      ),
      esperar(2),
      tarefa("Cobrar a remarcação", "Remarcar {{contact.name}}, que faltou"),
    ],
  },
  {
    id: "anti-no-show-ligar",
    titulo: "Anti no-show: ligar para quem não confirmou",
    descricao:
      "Três horas antes, quem ainda não confirmou vira tarefa de ligar para quem vai atender.",
    bomPara: "Clínicas, barbearias, reuniões",
    gatilho: evento("appointment.upcoming", {
      config: { horas: 3, so_sem_confirmacao: true },
    }),
    passos: [tarefa("Ligar", "Sem confirmação: ligar para {{contact.name}}")],
  },
  {
    id: "avaliacao-google",
    titulo: "Pedir avaliação depois do atendimento",
    descricao: "No dia seguinte ao atendimento, agradece e pede a avaliação no Google.",
    bomPara: "Clínicas, estética, barbearias",
    gatilho: evento("appointment.completed"),
    passos: [
      esperar(1),
      zap(
        "Pedir a avaliação",
        "Oi {{primeiro_nome}}, obrigado pela visita! Se puder, conta para outras pessoas como foi: COLE AQUI O LINK DO GOOGLE",
      ),
    ],
  },
  {
    id: "hora-de-voltar",
    titulo: "Está na hora de voltar",
    descricao: "Trinta dias depois do atendimento, convida para o próximo. É só mudar o prazo.",
    bomPara: "Barbearias, estética",
    gatilho: evento("appointment.completed"),
    passos: [
      esperar(30),
      zap(
        "Convidar para voltar",
        "Oi {{primeiro_nome}}! Já faz um mês da sua última visita. Quer que eu reserve um horário para esta semana?",
      ),
    ],
  },
  {
    id: "cliente-sumido-agendar",
    titulo: "Sumido há um mês: chamar para agendar",
    descricao:
      "Quem está há 30 dias sem aparecer e sem horário marcado recebe o convite. Repete a cada 30 dias. É só mudar o prazo.",
    bomPara: "Barbearias, estética, clínicas",
    gatilho: evento("contact.inactive", {
      config: {
        filtro: { sumido_ha_dias: 30, agendamento: "sem_marcado" },
        repetir_dias: 30,
      },
    }),
    passos: [
      zap(
        "Convidar para agendar",
        "Oi {{primeiro_nome}}, tudo bem? Vamos agendar o seu próximo horário?",
      ),
    ],
  },
  {
    id: "resgatar-cinco-meses",
    titulo: "Resgatar quem sumiu há 5 meses",
    descricao:
      "Chama de volta quem está há 150 dias sem falar, visitar ou comprar e, três dias depois, pede uma ligação.",
    bomPara: "Todos os negócios",
    gatilho: evento("contact.inactive", {
      config: {
        filtro: { sumido_ha_dias: 150, agendamento: "sem_marcado" },
        repetir_dias: 0,
      },
    }),
    passos: [
      zap(
        "Chamar de volta",
        "Oi {{primeiro_nome}}, faz um tempo que a gente não se fala! Posso te ajudar com alguma coisa?",
      ),
      esperar(3),
      tarefa("Ligar", "Ligar para {{contact.name}} (cliente sumido)", "medium"),
    ],
  },
  {
    id: "ligar-para-quem-comprou",
    titulo: "Lista para ligar: comprou e sumiu",
    descricao:
      "Cria a tarefa de ligar para quem já comprou e está há 90 dias sem aparecer. Nada é enviado ao cliente.",
    bomPara: "Todos os negócios",
    gatilho: evento("contact.inactive", {
      config: { filtro: { sumido_ha_dias: 90, compra: "ja_comprou" }, repetir_dias: 0 },
    }),
    passos: [tarefa("Ligar", "Ligar para {{contact.name}}: comprou e sumiu")],
  },
  {
    id: "parcela-atrasada",
    titulo: "Parcela atrasada: lembrar o cliente",
    descricao:
      "Avisa quem tem parcela vencida há 3 dias e cria a tarefa de ligar. Repete a cada 7 dias enquanto dever.",
    bomPara: "Quem vende parcelado",
    gatilho: evento("contact.in_list", {
      config: { lista_id: null, filtro: { parcela_atrasada_ha_dias: 3 }, repetir_dias: 7 },
    }),
    passos: [
      zap(
        "Lembrar a parcela",
        "Oi {{primeiro_nome}}, tudo bem? Vimos que há uma parcela em aberto. Se já pagou, é só desconsiderar. Posso ajudar?",
      ),
      tarefa("Ligar", "Ligar para {{contact.name}} sobre a parcela em atraso", "medium"),
    ],
  },
  {
    id: "vacina-ou-retorno",
    titulo: "Lembrar a data da vacina ou do retorno",
    descricao:
      "Avisa sete dias antes de uma data guardada no lead. Você escolhe o campo de data do seu funil.",
    bomPara: "Clínicas veterinárias, contratos",
    gatilho: evento("lead.date_field_due", { config: { pipeline_id: "", campo: "", dias: 7 } }),
    passos: [
      zap(
        "Avisar a data",
        "Oi {{primeiro_nome}}! Está chegando a data do retorno. Quer que eu já deixe um horário reservado?",
      ),
      esperar(3),
      tarefa("Conferir se marcou", "Conferir se {{contact.name}} marcou o retorno"),
    ],
  },
  {
    id: "aniversario-whatsapp",
    titulo: "Parabéns no aniversário",
    descricao: "Manda os parabéns no dia, com um mimo se você quiser.",
    bomPara: "Todos os negócios",
    gatilho: evento("contact.birthday"),
    passos: [
      zap(
        "Dar os parabéns",
        "Parabéns, {{primeiro_nome}}! Que o seu dia seja ótimo. Um abraço de toda a equipe!",
      ),
    ],
  },
  {
    id: "parou-de-responder",
    titulo: "Cliente parou de responder",
    descricao:
      "Um dia sem resposta, chama de volta. Se a pessoa responder, a automação para sozinha.",
    bomPara: "Todos os negócios",
    gatilho: {
      kind: "silence",
      params: { threshold_minutes: 1440, max_silence_minutes: 2880, reentry_pause_minutes: 10_080 },
      cancel_on_reply: true,
    },
    passos: [
      {
        passo: "action",
        nome: "Chamar de volta",
        config: {
          mode: "text",
          body: "Oi! Ficou alguma dúvida? Estou por aqui se quiser continuar.",
        },
      },
      esperar(2),
      tarefa("Passar para a equipe", "Retomar {{contact.name}}, que parou de responder", "medium"),
    ],
  },
  {
    id: "pos-venda-indicacao",
    titulo: "Pós-venda com pedido de indicação",
    descricao: "Agradece a compra, acompanha depois de uma semana e pede uma indicação.",
    bomPara: "Todos os negócios",
    gatilho: evento("lead.won"),
    passos: [
      tag("cliente"),
      zap(
        "Agradecer",
        "{{primeiro_nome}}, obrigado pela confiança! Qualquer coisa, é só chamar por aqui.",
      ),
      esperar(7),
      zap(
        "Pedir indicação",
        "Oi {{primeiro_nome}}, como está sendo a experiência? Se conhecer alguém que também precise, pode me indicar?",
      ),
    ],
  },
  {
    id: "meta-lead-qualificado",
    titulo: "Avisar a Meta: lead qualificado",
    descricao:
      "Quando o lead ganha a tag “qualificado”, o Pixel fica sabendo e o anúncio aprende a trazer mais gente assim.",
    bomPara: "Quem anuncia no Facebook e no Instagram",
    gatilho: evento("lead.tag_added", {
      conditions: [{ field: "event.added_tags", op: "contains", value: "qualificado" }],
    }),
    passos: [
      {
        passo: "send_meta_event",
        nome: "Enviar “Lead qualificado”",
        config: { evento: "QualifiedLead" },
      },
    ],
  },
];

/** Os modelos que já existiam (tarefas e tags), na forma nova. */
const DE_ANTES: readonly ModeloDeAutomacao[] = MODELOS_DA_CENTRAL.map((m) => ({
  id: m.id,
  titulo: m.titulo,
  descricao: m.descricao,
  gatilho: evento(m.regra.trigger_event, {
    conditions: m.regra.conditions,
    ...(m.regra.trigger_config ? { config: m.regra.trigger_config } : {}),
  }),
  passos: m.regra.actions.map((a) => {
    const c = a.config as { titulo?: string; tags?: string[] };
    return {
      passo: a.type,
      nome: c.titulo
        ? "Criar tarefa"
        : c.tags
          ? `Marcar como “${c.tags.join(", ")}”`.slice(0, 60)
          : "Ação",
      config: a.config,
    };
  }),
}));

export const MODELOS_DE_AUTOMACAO: readonly ModeloDeAutomacao[] = [...COM_WHATSAPP, ...DE_ANTES];

export function categoriaDoModelo(m: ModeloDeAutomacao): CategoriaDeGatilho {
  return gatilhoDoConfig(m.gatilho)?.categoria ?? "outras";
}

/** O modelo manda WhatsApp por um número que a pessoa precisa ter conectado. */
export function precisaDeCanal(m: ModeloDeAutomacao): boolean {
  const usa = (ps: PassoDoModelo[]): boolean =>
    ps.some(
      (p) => p.passo === "send_whatsapp_message" || (p.caminhos ?? []).some((c) => usa(c.passos)),
    );
  return usa(m.passos);
}

export function montarModelo(
  m: ModeloDeAutomacao,
  opcoes: { canalId?: string | null } = {},
): { trigger_config: Record<string, unknown>; graph: FlowGraph } {
  const d: Desenho = {
    nos: [
      { id: "gatilho", type: "trigger", label: "Gatilho", position: { x: 0, y: 0 }, config: {} },
    ],
    setas: [],
  };
  const monta = (
    passos: PassoDoModelo[],
    de: string,
    condition: Desenho["setas"][number]["condition"],
  ) => {
    let origem = de;
    let saida = condition;
    for (const p of passos) {
      const doCatalogo = passoPorId(p.passo);
      if (!doCatalogo) throw new Error(`passo desconhecido no modelo ${m.id}: ${p.passo}`);
      let config = doCatalogo.config();
      if (doCatalogo.tipo === "crm_action") {
        const acao = config.action as { type: string; config: Record<string, unknown> };
        const canal =
          p.passo === "send_whatsapp_message" ? { channel_session_id: opcoes.canalId ?? "" } : {};
        config = { action: { type: acao.type, config: { ...acao.config, ...p.config, ...canal } } };
      } else {
        config = p.config ?? config;
      }
      const no: NoDoEditor = {
        id: `passo-${d.nos.length}`,
        type: doCatalogo.tipo,
        label: p.nome,
        position: { x: 0, y: 0 },
        config,
      };
      d.nos.push(no);
      d.setas.push({
        id: `seta-${d.setas.length + 1}`,
        source: origem,
        target: no.id,
        priority: 0,
        condition: saida,
      });
      origem = no.id;
      saida = { type: "always" };
      for (const c of p.caminhos ?? []) {
        const ramo = nodeBranches(no as unknown as FlowNode).find((r) => r.id === c.saida);
        if (!ramo) throw new Error(`saída desconhecida no modelo ${m.id}: ${c.saida}`);
        monta(c.passos, no.id, ramo.condition);
      }
    }
  };
  monta(m.passos, "gatilho", { type: "always" });
  return { trigger_config: m.gatilho, graph: fecharDesenho(arrumar(d), undefined) };
}
