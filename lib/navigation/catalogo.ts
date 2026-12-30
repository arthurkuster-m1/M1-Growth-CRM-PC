import type { Role } from "@/lib/auth/types";
import type { ModuloOpcional } from "@/lib/instalacao/modulos";
import type { CapacidadeDaOrganizacao } from "@/lib/organizacao/capacidades";

/**
 * Registro de navegação — a ÚNICA lista de destinos do app do tenant.
 *
 * Antes disto, três listas descreviam o mesmo conjunto e divergiam: `NAV_ITEMS`
 * no Sidebar, `LINKS` no hub de Configurações e `TABS` na área de IA. Sete telas
 * só eram alcançáveis por dentro da própria seção e uma não tinha link nenhum.
 *
 * Sidebar, hubs e a paleta ⌘K são PROJEÇÕES puras deste array — nenhum deles
 * decide o que existe, só desenha o que sai daqui. Tela nova aparece nos três
 * sem editar três arquivos, e `tests/unit/navegacao-completude.test.ts` reprova
 * o CI se uma rota nascer fora daqui.
 *
 * Doutrina: docs/doctrine/sistema-vivo.md — "por qual porta se chega até mim?"
 */

export type NavGroupId =
  "atendimento" | "marketing" | "crm" | "vendas" | "conteudo" | "ia" | "canais" | "organizacao";

export interface NavGroup {
  id: NavGroupId;
  label: string;
  /**
   * Hub do grupo, quando ele tem telas demais para caber no sidebar.
   * O rótulo é declarado junto do href porque não é derivável: "Ver tudo em IA"
   * é útil, "Ver tudo em Organização" seria gratuito quando a tela já se chama
   * Configurações e o usuário a conhece por esse nome.
   */
  hub?: { href: string; label: string };
}

export interface NavMetadata {
  href: string;
  label: string;
  /** Aparece no card do hub e é texto buscável no ⌘K. Nunca vazio. */
  description: string;
  icon: string;
  group: NavGroupId;
  /** Obrigatória em grupo com hub — é o agrupamento por jornada dentro dele. */
  section?: string;
  /** Ausente = viewer. Ver a regra de escolha abaixo. */
  minRole?: Role;
  /** Ausente = só no hub. `true` = uso diário, sobe para o sidebar. */
  sidebar?: boolean;
  healthDot?: boolean;
  /**
   * Contador de pendências ao lado do rótulo. `casos`: casos em que a IA espera
   * uma pessoa (`awaiting_human`) — quem desenha é `ContadorDeCasos`. `fila`:
   * conversas que esperam uma pessoa (a aba Fila do Inbox) — `ContadorDaFila`.
   * Zero não desenha nada: número que nunca some ensina a ignorar o número.
   */
  contador?: "casos" | "fila";
  /**
   * A porta de um MÓDULO OPCIONAL da instalação (`lib/instalacao/modulos.ts`).
   * Com o módulo desligado ela some do menu, do hub e do ⌘K — para todo papel.
   * É apresentação, como o resto deste arquivo: quem recusa é a tela e a rota.
   */
  modulo?: ModuloOpcional;
  /**
   * A porta de uma CAPACIDADE que a organização liga para si
   * (`lib/organizacao/capacidades.ts`). Desligada, some do menu, do hub e do
   * ⌘K. Apresentação, como `modulo`: quem recusa é a tela e a rota.
   */
  capacidade?: CapacidadeDaOrganizacao;
}

/**
 * Grupos por OBJETIVO, na ordem de uso: o que se abre toda hora primeiro, o que
 * se ajusta uma vez por mês por último.
 *
 * "Análise" e não "Observabilidade": quem instala isto numa VPS é dono de PME,
 * não engenheiro. E configurar o sistema (grupo IA) é atividade diferente de
 * observar o sistema funcionando (grupo Análise) — por isso Evolução da IA mora
 * aqui, e não junto dos agentes.
 *
 * Hub só onde o grupo passa de 4 telas. Abaixo disso ele cabe inteiro no
 * sidebar, e um hub de 3 itens seria só um clique a mais para chegar onde já
 * dava para chegar.
 *
 * O CRM cruzou essa linha com a tela de Tarefas (PR #546), e o hub dele é a
 * cobrança de uma promessa escrita: o comentário de densidade do `Sidebar.tsx`
 * dizia, desde a vez em que Produtos estourou a dobra por uma linha, que
 * "quando o quinto destino de CRM aparecer, é hub que se cria, não mais 4px que
 * se raspa". Tarefas foi o quinto. Raspar de novo devolveria 13px e adiaria a
 * mesma conversa para a sexta tela.
 */
export const NAV_GROUPS: NavGroup[] = [
  // O trabalho de marketing da agência para o cliente (estratégia, cronograma, demanda e
  // dashboards). É vitrine: a agência cria, o cliente acompanha. O hub é o "painelzão". Fica logo
  // abaixo de Início e Tarefas (que o Sidebar desenha acima dos grupos) e antes de Atendimento.
  {
    id: "marketing",
    label: "Marketing",
    // Sem "Ver tudo em Marketing": todas as telas já estão no menu e na página Estratégia.
  },
  { id: "atendimento", label: "Atendimento" },
  { id: "crm", label: "CRM" },
  { id: "vendas", label: "Vendas" },
  { id: "conteudo", label: "Produção de conteúdo" },
  { id: "ia", label: "Agente de IA", hub: { href: "/app/ai", label: "Ver tudo em IA" } },
  { id: "canais", label: "Canais" },
  {
    id: "organizacao",
    label: "Organização",
    hub: { href: "/app/settings", label: "Configurações" },
  },
];

/**
 * Grupo cujo hub vive no RODAPÉ fixo do sidebar, fora da área que rola.
 *
 * Medido em tela (1280×768, o notebook comum): com todos os grupos na área
 * rolável, o conteúdo dava 1019px contra 663px visíveis — Configurações ficava
 * fora da dobra em TODAS as alturas testadas, inclusive 1080px. É o item que
 * mais se procura quando não se acha algo; deixá-lo dependendo de scroll
 * recriaria, em outra forma, o problema que esta reorganização veio resolver.
 */
export const GRUPO_NO_RODAPE: NavGroupId = "organizacao";

/**
 * Como `minRole` foi escolhido — medido tela a tela, não estimado:
 *
 *   1. A página redireciona por papel?  → usa esse papel. Assim a navegação
 *      nunca mostra um link que morre em /403.
 *   2. Não redireciona, mas a navegação antiga já filtrava? → mantém o filtro
 *      antigo, para esta mudança reorganizar sem alterar quem vê o quê.
 *   3. Nenhum dos dois → viewer.
 *
 * `ROLE_RANK` só distingue papel dentro do tenant; capacidade interna da tela
 * (`canShare` em Respostas rápidas, `canCompare` em Desempenho) NÃO é porta
 * fechada e por isso não vira `minRole`.
 */
export const NAV_CATALOG = [
  // ---- Atendimento — onde o operador passa o dia ----
  {
    href: "/app/inbox",
    label: "Inbox",
    description: "As conversas de WhatsApp, com você e a IA atendendo lado a lado.",
    icon: "Inbox",
    group: "atendimento",
    sidebar: true,
    // Quantas conversas a IA passou para a equipe e esperam uma pessoa (aba Fila).
    contador: "fila",
  },
  {
    // A tela de abertura do dia (visual M1). O link dela é desenhado pelo Sidebar, ACIMA dos grupos,
    // como no desenho de referência — por isso não leva sidebar: true: no menu ela não é item de
    // grupo. Aqui ela existe para o ⌘K e para o teste de completude (tela sem porta reprova o CI).
    href: "/app/inicio",
    label: "Início",
    description: "Saudação, tarefas do dia, calendário da semana e alertas num só lugar.",
    icon: "House",
    group: "atendimento",
  },
  {
    href: "/app/tarefas",
    label: "Tarefas",
    description:
      "Tabela estilo Notion: edite no lugar, escolha as propriedades e arraste para reordenar.",
    icon: "ListChecks",
    group: "atendimento",
  },
  {
    // FINANÇAS (antes "Faturamento"): o toggle "Financeiro" do menu lateral é desenhado pelo Sidebar com a
    // lista de `menu-das-financas.ts`, e não como grupo do catálogo (por isso não leva `sidebar: true`).
    // Aqui ela existe para o ⌘K e para o teste de completude.
    href: "/app/financas",
    label: "Finanças",
    description: "Quanto entrou, quanto saiu e quanto sobra, com as vendas entrando sozinhas.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    // As telas de dentro das Finanças: o caminho normal é o toggle "Financeiro" do menu; aqui elas
    // existem para o ⌘K e para o teste de completude.
    href: "/app/financas/lancar",
    label: "Finanças · Lançar",
    description:
      "Lance uma entrada, saída ou transferência (inclusive compra parcelada no cartão).",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/mes",
    label: "Finanças · Mês",
    description: "O mês: quanto ainda pode gastar, entradas, saídas, resultado e alertas.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/ano",
    label: "Finanças · Ano",
    description:
      "O ano: entradas × saídas por mês, renda por fonte, gasto por categoria e comparar anos.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/clientes",
    label: "Finanças · Clientes",
    description:
      "As parcelas de cada cliente: recebidas, previstas e vencidas. Dê baixa e mude o combinado.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/faturas",
    label: "Finanças · Faturas",
    description: "Faturas dos cartões: total do app × total do banco, em aberto, e pagar a fatura.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/lancamentos",
    label: "Finanças · Lançamentos",
    description:
      "Todos os lançamentos do mês: entradas das vendas, saídas, filtros e edição em lote.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    href: "/app/financas/configuracoes",
    label: "Finanças · Configurações",
    description: "Contas, cartões (fechamento e vencimento), categorias e grupos.",
    icon: "CurrencyDollar",
    group: "atendimento",
    minRole: "manager",
  },
  {
    // ANOTAÇÕES: página solta no menu lateral, logo abaixo de Finanças (o Sidebar desenha o link, e
    // por isso não leva `sidebar: true`). O bloco de notas da agência sobre a empresa, em páginas.
    href: "/app/anotacoes",
    label: "Anotações",
    description: "Informações importantes e ideias, organizadas em páginas e subpáginas.",
    icon: "Note",
    group: "atendimento",
    minRole: "viewer",
  },
  {
    // GUIA — o "cônsul" de cada empresa: o que já está pronto no marketing, o que falta e o
    // próximo passo (docs/PLANO-GUIA-M1.md). O link é desenhado pelo Sidebar, solto
    // logo abaixo de Início (por isso fica fora da lista do grupo Marketing); aqui ela existe para o
    // ⌘K, o teste de completude e o filtro de papel (gerente ou acima).
    href: "/app/guia",
    label: "Guia",
    description: "O que já está pronto no marketing da empresa, o que falta e o próximo passo.",
    icon: "Signpost",
    group: "marketing",
    minRole: "manager",
    sidebar: true,
  },
  {
    // MARKETING — a vitrine do trabalho da agência. Quatro de cinco telas sobem para o menu
    // porque o Arthur quer entrar direto em cada uma; a visão geral é o hub do grupo.
    href: "/app/marketing/estrategia",
    label: "Estratégia",
    description: "O diagnóstico do negócio e a construção do produto e da oferta, etapa por etapa.",
    icon: "Lightbulb",
    group: "marketing",
    section: "Estratégia e oferta",
    sidebar: true,
  },
  {
    // Agência: a central de landing pages (o atalho em Posicionamento traz para cá). Quem não é da
    // agência: a prévia da página (Essencial) ou o site de uma página da empresa (Completo).
    href: "/app/site",
    label: "Meu site",
    description:
      "As páginas da empresa na internet: landing pages, resultados, prompts e visualização.",
    icon: "Globe",
    group: "marketing",
    section: "Estratégia e oferta",
    sidebar: true,
  },
  {
    href: "/app/marketing/cronograma",
    label: "Cronograma",
    description: "As tarefas da semana: o que é da agência e o que é do cliente.",
    icon: "CalendarBlank",
    group: "marketing",
    section: "Execução e resultados",
    sidebar: true,
  },
  {
    href: "/app/marketing/geracao-de-demanda",
    label: "Campanhas",
    description: "Campanhas, criativos e textos que trazem clientes.",
    icon: "Megaphone",
    group: "marketing",
    section: "Execução e resultados",
    sidebar: true,
  },
  {
    href: "/app/marketing/dashboards",
    label: "Dashboards",
    description: "Tráfego, vendas e faturamento, em números.",
    icon: "ChartLineUp",
    group: "marketing",
    section: "Execução e resultados",
    sidebar: true,
  },
  {
    // Entra em "atendimento", e não em "organizacao", porque a Agenda é onde o
    // dia acontece e não onde ele se configura: quem atende abre isto de manhã
    // junto com o Inbox. Os TIPOS de agendamento — que são configuração de
    // verdade — foram para Configurações, como este comentário previa: ver
    // `/app/settings/tenant/agenda` no grupo "organizacao".
    //
    // Os horários de quem atende se configuram na própria Agenda, no fim da página
    // (`components/agenda/configuracao`), e também pelo guia que ela abre.
    href: "/app/agenda",
    label: "Agenda",
    description: "O que está marcado, com quem, e quem atende — seu e da equipe.",
    icon: "CalendarBlank",
    group: "atendimento",
    sidebar: true,
  },
  {
    // Renomeado de "Templates": estes são scripts do atendente, consumidos pelo
    // Composer do inbox. O nome "Templates" fica livre para os da Meta (HSM),
    // onde é o termo técnico correto.
    href: "/app/templates",
    label: "Respostas rápidas",
    description: "Scripts salvos para responder mais rápido, seus ou da equipe.",
    icon: "FileText",
    group: "atendimento",
    // Saiu do menu: agora vive em Configurações do Inbox (botão no rodapé da lista de conversas).
  },
  {
    href: "/app/inbox/configuracoes",
    label: "Configurações do Inbox",
    description: "Etiquetas do filtro, respostas rápidas e nome/cor dos números de atendimento.",
    icon: "FileText",
    group: "atendimento",
  },

  // ---- CRM — o funil ----
  {
    // ⚠️ ERA "Kanban", e a URL continua sendo. O nome saiu da interface porque o
    // produto tinha CINCO vocabulários para a mesma coisa — "Kanban" no menu,
    // "Pipelines" no título desta tela, "Funis" no menu ao lado, "funil" em todo
    // o corpo dela e "quadro" no onboarding inteiro. Três deles no mesmo
    // viewport: o <h1> dizia "Pipelines", o estado vazio dizia "Sem pipelines
    // configurados" e o botão embaixo dizia "Criar meu primeiro funil".
    //
    // Ficou "Funis" porque é o que esta tela É: a lista dos funis, de onde se
    // abre o quadro de cada um. "Pipeline" é palavra de quem construiu o
    // sistema; "funil de vendas" é palavra de quem vende.
    href: "/app/clientes",
    label: "CRM",
    description: "Clientes, oportunidades por funil e vendas (pagamentos), num só lugar.",
    icon: "Users",
    group: "crm",
    section: "O dia a dia da venda",
    sidebar: true,
  },
  {
    // Porta própria no menu do plano Essencial; no Completo, a página CRM abre o quadro de cada funil.
    href: "/app/kanban",
    label: "Quadros dos funis",
    description: "Os quadros com os clientes em cada etapa do atendimento ou da venda.",
    icon: "Kanban",
    group: "crm",
    section: "O dia a dia da venda",
  },
  {
    // Importar leads em massa: a grade estilo Excel. É uma subtela do CRM (o botão "Importar leads"
    // do CRM leva para cá), por isso não tem item no menu lateral.
    href: "/app/clientes/importar",
    label: "Importar leads",
    description: "Cole a planilha numa grade estilo Excel, revise cada linha e importe os leads.",
    icon: "ClipboardText",
    group: "crm",
  },
  {
    // A central de automações: regras de lead, tags, tarefas, mensagens e webhooks num só lugar,
    // com a porta para os follow-ups da IA. O editor e o histórico de execuções saíram de
    // Conexões › Webhooks (a rota antiga continua levando para a aba de receber dados).
    href: "/app/automacoes",
    label: "Automações",
    description:
      "Tudo o que o sistema faz sozinho: regras de lead, tags, tarefas e mensagens, num lugar só.",
    icon: "FlowArrow",
    group: "marketing",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/companies",
    label: "Empresas",
    description: "Cadastro B2B — razão social, CNPJ e decisores.",
    icon: "Buildings",
    group: "crm",
    section: "O dia a dia da venda",
    // SEM sidebar: o CRM já tem Funis/Contatos/Tarefas no menu diário; este trio
    // mora no hub "Ver tudo em CRM" para não reabrir a corrida por pixel.
    minRole: "viewer",
    // Módulo opcional da instalação, desligado por padrão (doc 68, #1621).
    modulo: "crm_b2b",
  },
  {
    href: "/app/people",
    label: "Pessoas",
    description: "Decisores e contatos ligados a empresas, com vários telefones.",
    icon: "UserCircle",
    group: "crm",
    section: "O dia a dia da venda",
    minRole: "viewer",
    // Módulo opcional da instalação, desligado por padrão (doc 68, #1621).
    modulo: "crm_b2b",
  },
  {
    // A porta dos planos de tarefa (#1752): montar a sequência UMA vez e o
    // `apply_task_plan` aplicá-la a cada negócio. Fica no MESMO hub de Tarefas,
    // mas SEM `sidebar` pelo critério já usado em Empresas/Pessoas: é
    // CADASTRO, não uso diário — quem monta um plano abre esta tela poucas
    // vezes, e o menu de 900px (`tests/e2e/navegacao.spec.ts`) não ganha mais
    // um pixel por isso.
    href: "/app/tasks/planos",
    label: "Planos de tarefa",
    description: "Sequências reutilizáveis de tarefas — montar uma vez e aplicar a cada negócio.",
    icon: "FlowArrow",
    group: "crm",
    section: "O dia a dia da venda",
  },
  {
    href: "/app/imports",
    label: "Importações",
    description: "Lotes CSV/XLSX de empresas, pessoas e telefones.",
    icon: "FileText",
    group: "crm",
    section: "Preparar a venda",
    minRole: "manager",
    // Módulo opcional da instalação, desligado por padrão (doc 68, #1621).
    modulo: "crm_b2b",
  },

  // ---- Vendas — o vendedor consulta, treina e ensaia ----
  {
    href: "/app/vendas/objecoes",
    label: "Objeções",
    description: "O que o cliente fala para não comprar e a melhor resposta para cada caso.",
    icon: "ChatsCircle",
    group: "vendas",
    minRole: "agent",
    sidebar: true,
  },
  {
    href: "/app/vendas/treino",
    label: "Treino",
    description: "Cartões, múltipla escolha e situações de venda para treinar todo dia.",
    icon: "Cards",
    group: "vendas",
    minRole: "agent",
    sidebar: true,
  },
  {
    href: "/app/vendas/metodos",
    label: "Métodos",
    description: "SPIN, CLOSER, Sandler e Challenger em lições curtas, com fala e exercício.",
    icon: "BookOpen",
    group: "vendas",
    minRole: "agent",
    sidebar: true,
  },
  {
    href: "/app/vendas/tecnicas",
    label: "Técnicas",
    description: "Jogadas prontas para abrir, descobrir, falar o preço, fechar e retomar.",
    icon: "Lightning",
    group: "vendas",
    minRole: "agent",
    sidebar: true,
  },
  {
    href: "/app/vendas/roteiro",
    label: "Roteiro",
    description: "O roteiro de vendas da empresa e o treino para decorar, palavra por palavra.",
    icon: "Microphone",
    group: "vendas",
    minRole: "agent",
    sidebar: true,
  },
  {
    href: "/app/vendas/equipe",
    label: "Equipe",
    description: "Quem está treinando, o acerto de cada pessoa e onde a equipe mais erra.",
    icon: "UsersThree",
    group: "vendas",
    minRole: "manager",
    sidebar: true,
  },
  // PRODUÇÃO DE CONTEÚDO: um toggle próprio no menu, logo abaixo de Atendimento (pedido do Arthur).
  {
    href: "/app/conteudo/calendario",
    label: "Calendário",
    description: "O mês inteiro: cada peça no seu dia, com a cor da etapa e a rede.",
    icon: "CalendarBlank",
    group: "conteudo",
    section: "Produção de conteúdo",
    sidebar: true,
  },
  {
    href: "/app/conteudo/conteudos",
    label: "Conteúdos",
    description: "Todas as peças, do rascunho ao que já está no ar.",
    icon: "FileText",
    group: "conteudo",
    section: "Produção de conteúdo",
    sidebar: true,
  },
  {
    href: "/app/conteudo/aprovacao",
    label: "Aprovação",
    description: "As peças que esperam o ok do cliente, com aprovar e pedir ajuste.",
    icon: "CheckCircle",
    group: "conteudo",
    section: "Produção de conteúdo",
    sidebar: true,
  },
  {
    href: "/app/conteudo/ideias",
    label: "Banco de ideias",
    description: "As ideias de conteúdo em ordem de prioridade, prontas para virar peça.",
    icon: "Lightbulb",
    group: "conteudo",
    section: "Produção de conteúdo",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/conteudo/playbook",
    label: "Playbook",
    description:
      "O banco de ganchos, os modelos de roteiro, as linhas editoriais, os formatos, a grade da semana e as metas.",
    icon: "BookOpen",
    group: "conteudo",
    section: "Produção de conteúdo",
    sidebar: true,
  },
  {
    href: "/app/conteudo/posts",
    label: "Posts",
    description: "O que saiu nas redes, com os números de lá e a peça de cada post.",
    icon: "ShareNetwork",
    group: "conteudo",
    section: "Produção de conteúdo",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/conteudo/resultados",
    label: "Resultados",
    description:
      "Alcance, salvamentos e engajamento de cada peça, e o ranking das linhas editoriais.",
    icon: "ChartLineUp",
    group: "conteudo",
    section: "Produção de conteúdo",
    sidebar: true,
  },
  {
    href: "/app/conteudo/configuracoes",
    label: "Configurações",
    description: "As redes que a empresa usa.",
    icon: "SlidersHorizontal",
    group: "conteudo",
    section: "Produção de conteúdo",
    minRole: "manager",
    sidebar: true,
  },

  // ---- Agente de IA — montar, ensinar, acompanhar ----
  {
    href: "/app/ai/agents",
    label: "Agentes",
    description: "Quem atende por você: instruções, modelo, ferramentas e publicação.",
    icon: "Robot",
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    sidebar: true,
  },
  {
    href: "/app/ai/followups",
    label: "Follow-ups",
    description: "Como o agente retoma uma conversa que esfriou, para nenhuma morrer no silêncio.",
    icon: "FlowArrow",
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    sidebar: true,
  },
  {
    // Os roteiros de atendimento (#1130, de @vgamkt): perguntas que a IA conduz
    // durante a conversa. MÓDULO OPCIONAL da instalação, desligado por padrão
    // (doc 64): a porta só existe onde quem administra o servidor o ligou.
    //
    // SEM `sidebar`, pela decisão (d) do doc 48: o menu lateral encheu e ficou
    // configurável por empresa — o padrão não cresce; a porta mora no hub de IA
    // e na busca, e quem usa pode pô-la no menu dela.
    href: "/app/ai/atendimento",
    label: "Fluxos de atendimento",
    description:
      "Perguntas que a IA conduz durante a conversa, com as respostas guardadas na ficha do cliente.",
    icon: "ListChecks",
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    modulo: "fluxos_atendimento",
  },
  {
    href: "/app/ai/routers",
    label: "Roteadores",
    description: "Qual agente pega qual conversa, e quando o humano assume.",
    icon: "Signpost",
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    // Saiu do sidebar para dar lugar a Casos: roteador se configura poucas
    // vezes, e o caso pede resposta no mesmo dia. A troca é um-por-um porque o
    // menu inteiro tem de caber em 900px (e2e `navegacao.spec.ts`).
  },
  {
    href: "/app/ai/credentials",
    label: "Credenciais",
    description: "A chave do provedor de IA que os agentes usam para pensar.",
    icon: "Key",
    // VOLTOU para "ia"/"Montar o agente" na triagem, e a razão de quem tinha
    // movido VENCEU em vez de estar errada: quando este PR nasceu, a tela não
    // aparecia em hub nenhum e só se chegava nela digitando a URL. Depois
    // disso a main ganhou o hub de IA, que a lista — e `tests/unit/nav-hub`
    // cobra a entrada ali, inclusive em espanhol. Movê-la para "Sua empresa"
    // agora tiraria a tela do lugar onde o hub promete que ela está.
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
  },
  {
    // O sistema chama modelo em 23 lugares e, até esta tela, a escolha vivia
    // espalhada por três pilhas de código e sete variáveis de ambiente — não
    // havia onde responder "quem usa IA aqui, e com qual chave?".
    href: "/app/ai/providers",
    label: "Provedores",
    // O "Jev" vem cedo: o ⌘K mostra só o começo da descrição, e a versão
    // longa cortava antes do nome — quem procurava "jev" achava, mas não via por quê.
    description:
      "Ligue o Jev para decisões rápidas e escolha qual inteligência atende cada parte do sistema.",
    icon: "Plugs",
    group: "ia",
    section: "Montar o agente",
    minRole: "manager",
    // SEM `sidebar: true`, como as outras nove telas deste grupo. Adicionar as
    // duas telas novas à sidebar estourou a dobra em 900px — medido pelo e2e
    // `navegacao.spec.ts`, que existe justamente porque agrupar o menu o faz
    // crescer. Configurar provedor é tarefa de poucas vezes; o caminho é o hub
    // "Ver tudo em IA", igual a Credenciais, Conhecimento, Memória e Skills.
  },
  {
    href: "/app/ai/knowledge/sources",
    label: "Conhecimento",
    description: "Os materiais que o agente consulta antes de responder sobre o seu negócio.",
    icon: "BookOpen",
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/memory",
    label: "Memória",
    description: "O que o agente já aprendeu sobre a sua operação e reaproveita.",
    icon: "Brain",
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/skills",
    label: "Skills",
    description: "As ações que o agente pode executar sozinho durante o atendimento.",
    icon: "PuzzlePiece",
    group: "ia",
    section: "Ensinar o agente",
    minRole: "manager",
  },
  {
    href: "/app/ai/cases",
    label: "Casos",
    description: "Os atendimentos que o agente conduziu, do início ao desfecho.",
    icon: "ClipboardText",
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "agent",
    // Uso diário: a IA abre caso quando precisa de uma pessoa e segue
    // atendendo enquanto espera. Escondido no hub, o caso só era visto por quem
    // fosse procurar — medido numa loja que vende pelo WhatsApp.
    sidebar: true,
    contador: "casos",
  },
  {
    href: "/app/ai/inbox",
    label: "Alertas",
    description: "O que a IA encontrou e precisa de uma decisão sua.",
    icon: "Flag",
    group: "ia",
    section: "Acompanhar o agente",
  },
  {
    // "Aviso no WhatsApp", NUNCA "Avisos": a vizinha de cima chama-se "Alertas"
    // e É a central de avisos — todo o vocabulário interno dela é "aviso"
    // (POLITICAS_DE_AVISO, REFERENCIAS_DE_AVISO). Duas entradas com a mesma
    // palavra, na mesma seção, é a tela ficando ilegível para quem não
    // programa. O rótulo nomeia o CANAL e o destinatário.
    href: "/app/ai/cases/avisos",
    label: "Aviso no WhatsApp",
    description: "Receber no WhatsApp quando o assistente abrir um caso.",
    icon: "PaperPlaneTilt",
    group: "ia",
    section: "Acompanhar o agente",
    // `admin` porque escolhe um número conectado e manda dado de cliente para um
    // celular — o mesmo gate da rota e da RLS de `config_aviso_de_caso`.
    minRole: "admin",
    // SEM `sidebar`: o grupo IA já tem treze telas e o e2e de navegação exige
    // que o menu inteiro caiba em 900px de altura. Configurar isto é tarefa de
    // poucas vezes; o caminho é o hub "Ver tudo em IA".
  },
  {
    // Órfã: nenhum lugar do app linkava para cá. O flywheel gerava propostas de
    // melhoria do agente e a fila só era vista por quem soubesse a URL.
    href: "/app/ai/proposals",
    label: "Propostas",
    description: "Melhorias que a IA sugere para si mesma, esperando sua decisão.",
    icon: "Lightbulb",
    group: "ia",
    section: "Acompanhar o agente",
  },
  {
    // A tela de Uso responde "quanto gastei". Esta responde a pergunta que não
    // tinha lugar nenhum: "o agente parou de responder, o que aconteceu?".
    // Antes da migration 0128 ela seria impossível de construir com honestidade
    // — llm_calls só registrava sucesso.
    href: "/app/ai/runs",
    label: "Execuções",
    description: "O que a IA fez — e, quando falhou, o que aconteceu e o que fazer.",
    icon: "ListChecks",
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "manager",
    // Idem: fora da sidebar para o menu não passar da dobra. Quem vem para cá
    // está diagnosticando, e chega pelo hub ou pelo link do aviso na Central.
  },
  {
    href: "/app/ai/usage",
    label: "Uso e orçamento",
    description: "Quanto a IA consumiu e qual é o teto de gasto do mês.",
    icon: "Gauge",
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "manager",
  },
  {
    // Se o agente está melhorando: mora no grupo de IA (Ver tudo em IA), junto de uso e execuções — a
    // análise geral do negócio ficou nos Dashboards.
    href: "/app/ai/evolution",
    label: "Evolução da IA",
    description: "Se o agente está melhorando, onde ele erra e o que falta ensinar.",
    icon: "ChartLineUp",
    group: "ia",
    section: "Acompanhar o agente",
    minRole: "manager",
  },

  // ---- Canais — por onde as mensagens entram e saem ----
  {
    href: "/app/connections",
    label: "Conexões",
    // Cobre os DOIS caminhos desde o PR #105: número por QR e canal oficial da
    // Meta (com os templates dele), cada um numa aba. A descrição cita "oficial"
    // e "Meta" de propósito — é por esses nomes que se procura no ⌘K, e a busca
    // varre a descrição além do rótulo.
    description:
      "Seus números de WhatsApp (por QR ou canal oficial da Meta, com saúde, reconexão e templates) e os webhooks que avisam outros sistemas.",
    icon: "PlugsConnected",
    group: "canais",
    minRole: "admin",
    sidebar: true,
    healthDot: true,
  },

  // ---- Análise saiu do menu (outubro/2026) ----
  //
  // Os números do negócio vivem nos Dashboards; Finanças é página solta; Evolução da IA está no grupo
  // de IA; Meta Ads só se abre por Campanhas. O Audit Log deixou de ser tela do cliente (o histórico
  // segue sendo gravado e é lido pela agência em /admin/audit). Honorários (módulo opcional) também
  // saiu do menu e da busca: a rota segue de pé, sem porta de navegação, por decisão do dono.

  // ---- Organização — conta, empresa, acesso ----
  {
    href: "/app/settings/tenant",
    label: "Perfil da empresa",
    description:
      "Logo, nome e cor da empresa, dados cadastrais, retenção de dados e encarregado de LGPD.",
    icon: "Buildings",
    group: "organizacao",
    section: "Sua empresa",
    minRole: "admin",
  },
  {
    href: "/app/settings/profile",
    label: "Meu perfil",
    description:
      "Sua foto, nome, telefone, aniversário e fuso horário. Aqui você troca seu e-mail e sua senha.",
    icon: "UserCircle",
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/settings/security",
    label: "Segurança",
    description: "Verificação em duas etapas, códigos de recuperação e sessões.",
    icon: "ShieldCheck",
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/settings/notifications",
    label: "Notificações",
    description: "Por onde e sobre o quê você quer ser avisado.",
    icon: "Bell",
    group: "organizacao",
    section: "Sua conta",
  },
  {
    href: "/app/team",
    label: "Equipe",
    description: "Quem trabalha aqui, com qual papel e quanta conversa cada um aguenta.",
    icon: "UsersThree",
    group: "organizacao",
    section: "Sua empresa",
  },
  {
    // A porta que faltava (issue #144): rodízio de atendimento e restrição de
    // visibilidade existiam inteiros no backend e não tinham NENHUMA tela — só
    // dava para ligar com UPDATE à mão no banco.
    href: "/app/settings/atendimento",
    label: "Distribuição de atendimento",
    description: "Quem recebe cada cliente novo, e o que cada atendente enxerga.",
    icon: "UsersThree",
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    // A porta que faltava para o vocabulário de etiquetas (issue #852). Até
    // aqui a etiqueta só ENTRAva no vocabulário — cada agente escrevia a que
    // quisesse em `add_tag` — e não havia por onde corrigir, juntar as duas
    // grafias que a operação criou, nem tirar a que ninguém mais usa. O
    // vocabulário dava para LER (`/api/v1/conversation-tags`) e não para
    // AJUSTAR, então a única saída era digitar errado para sempre.
    //
    // `manager` e não `admin`, pelo mesmo critério da vizinha acima: quem
    // escreve a etiqueta é quem monta a regra do agente, e a tela existe para
    // quem monta a regra. Nada aqui apaga conversa ou muda dinheiro — o
    // alcance da operação é ao lado do de "Distribuição de atendimento".
    href: "/app/settings/tags",
    label: "Tags",
    description:
      "O vocabulário de etiquetas da empresa: onde cada uma é usada e como renomear, juntar ou excluir.",
    icon: "Tag",
    group: "organizacao",
    section: "Sua empresa",
    minRole: "manager",
  },
  {
    // A área única dos recursos opcionais (pedido do mantenedor, doc 73/80):
    // tudo o que a empresa pode ligar, com o estado e o caminho até a tela onde
    // se liga. Só leitura — quem liga continua sendo a tela do assunto.
    href: "/app/settings/recursos",
    label: "Recursos opcionais",
    description: "Tudo o que se liga e desliga, se está ligado e onde se ajusta.",
    icon: "ListChecks",
    group: "organizacao",
    section: "Sua empresa",
    // `manager`: o gerente decide metade das chaves da lista. Atendente e
    // leitor não ajustam nenhuma, e a tela redireciona os dois para /403.
    minRole: "manager",
  },
  {
    // Mora em Organização e não em Canais de propósito: o que se configura aqui
    // é a CONTA DE ANÚNCIOS da empresa — dinheiro e identidade comercial, ao lado
    // de billing e API tokens. Canais é por onde se FALA com o cliente, e os dois
    // eixos são independentes (dá para receber lead de anúncio num número servido
    // por qualquer transporte). Ver `lib/plataformas-de-anuncio/types.ts`.
    href: "/app/settings/conversoes",
    label: "Conversões",
    description:
      "Devolver ao anúncio as vendas que ele trouxe, e marcar a origem de quem chega pelo site.",
    icon: "ChartLineUp",
    group: "organizacao",
    section: "Sua empresa",
    // `admin` pelo mesmo critério das vizinhas: o token grava na conta de
    // anúncios da empresa, e quem o troca decide para onde vai o dinheiro de
    // mídia. Um `manager` ficaria acima de billing na mesma prancheta.
    minRole: "admin",
  },
  {
    href: "/app/lgpd/requests",
    label: "LGPD",
    description: "Pedidos de exportação e exclusão de dados feitos por clientes.",
    icon: "ScalesSimple",
    group: "organizacao",
    section: "Dados e acesso",
    minRole: "admin",
  },
  {
    href: "/app/settings/api-tokens",
    label: "API Tokens",
    description: "Chaves para outro sistema conversar com o seu CRM.",
    icon: "Lock",
    group: "organizacao",
    section: "Dados e acesso",
    minRole: "admin",
  },
  {
    href: "/app/extensions",
    label: "Extensões",
    description:
      "Guias instalados para orientar o trabalho no CRM, com permissões e estado visíveis.",
    icon: "PuzzlePiece",
    group: "organizacao",
    section: "Sua empresa",
  },
  {
    // A porta da fonte de dados externa (migration 0372). Fica em "Dados e
    // acesso" porque é o MESMO eixo de API Tokens: por onde dado entra e sai do
    // CRM. NÃO é `admin` como as vizinhas de propósito — a decisão do dono (D2)
    // é que QUALQUER autenticado vê a lista e consulta os dados; só CRIAR e
    // editar conexão é `admin`. Gatear a leitura em `manager` esconderia do
    // atendente exatamente a fonte que responde o que o cliente pergunta.
    href: "/app/integracao-dados",
    label: "Dados externos",
    description:
      "Conecte um banco de dados de outro sistema para o agente consultar em tempo real.",
    icon: "PlugsConnected",
    group: "organizacao",
    section: "Dados e acesso",
    // SEM `sidebar`: o menu de Organização já estourou a dobra uma vez e hub é
    // onde se agrupa por uso. Configurar fonte de dados é tarefa de uma vez.
    //
    // Módulo opcional da instalação, desligado por padrão (doc 37): a porta só
    // existe onde quem administra o servidor o ligou, em `/admin/sistema`.
    modulo: "banco_externo",
  },
] as const satisfies readonly NavMetadata[];

export type NavDestinationId = (typeof NAV_CATALOG)[number]["href"];
