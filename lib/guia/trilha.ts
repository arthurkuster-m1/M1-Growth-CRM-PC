/**
 * A TRILHA DO GUIA em código: as 3 fases (Estruturação, Aquisição, Escala), as áreas e as ações,
 * como o Arthur aprovou em 28/11/2026. As fontes são:
 *   docs/PLANO-TRILHA-FASE-0-E-1-M1.md · docs/PLANO-TRILHA-FASE-2-M1.md · docs/PLANO-TRILHA-FASE-3-M1.md
 * Mudou o plano? Mude o documento e este arquivo juntos; `trilha.test.ts` barra id repetido,
 * passo do Guia que não existe e prazo ao contrário.
 *
 * Esta é uma VISÃO por cima do mapa de passos (`catalogo.ts`): cada ação pode apontar para um
 * passo do Guia (`passo: "P24"`), que é quem a detecta. Ação sem passo nasce manual.
 *
 * Tudo aqui é puro (sem banco, sem rede). As contas (progresso, próximas ações, tarefas da fase)
 * estão em `trilha-calculos.ts`.
 */

export const FASES_DA_TRILHA = [1, 2, 3] as const;
export type FaseDaTrilha = (typeof FASES_DA_TRILHA)[number];

export const NOME_DA_FASE: Record<FaseDaTrilha, string> = {
  1: "Estruturação",
  2: "Aquisição",
  3: "Escala",
};

export const DURACAO_DA_FASE: Record<FaseDaTrilha, string> = {
  1: "7 a 15 dias",
  2: "15 a 90 dias",
  3: "Ciclos mensais e trimestrais",
};

export const OBJETIVO_DA_FASE: Record<FaseDaTrilha, string> = {
  1: "Vamos estruturar sua empresa do zero para criar uma base sólida.",
  2: "Vamos encontrar um funil lucrativo para atrair leads qualificados e fazer a sua empresa vender.",
  3: "Com um funil validado, vamos criar e bater metas SMART e construir uma empresa que funcione sem você.",
};

export const AREAS = [
  "onboarding",
  "produto",
  "marketing",
  "vendas",
  "financeiro",
  "motores",
  "cs",
  "gestao",
] as const;
export type AreaDaTrilha = (typeof AREAS)[number];

export const NOME_DA_AREA: Record<AreaDaTrilha, string> = {
  onboarding: "Onboarding",
  produto: "Produto e Oferta",
  marketing: "Marketing",
  vendas: "Vendas",
  financeiro: "Financeiro e Metas",
  motores: "Motores de Aquisição",
  cs: "Customer Service",
  gestao: "Gestão e Time",
};

/** As áreas de cada fase, na ordem em que aparecem. */
export const AREAS_DA_FASE: Record<FaseDaTrilha, readonly AreaDaTrilha[]> = {
  1: ["onboarding", "produto", "marketing", "vendas", "financeiro"],
  2: ["produto", "motores", "vendas", "cs", "financeiro"],
  3: ["produto", "motores", "vendas", "cs", "financeiro", "gestao"],
};

/** Os motores de aquisição. Os 4 primeiros são os clássicos; os outros rodam no motor genérico. */
export const MOTORES = [
  { id: "pago", nome: "Tráfego pago", classico: true },
  { id: "organico", nome: "Tráfego orgânico", classico: true },
  { id: "fria", nome: "Prospecção fria", classico: true },
  { id: "quente", nome: "Prospecção quente (indicações)", classico: true },
  { id: "busca", nome: "Busca e Google Meu Negócio", classico: false },
  { id: "blog", nome: "Blog e SEO", classico: false },
  { id: "influenciadores", nome: "Influenciadores", classico: false },
  { id: "afiliados", nome: "Afiliados", classico: false },
  { id: "parcerias", nome: "Co-marketing e parcerias", classico: false },
  { id: "email", nome: "E-mail marketing", classico: false },
  { id: "video", nome: "YouTube e podcast", classico: false },
  { id: "eventos", nome: "Eventos, webinars e lives", classico: false },
  { id: "comunidade", nome: "Grupos e comunidade", classico: false },
  { id: "marketplaces", nome: "Marketplaces", classico: false },
  { id: "reativacao", nome: "Reativação da base", classico: false },
] as const;
export type MotorId = (typeof MOTORES)[number]["id"];

/** Como o cliente fecha a venda (D1 da Fase 0). Pode ser mais de um. */
export const MODELOS_DE_FECHAMENTO = [
  "reuniao",
  "checkout",
  "whatsapp",
  "presencial",
  "loja",
] as const;
export type ModeloDeFechamento = (typeof MODELOS_DE_FECHAMENTO)[number];

export type TipoDeAcao = "ciencia" | "arte";
export type QuemFaz = "agencia" | "cliente" | "ambos";
export type SuporteDoApp = "completo" | "parcial" | "lacuna";
export const RECORRENCIAS = ["semanal", "quinzenal", "mensal", "trimestral", "semestral"] as const;
export type Recorrencia = (typeof RECORRENCIAS)[number];

/**
 * Quando a ação acontece. `dias` são dias corridos desde o início da fase (inclusive: [1, 1] é o
 * primeiro dia). `recorrencia` repete. `sobDemanda` não tem data.
 */
export type PrazoDaAcao =
  { dias: readonly [number, number] } | { recorrencia: Recorrencia } | { sobDemanda: true };

export interface ConfiguracaoDaAcao {
  id: string;
  texto: string;
  /** O passo do Guia que detecta esta configuração, se houver. */
  passo?: string;
  /** Só vale se o cliente fecha por algum destes modelos. */
  soFechamento?: readonly ModeloDeFechamento[];
  /** Para onde o botão "Configurar" leva (endereço do app ou https). Vem da configuração do Guia. */
  href?: string;
}

export interface AcaoDaTrilha {
  /** "F1.ON.01": estável, é a chave do que se marca à mão e das tarefas geradas. */
  id: string;
  fase: FaseDaTrilha;
  area: AreaDaTrilha;
  titulo: string;
  tipo: TipoDeAcao;
  quem: QuemFaz;
  prazo: PrazoDaAcao;
  suporte: SuporteDoApp;
  /** O passo do Guia (`P24`) que detecta a ação. Sem ele a ação é manual. */
  passo?: string;
  /** A tela onde se faz, em português. */
  onde: string;
  /** Para onde o botão "Onde fazer" leva (endereço do app ou https). Vem da configuração do Guia. */
  href?: string;
  /** Tarefa criada pela agência na configuração do Guia (não vem do catálogo em código). */
  propria?: boolean;
  /** Só vale se este motor estiver ligado. */
  motor?: MotorId;
  /** Nasce desligada; a agência liga quando quiser. */
  opcional?: boolean;
  /** Na trilha rápida (já vende com regularidade): some ou vira revisão. */
  rapida?: "pula" | "revisa";
  /** Só vale se o cliente fecha por algum destes modelos. */
  soFechamento?: readonly ModeloDeFechamento[];
  /** `com`: só com time comercial · `sem`: só sem time comercial. */
  time?: "com" | "sem";
  dica?: string;
  configuracoes?: readonly ConfiguracaoDaAcao[];
}

// ─── ferramentas de quem escreve a lista ──────────────────────────────────────────────────────

const AREA_DO_CODIGO: Record<string, AreaDaTrilha> = {
  ON: "onboarding",
  PO: "produto",
  MK: "marketing",
  VE: "vendas",
  FI: "financeiro",
  MO: "motores",
  CS: "cs",
  GT: "gestao",
};
const TIPO: Record<"C" | "A", TipoDeAcao> = { C: "ciencia", A: "arte" };
const QUEM: Record<"ag" | "cl" | "am", QuemFaz> = { ag: "agencia", cl: "cliente", am: "ambos" };
const SUPORTE: Record<"C" | "P" | "L", SuporteDoApp> = {
  C: "completo",
  P: "parcial",
  L: "lacuna",
};

const d = (ini: number, fim: number): PrazoDaAcao => ({ dias: [ini, fim] });
const r = (recorrencia: Recorrencia): PrazoDaAcao => ({ recorrencia });
const SOB_DEMANDA: PrazoDaAcao = { sobDemanda: true };

/** `[texto, passo do Guia, só para estes modelos de fechamento]`. */
type Cfg = readonly [texto: string, passo?: string, soFechamento?: readonly ModeloDeFechamento[]];

type Extra = Partial<
  Pick<AcaoDaTrilha, "passo" | "motor" | "opcional" | "rapida" | "soFechamento" | "time" | "dica">
> & { cfg?: ReadonlyArray<Cfg> };

/** `a("F1.ON.01", título, "C"|"A", "ag"|"cl"|"am", prazo, "C"|"P"|"L", onde, extras)`. */
function a(
  id: string,
  titulo: string,
  tipo: "C" | "A",
  quem: "ag" | "cl" | "am",
  prazo: PrazoDaAcao,
  suporte: "C" | "P" | "L",
  onde: string,
  extra: Extra = {},
): AcaoDaTrilha {
  const [f = "", codigo = ""] = id.split(".");
  const area = AREA_DO_CODIGO[codigo];
  if (!area) throw new Error(`id de ação inválido: ${id}`);
  const { cfg, ...resto } = extra;
  return {
    id,
    fase: Number(f.slice(1)) as FaseDaTrilha,
    area,
    titulo,
    tipo: TIPO[tipo],
    quem: QUEM[quem],
    prazo,
    suporte: SUPORTE[suporte],
    onde,
    ...resto,
    ...(cfg
      ? {
          configuracoes: cfg.map(([texto, passo, soFechamento], i) => ({
            id: `${id}.c${i + 1}`,
            texto,
            ...(passo ? { passo } : {}),
            ...(soFechamento ? { soFechamento } : {}),
          })),
        }
      : {}),
  };
}

const REUNIAO = ["reuniao"] as const;
const CHECKOUT = ["checkout"] as const;
const WHATS = ["whatsapp"] as const;
const PRESENCIAL = ["presencial"] as const;
const LOJA = ["loja"] as const;

// ─── Fase 1: Estruturação ─────────────────────────────────────────────────────────────────────

const FASE_1: readonly AcaoDaTrilha[] = [
  // Onboarding (dia 1)
  a("F1.ON.01", "Revisar o Raio-X do cliente (Dossiê)", "C", "ag", d(1, 1), "P", "Guia › Dossiê", {
    cfg: [
      ["Raio-X conferido (Guia › Perguntas iniciais)"],
      ["Dados da empresa: nome, fuso e moeda", "P00.2"],
      ["Equipe e papéis: quem é agência, quem é cliente", "P00.4"],
    ],
  }),
  a(
    "F1.ON.02",
    "Escolher como preencher os estudos (manual, prompt ou IA)",
    "C",
    "ag",
    d(1, 1),
    "L",
    "Guia › Estudos",
  ),
  a(
    "F1.ON.03",
    "Mapear o funil atual e a estratégia de vendas",
    "A",
    "ag",
    d(1, 1),
    "C",
    "Estratégia › Mapeamento do funil",
    {
      passo: "P10",
    },
  ),
  a(
    "F1.ON.04",
    "Mapear o posicionamento atual",
    "A",
    "ag",
    d(1, 1),
    "C",
    "Estratégia › Posicionamento",
    {
      passo: "P11",
      cfg: [["Canais online listados, com prints", "P00.6"]],
    },
  ),
  a(
    "F1.ON.05",
    "Mapear a identidade da marca",
    "A",
    "am",
    d(1, 3),
    "C",
    "Estratégia › Identidade da marca",
    {
      passo: "P12",
      cfg: [["Logo e cor da marca no sistema", "P00.3"]],
    },
  ),
  a("F1.ON.06", "Confirmar acessos e materiais", "C", "cl", d(1, 3), "P", "Conexões", {
    passo: "P00.5",
    cfg: [
      ["Business Manager: acesso concedido à agência", "P00.5"],
      ["Conta de anúncios e Página do Facebook"],
      ["Instagram ligado pelo Business Manager (nunca por senha)"],
      ["Acesso ao domínio e ao DNS"],
      ["Pasta de materiais: identidade visual e referências"],
    ],
  }),
  a(
    "F1.ON.07",
    "Analisar gargalos e definir prioridades",
    "A",
    "ag",
    d(1, 1),
    "P",
    "Guia › Ideias",
  ),
  a(
    "F1.ON.08",
    "Gerar e enviar o plano e o cronograma ao cliente",
    "C",
    "ag",
    d(1, 1),
    "C",
    "Cronograma › link público",
    {
      passo: "P60",
    },
  ),

  // Produto e Oferta (dias 2 a 7)
  a(
    "F1.PO.01",
    "Planejamento empresarial",
    "A",
    "am",
    d(2, 3),
    "C",
    "Estratégia › Planejamento empresarial",
    {
      passo: "P23",
      rapida: "revisa",
    },
  ),
  a(
    "F1.PO.02",
    "Pesquisa de mercado",
    "C",
    "ag",
    d(2, 4),
    "P",
    "Estratégia › Persona ou Concorrência",
    {
      passo: "P20",
      rapida: "pula",
    },
  ),
  a(
    "F1.PO.03",
    "Persona e público-alvo",
    "A",
    "ag",
    d(3, 5),
    "C",
    "Estratégia › Estudo de persona",
    {
      passo: "P21",
      rapida: "revisa",
    },
  ),
  a(
    "F1.PO.04",
    "Análise de concorrência",
    "A",
    "ag",
    d(3, 5),
    "P",
    "Estratégia › Análise de concorrência",
    {
      passo: "P22",
      rapida: "revisa",
    },
  ),
  a("F1.PO.05", "Provas e autoridade", "A", "am", d(3, 6), "L", "Estratégia › Páginas", {
    rapida: "revisa",
  }),
  a("F1.PO.06", "Oferta magnética", "A", "am", d(5, 7), "C", "Estratégia › Produtos e ofertas", {
    passo: "P24",
    rapida: "revisa",
  }),
  a("F1.PO.07", "Esteira de produtos", "A", "am", d(5, 7), "C", "Estratégia › Produtos e ofertas", {
    passo: "P24",
    rapida: "revisa",
  }),
  a("F1.PO.08", "Iscas magnéticas", "A", "ag", d(6, 7), "P", "Estratégia › Produtos e ofertas", {
    passo: "P26",
    rapida: "pula",
  }),
  a("F1.PO.09", "Validar a oferta em conversa", "A", "am", d(6, 7), "P", "CRM › Anotações", {
    opcional: true,
    rapida: "pula",
    dica: "Apresente a oferta a 5 a 10 pessoas do perfil ideal antes de gastar com mídia.",
  }),

  // Marketing (dias 6 a 13)
  a("F1.MK.01", "Desenhar o funil de vendas", "A", "ag", d(6, 8), "C", "CRM › Funis", {
    passo: "P40",
    rapida: "revisa",
    cfg: [
      ["Funil criado no CRM com etapas de ganho e perda", "P40"],
      ["Próximo passo padrão de cada etapa", "P41"],
      ["Etapas Reunião agendada e Reunião realizada", undefined, REUNIAO],
      ["Etapas Checkout enviado e Comprou", undefined, CHECKOUT],
    ],
  }),
  a(
    "F1.MK.02",
    "Estratégia de marketing por motor ligado",
    "A",
    "ag",
    d(6, 8),
    "C",
    "Estratégia › Estratégias",
    {
      passo: "P50",
    },
  ),
  a(
    "F1.MK.03",
    "Posicionamento digital (site, link da bio, Google Meu Negócio, redes)",
    "C",
    "am",
    d(6, 10),
    "P",
    "Fora do sistema",
    {
      passo: "P31",
      cfg: [
        ["Site institucional no ar", "P31"],
        ["Google Meu Negócio completo", "P35"],
        ["Instagram, YouTube, Facebook e LinkedIn com bio e link"],
      ],
    },
  ),
  a("F1.MK.04", "Configurar as plataformas", "C", "ag", d(8, 11), "C", "Conexões", {
    passo: "P32",
    cfg: [
      ["Meta Ads conectado com Pixel e CAPI por etapa", "P32"],
      ["WhatsApp conectado", "P34"],
      ["Formulário ou webhook enviando o lead ao CRM", "P33"],
    ],
  }),
  a(
    "F1.MK.05",
    "Rastreamento e origem por motor (UTM padrão)",
    "C",
    "ag",
    d(9, 11),
    "C",
    "Campanhas",
    {
      passo: "P33",
    },
  ),
  a(
    "F1.MK.06",
    "Definir onde o lead entra e as perguntas qualificadoras (BANT)",
    "A",
    "ag",
    d(8, 12),
    "P",
    "Campanhas › Cadastro",
  ),
  a(
    "F1.MK.07",
    "Criativos iniciais (3 a 5 ganchos)",
    "A",
    "ag",
    d(9, 12),
    "C",
    "Campanhas › Criativos",
    {
      passo: "P51",
      cfg: [
        ["3 a 5 criativos cadastrados", "P51"],
        ["Abordagem do lead (primeira mensagem)", "P54"],
      ],
    },
  ),
  a(
    "F1.MK.08",
    "Relatórios ao vivo (painéis e link público)",
    "C",
    "ag",
    d(11, 13),
    "C",
    "Marketing › Dashboards",
    {
      passo: "P62",
      cfg: [
        ["Painéis de tráfego e vendas conferidos", "P62"],
        ["Metas do período preenchidas", "P63"],
        ["Link público enviado ao cliente"],
      ],
    },
  ),

  // Vendas (dias 8 a 15)
  a("F1.VE.01", "Processo de vendas e follow-up", "A", "am", d(8, 11), "C", "CRM; Automações", {
    passo: "P44",
    rapida: "revisa",
    cfg: [
      ["Resposta rápida ao lead: primeira resposta em minutos", "P46"],
      ["Próximo passo padrão por etapa", "P41"],
      ["Follow-up de quem não respondeu"],
      ["Google Agenda conectado", "P43", REUNIAO],
      ["Tipos de reunião e horários de cada atendente", "P42", REUNIAO],
      ["Anti no-show: confirmações e lembretes", "P44", REUNIAO],
      ["Plataforma de pagamento escolhida e testada", "P48", CHECKOUT],
      ["Checkout instalado no funil e página de obrigado", undefined, CHECKOUT],
      ["Venda lançada no CRM com o evento de compra para a Meta", "P47", CHECKOUT],
      ["WhatsApp conectado e respostas rápidas", "P34", WHATS],
      ["Agenda de visita", "P42", PRESENCIAL],
      ["Google Meu Negócio e pedido de avaliação", "P35", PRESENCIAL],
      ["Loja online conectada", undefined, LOJA],
    ],
  }),
  a(
    "F1.VE.02",
    "Sistema de métricas de vendas",
    "C",
    "ag",
    d(10, 12),
    "C",
    "CRM › Vendas; Dashboards",
    {
      passo: "P47",
    },
  ),
  a(
    "F1.VE.03",
    "Scripts de vendas (método CLOSER)",
    "A",
    "am",
    d(10, 13),
    "P",
    "Respostas rápidas; Anotações",
    {
      passo: "P45",
    },
  ),
  a(
    "F1.VE.04",
    "Implementar o CRM com os leads e clientes atuais",
    "C",
    "ag",
    d(11, 14),
    "C",
    "CRM › Importar leads",
    {
      passo: "P40",
      cfg: [
        ["Base atual importada"],
        ["Origem e funil de cada lead conferidos"],
        ["Time comercial convidado", "P00.4"],
      ],
    },
  ),
  a("F1.VE.05", "Treinamento do time de vendas", "A", "am", d(13, 15), "P", "Tarefas; Cronograma", {
    time: "com",
    rapida: "revisa",
  }),
  a(
    "F1.VE.06",
    "Definir quem atende e a regra de resposta rápida",
    "C",
    "am",
    d(13, 15),
    "C",
    "Equipe; Distribuição",
    {
      time: "sem",
    },
  ),

  // Financeiro e Metas (dias 2 a 8)
  a(
    "F1.FI.01",
    "Alvo do período: meta de 90 dias vira vendas, leads e investimento",
    "C",
    "am",
    d(2, 3),
    "P",
    "Estratégia › Planejamento empresarial",
    {
      passo: "P23",
    },
  ),
  a("F1.FI.02", "Margem e ponto de equilíbrio", "C", "am", d(3, 5), "P", "Dashboards › Business"),
  a(
    "F1.FI.03",
    "CAC máximo e LTV (referência de partida: LTV ÷ 3)",
    "A",
    "ag",
    d(5, 7),
    "P",
    "CRM › Métricas",
  ),
  a(
    "F1.FI.04",
    "Orçamento de marketing e divisão por motor",
    "A",
    "am",
    d(6, 8),
    "P",
    "Campanhas › Cadastro",
  ),
  a("F1.FI.05", "Metas SMART no Cronograma", "C", "ag", d(6, 8), "C", "Marketing › Cronograma", {
    passo: "P63",
  }),
  a("F1.FI.06", "Controle financeiro da empresa do cliente", "C", "am", d(8, 15), "C", "Finanças", {
    opcional: true,
  }),
];

// ─── Fase 2: Aquisição (dias contados desde o início da fase) ─────────────────────────────────

const FASE_2: readonly AcaoDaTrilha[] = [
  a(
    "F2.PO.01",
    "Teste A/B de ofertas e iscas",
    "A",
    "ag",
    d(1, 45),
    "P",
    "Estratégia › Produtos e ofertas; Campanhas",
    {
      passo: "P24",
      dica: "Hipótese, variantes, métrica, janela e decisão registradas.",
    },
  ),

  // Motores de Aquisição: gerais
  a(
    "F2.MO.01",
    "Escolher os motores e registrar responsável, meta e verba de cada um",
    "A",
    "am",
    d(1, 3),
    "C",
    "Guia › Motores",
  ),
  a(
    "F2.MO.02",
    "Testar iscas e ofertas para atrair os leads",
    "A",
    "ag",
    d(1, 30),
    "P",
    "Campanhas › Abordagens",
    {
      passo: "P54",
    },
  ),
  a(
    "F2.MO.03",
    "Adicionar qualificação e fricção para o volume extra se auto selecionar",
    "A",
    "ag",
    d(20, 45),
    "P",
    "Formulário e página de captura",
  ),
  // Tráfego pago
  a(
    "F2.MO.10",
    "Desenvolver landing pages e formulários",
    "A",
    "ag",
    d(1, 10),
    "P",
    "Campanhas › Cadastro (LP)",
    { motor: "pago", passo: "P30" },
  ),
  a(
    "F2.MO.11",
    "Direcionar a gravação dos criativos",
    "A",
    "ag",
    d(3, 8),
    "C",
    "Campanhas › Criativos",
    { motor: "pago", passo: "P51" },
  ),
  a(
    "F2.MO.12",
    "Design dos criativos estáticos",
    "C",
    "ag",
    d(5, 12),
    "C",
    "Campanhas › Criativos",
    { motor: "pago", passo: "P51" },
  ),
  a(
    "F2.MO.13",
    "Edição dos criativos em vídeo",
    "C",
    "ag",
    d(8, 15),
    "C",
    "Campanhas › Criativos",
    { motor: "pago", passo: "P51" },
  ),
  a(
    "F2.MO.14",
    "Copywriting dos roteiros, legendas e páginas",
    "A",
    "ag",
    d(3, 12),
    "C",
    "Campanhas › Criativos",
    { motor: "pago", passo: "P51" },
  ),
  a(
    "F2.MO.15",
    "Configurar as campanhas de tráfego nas plataformas",
    "C",
    "ag",
    d(12, 16),
    "C",
    "Campanhas › Cadastro",
    {
      motor: "pago",
      passo: "P52",
      cfg: [
        ["Campanha cadastrada com orçamento, período, meta de leads e página", "P52"],
        ["Dados da Meta chegando", "P53"],
      ],
    },
  ),
  a(
    "F2.MO.16",
    "Acompanhar e otimizar as campanhas (novos criativos, ajustes dentro e fora do gerenciador)",
    "A",
    "ag",
    r("semanal"),
    "C",
    "Campanhas; Guia › Ideias",
    {
      motor: "pago",
      passo: "P53",
    },
  ),
  a(
    "F2.MO.17",
    "Pesquisar ganchos e referências de criativos",
    "A",
    "ag",
    r("quinzenal"),
    "P",
    "Campanhas › Criativos",
    { motor: "pago" },
  ),
  // Tráfego orgânico
  a(
    "F2.MO.20",
    "Criar as páginas de captura",
    "A",
    "ag",
    d(1, 10),
    "P",
    "Campanhas › Cadastro (LP)",
    { motor: "organico", passo: "P30" },
  ),
  a(
    "F2.MO.21",
    "Criar a estratégia de conteúdo",
    "A",
    "ag",
    d(1, 7),
    "C",
    "Estratégia › Estratégias",
    { motor: "organico", passo: "P57" },
  ),
  a("F2.MO.22", "Direcionar as gravações", "A", "ag", r("semanal"), "P", "Tarefas", {
    motor: "organico",
  }),
  a("F2.MO.23", "Edição de vídeo", "C", "ag", r("semanal"), "P", "Tarefas", { motor: "organico" }),
  a("F2.MO.24", "Design dos posts estáticos", "C", "ag", r("semanal"), "P", "Tarefas", {
    motor: "organico",
  }),
  a("F2.MO.25", "Copy dos conteúdos", "A", "ag", r("semanal"), "P", "Tarefas", {
    motor: "organico",
  }),
  a(
    "F2.MO.26",
    "Metrificar e acompanhar os conteúdos por plataforma",
    "C",
    "ag",
    r("semanal"),
    "L",
    "Dashboards (manual por enquanto)",
    { motor: "organico" },
  ),
  // Prospecção fria
  a(
    "F2.MO.30",
    "Desenvolver a estrutura de prospecção",
    "C",
    "ag",
    d(1, 7),
    "P",
    "CRM › Prospecção",
    { motor: "fria", passo: "P55" },
  ),
  a(
    "F2.MO.31",
    "Copywriting do script de prospecção ativa",
    "A",
    "ag",
    d(3, 8),
    "P",
    "Respostas rápidas; Prospecção",
    { motor: "fria" },
  ),
  a(
    "F2.MO.32",
    "Desenvolver o bot de IA para prospecção",
    "A",
    "ag",
    d(7, 20),
    "P",
    "Agentes de IA (hoje pausada)",
    { motor: "fria" },
  ),
  a("F2.MO.33", "Extrair as listas de leads", "C", "ag", r("quinzenal"), "P", "CRM › Prospecção", {
    motor: "fria",
  }),
  a(
    "F2.MO.34",
    "Configurar a API oficial do WhatsApp",
    "C",
    "ag",
    d(3, 10),
    "C",
    "Conexões › WhatsApp",
    { motor: "fria", passo: "P34" },
  ),
  a("F2.MO.35", "Ativar e manter a IA", "C", "ag", r("semanal"), "P", "Agentes de IA", {
    motor: "fria",
  }),
  a(
    "F2.MO.36",
    "Metrificar e acompanhar os resultados",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Dashboards › Prospecção",
    { motor: "fria" },
  ),
  // Prospecção quente
  a(
    "F2.MO.40",
    "Desenvolver o script de indicações",
    "A",
    "am",
    d(1, 7),
    "P",
    "Respostas rápidas; Estratégia",
    { motor: "quente" },
  ),
  a(
    "F2.MO.41",
    "Copywriting do script de abordagens quentes",
    "A",
    "ag",
    d(3, 10),
    "P",
    "Respostas rápidas",
    { motor: "quente" },
  ),

  // Vendas
  a(
    "F2.VE.01",
    "Acompanhar o time comercial",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Dashboards › Atendimento",
  ),
  a(
    "F2.VE.02",
    "Reunião de qualidade dos leads (marketing e vendas)",
    "A",
    "am",
    r("quinzenal"),
    "P",
    "Guia › Aprendizados",
  ),
  a(
    "F2.VE.03",
    "Sessões de quebra de objeções com o time",
    "A",
    "am",
    r("quinzenal"),
    "P",
    "Agenda; Anotações",
  ),
  a(
    "F2.VE.04",
    "Analisar métricas de vendas",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Dashboards › Business",
    { passo: "P62" },
  ),
  a(
    "F2.VE.05",
    "Otimizar taxas de conversão (comparecimento, vendas e follow-ups)",
    "A",
    "ag",
    r("quinzenal"),
    "P",
    "Guia › Ideias; Automações",
    { passo: "P44" },
  ),
  a(
    "F2.VE.06",
    "Recuperar leads perdidos e sem resposta",
    "C",
    "ag",
    r("mensal"),
    "C",
    "CRM; Automações",
    { passo: "P75" },
  ),

  // Customer Service
  a(
    "F2.CS.01",
    "Plano de Customer Success por produto",
    "A",
    "am",
    d(20, 30),
    "L",
    "Estratégia › Páginas",
  ),
  a(
    "F2.CS.02",
    "Onboarding do cliente novo",
    "A",
    "am",
    d(20, 30),
    "P",
    "Automações; Respostas rápidas",
    {
      cfg: [
        ["Mensagem de boas-vindas pronta no canal principal"],
        ["Passo a passo dos 7 primeiros dias enviado"],
        ["Contato em 48 horas"],
        ["Vitória rápida entregue"],
        ["Tempo até o primeiro valor registrado"],
      ],
    },
  ),
  a("F2.CS.03", "Aplicar o método G.R.O.W.T.H", "A", "am", d(30, 45), "P", "Automações; Tarefas", {
    cfg: [
      ["G: alinhar o que é sucesso e registrar o resultado esperado"],
      ["R: enviar o caminho de sucesso pessoal e as instruções"],
      ["O: garantir a primeira experiência com vitória rápida"],
      ["W: ajudar o serviço a se encaixar na rotina do cliente"],
      ["T: acompanhar, reconhecer, recompensar e comunicar o progresso"],
      ["H: passar para o suporte contínuo e dizer onde tirar dúvidas"],
    ],
  }),
  a(
    "F2.CS.04",
    "Suporte em 5 minutos: os 3 baldes",
    "C",
    "am",
    d(30, 45),
    "C",
    "Respostas rápidas; Dashboards › Atendimento",
    {
      cfg: [
        ["Últimos 50 contatos classificados em Balde 1, 2 ou 3"],
        ["3 templates criados: respostas prontas, triagem e escalonamento"],
        ["Templates cadastrados como respostas rápidas", "P45"],
        ["SLA interno de 5 minutos fixado e medido", "P46"],
      ],
    },
  ),
  a("F2.CS.05", "Script para pedir depoimentos", "A", "ag", d(30, 40), "P", "Respostas rápidas"),
  a("F2.CS.06", "Método H.E.A.R e o Angry Boat", "A", "am", d(40, 55), "P", "Tarefas; Cronograma", {
    cfg: [
      ["Roteiro com os 4 passos: ouvir, empatizar, pedir desculpas, resolver"],
      ["Treino do time com simulação"],
      ["Motivo de cada reclamação registrado"],
    ],
  }),
  a("F2.CS.07", "Programa de indicação simples", "A", "am", d(45, 60), "L", "Motor genérico"),
  a(
    "F2.CS.08",
    "Medir a satisfação e as 6 métricas (churn, LTV, NPS, TTV, CSAT, engajamento)",
    "C",
    "ag",
    d(45, 60),
    "P",
    "CRM › Métricas",
  ),
  a("F2.CS.09", "Expansão, renovação e revenda", "A", "am", r("mensal"), "C", "CRM; Automações"),

  // Financeiro e Metas
  a(
    "F2.FI.01",
    "Conferir o CAC real contra o CAC máximo, por motor",
    "C",
    "ag",
    r("semanal"),
    "P",
    "Dashboards › Tráfego Pago",
  ),
  a(
    "F2.FI.02",
    "Acompanhar o ritmo de gasto e de leads",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Campanhas",
  ),
  a("F2.FI.03", "Fechar o mês", "C", "am", r("mensal"), "C", "Dashboards › Business"),
  a(
    "F2.FI.04",
    "Recalcular o LTV com dados reais e ajustar o CAC máximo",
    "A",
    "ag",
    r("mensal"),
    "P",
    "CRM › Métricas",
  ),
  a("F2.FI.05", "Prazo para recuperar o CAC", "C", "ag", r("mensal"), "L", "Manual"),
  a(
    "F2.FI.06",
    "Decidir a verba por motor: escalar, manter ou cortar",
    "A",
    "am",
    r("mensal"),
    "P",
    "Campanhas",
  ),
  a(
    "F2.FI.07",
    "Fluxo de caixa e parcelas vencidas",
    "C",
    "am",
    r("mensal"),
    "P",
    "CRM › Vendas; Finanças",
  ),
  a(
    "F2.FI.08",
    "Reunião mensal de resultados e aprendizados",
    "A",
    "am",
    r("mensal"),
    "C",
    "Guia › Aprendizados",
  ),
  a("F2.FI.09", "Revisar as metas SMART", "A", "ag", r("mensal"), "C", "Marketing › Cronograma", {
    passo: "P63",
  }),
];

// ─── Fase 3: Escala (ciclos) ──────────────────────────────────────────────────────────────────

const FASE_3: readonly AcaoDaTrilha[] = [
  a(
    "F3.PO.01",
    "Novas ofertas e expansão do LTV",
    "A",
    "am",
    r("trimestral"),
    "C",
    "Estratégia › Produtos e ofertas",
    { passo: "P24" },
  ),
  a(
    "F3.PO.02",
    "Testar ofertas e preços novos de forma contínua",
    "A",
    "ag",
    r("mensal"),
    "P",
    "Estratégia › Produtos e ofertas",
  ),
  a(
    "F3.PO.03",
    "Revisar a oferta a cada 6 meses",
    "C",
    "ag",
    r("semestral"),
    "C",
    "Estratégia › Produtos e ofertas",
    { passo: "P24" },
  ),
  a("F3.PO.04", "Ouvir a base para novos produtos", "A", "am", r("trimestral"), "P", "CRM"),
  a(
    "F3.PO.05",
    "Lançamentos e picos de venda",
    "A",
    "am",
    r("trimestral"),
    "P",
    "Cronograma; Campanhas",
  ),

  a(
    "F3.MO.01",
    "Acompanhar e otimizar os motores ativos",
    "A",
    "ag",
    r("semanal"),
    "P",
    "Campanhas; Dashboards",
  ),
  a(
    "F3.MO.02",
    "Pesquisar novas oportunidades (públicos, formatos, plataformas, ângulos)",
    "A",
    "ag",
    r("mensal"),
    "P",
    "Guia › Ideias",
  ),
  a("F3.MO.03", "Escalar a verba e o volume em degraus", "A", "am", r("mensal"), "P", "Campanhas", {
    dica: "A verba só sobe se o CAC real estiver dentro do limite; sobe em degraus, mede e recua se passar.",
  }),
  a(
    "F3.MO.04",
    "Criar novas campanhas (picos de vendas, novas ofertas, novas iscas)",
    "A",
    "ag",
    r("mensal"),
    "C",
    "Campanhas › Cadastro",
  ),
  a("F3.MO.05", "Calendário comercial do ano", "A", "am", r("trimestral"), "P", "Cronograma"),
  a(
    "F3.MO.06",
    "Nova iniciativa (nova plataforma ou novo formato)",
    "A",
    "am",
    r("mensal"),
    "P",
    "Estratégia › Estratégias",
  ),
  a(
    "F3.MO.07",
    "Ligar o segundo motor e os seguintes, com responsável, meta e verba",
    "A",
    "am",
    SOB_DEMANDA,
    "C",
    "Guia › Motores",
  ),
  a(
    "F3.MO.08",
    "Escalar o time de prospecção e testar novas abordagens",
    "A",
    "am",
    r("mensal"),
    "P",
    "CRM › Prospecção",
    { motor: "fria" },
  ),
  a(
    "F3.MO.09",
    "Regra de risco de concentração (nenhum motor acima de 50% da receita)",
    "C",
    "ag",
    r("trimestral"),
    "L",
    "Dashboards",
  ),

  a(
    "F3.VE.01",
    "Acompanhar o time comercial",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Dashboards › Atendimento",
  ),
  a(
    "F3.VE.02",
    "Sessões de quebra de objeções com o time",
    "A",
    "am",
    r("quinzenal"),
    "P",
    "Agenda; Anotações",
  ),
  a(
    "F3.VE.03",
    "Analisar métricas de vendas",
    "C",
    "ag",
    r("semanal"),
    "C",
    "Dashboards › Business",
    { passo: "P62" },
  ),
  a(
    "F3.VE.04",
    "Escalar o time comercial: contratação e treinamento de novos vendedores",
    "A",
    "am",
    SOB_DEMANDA,
    "P",
    "Equipe; Tarefas",
    {
      cfg: [
        ["Perfil da vaga definido"],
        ["Processo seletivo com simulação de venda"],
        ["Onboarding de 30 dias com scripts e acompanhamento"],
        ["Meta de rampagem do novo vendedor"],
      ],
    },
  ),
  a("F3.VE.05", "Metas e comissão por pessoa", "A", "am", r("mensal"), "L", "Cronograma"),
  a(
    "F3.VE.06",
    "Previsão de vendas do pipeline",
    "C",
    "ag",
    r("mensal"),
    "P",
    "CRM › Oportunidades",
  ),
  a(
    "F3.VE.07",
    "Atualizar o playbook de vendas",
    "A",
    "am",
    r("trimestral"),
    "L",
    "Respostas rápidas; Anotações",
  ),
  a(
    "F3.VE.08",
    "Distribuir os leads por desempenho",
    "C",
    "ag",
    r("mensal"),
    "P",
    "Configurações › Distribuição de atendimento",
  ),

  a(
    "F3.CS.01",
    "Otimizar a jornada de sucesso dos clientes (depoimentos e indicações)",
    "A",
    "am",
    r("mensal"),
    "P",
    "Automações",
  ),
  a(
    "F3.CS.02",
    "Analisar retenção e revenda (churn, recompra, LTV, NPS)",
    "C",
    "ag",
    r("mensal"),
    "P",
    "CRM › Métricas",
  ),
  a(
    "F3.CS.03",
    "IA humanizada para suporte no WhatsApp (começa em modo Assistido)",
    "A",
    "am",
    SOB_DEMANDA,
    "P",
    "Agentes de IA (hoje pausada)",
    {
      dica: "A IA sugere e uma pessoa aprova; só depois de treinada vai para o modo automático.",
    },
  ),
  a("F3.CS.04", "Ações de revenda com o CRM", "A", "ag", r("mensal"), "C", "CRM; Automações", {
    passo: "P75",
  }),
  a(
    "F3.CS.05",
    "Alerta de risco de cancelamento de clientes",
    "C",
    "ag",
    r("mensal"),
    "P",
    "CRM › Radar",
  ),
  a(
    "F3.CS.06",
    "Escalar o programa de indicação",
    "A",
    "am",
    r("trimestral"),
    "L",
    "Motor genérico",
  ),
  a("F3.CS.07", "Clube ou comunidade de clientes", "A", "am", SOB_DEMANDA, "L", "Motor genérico", {
    opcional: true,
  }),

  a(
    "F3.FI.01",
    "Metas SMART trimestrais e anuais",
    "A",
    "am",
    r("trimestral"),
    "C",
    "Marketing › Cronograma",
    { passo: "P63" },
  ),
  a(
    "F3.FI.02",
    "Margem líquida por linha de produto e DRE simples",
    "C",
    "ag",
    r("mensal"),
    "P",
    "Finanças",
  ),
  a(
    "F3.FI.03",
    "LTV por CAC saudável e revisão do CAC máximo",
    "A",
    "ag",
    r("mensal"),
    "P",
    "CRM › Métricas",
  ),
  a("F3.FI.04", "Orçamento anual por área", "A", "am", r("trimestral"), "L", "Manual"),
  a("F3.FI.05", "Previsão de receita", "C", "ag", r("mensal"), "L", "Manual"),
  a(
    "F3.FI.06",
    "Reserva de caixa e política de reinvestimento",
    "A",
    "am",
    r("trimestral"),
    "P",
    "Finanças",
  ),

  a(
    "F3.GT.01",
    "Mapear as 5 rotinas críticas e escrever os processos",
    "C",
    "am",
    r("semestral"),
    "P",
    "Anotações; Tarefas",
  ),
  a(
    "F3.GT.02",
    "Matriz de delegação: o que o dono faz e o que passa a outra pessoa",
    "A",
    "am",
    SOB_DEMANDA,
    "L",
    "Anotações",
  ),
  a(
    "F3.GT.03",
    "Primeira contratação: cargo, perfil e onboarding",
    "A",
    "am",
    SOB_DEMANDA,
    "P",
    "Equipe; Tarefas",
  ),
  a("F3.GT.04", "Cargos e responsabilidades", "C", "am", SOB_DEMANDA, "C", "Equipe", {
    passo: "P00.4",
  }),
  a(
    "F3.GT.05",
    "Rotina de reuniões (semanal, mensal e trimestral)",
    "A",
    "am",
    r("mensal"),
    "P",
    "Agenda; Cronograma",
  ),
  a("F3.GT.06", "Metas por área e por pessoa", "A", "am", r("trimestral"), "L", "Cronograma"),
  a(
    "F3.GT.07",
    "Teste do dono fora: 2 semanas sem o dono na operação",
    "A",
    "am",
    SOB_DEMANDA,
    "L",
    "Cronograma",
    {
      dica: "Marco de maturidade da empresa.",
    },
  ),
];

/**
 * Todas as ações, na ordem: fase, área e posição, EM VIGOR para quem pergunta. A agência edita o
 * catálogo em "Configuração do Guia" (para todas as empresas ou só para uma), então `ACOES` é uma
 * lista que responde pelo catálogo certo:
 *   · no servidor, o da empresa da requisição (um resolvedor registrado por `catalogo-guardado.ts`,
 *     isolado por requisição);
 *   · no navegador, o que a tela recebeu e pôs em vigor com `aplicarCatalogo`.
 * Sem nenhum dos dois, é o catálogo em código. `ACOES_BASE` é o de código, intocado.
 */
export const ACOES_BASE: readonly AcaoDaTrilha[] = [...FASE_1, ...FASE_2, ...FASE_3];
const DO_NAVEGADOR: AcaoDaTrilha[] = [...ACOES_BASE];

let resolvedor: (() => readonly AcaoDaTrilha[] | undefined) | null = null;
/** Quem responde pelo catálogo da requisição em andamento (só o servidor registra). */
export function definirResolvedorDeCatalogo(
  fn: (() => readonly AcaoDaTrilha[] | undefined) | null,
): void {
  resolvedor = fn;
}
const emVigor = (): readonly AcaoDaTrilha[] => resolvedor?.() ?? DO_NAVEGADOR;

export const ACOES: AcaoDaTrilha[] = new Proxy(DO_NAVEGADOR, {
  get: (_alvo, prop) => Reflect.get(emVigor(), prop),
  has: (_alvo, prop) => Reflect.has(emVigor(), prop),
  ownKeys: () => Reflect.ownKeys(emVigor()),
  getOwnPropertyDescriptor: (_alvo, prop) => {
    const d = Reflect.getOwnPropertyDescriptor(emVigor(), prop);
    return d ? { ...d, configurable: true } : undefined;
  },
});

/** Põe em vigor, NO NAVEGADOR, o catálogo que a tela recebeu (o de código com as edições). */
export function aplicarCatalogo(acoes: readonly AcaoDaTrilha[]): void {
  DO_NAVEGADOR.splice(0, DO_NAVEGADOR.length, ...acoes);
}

/** Volta ao catálogo em código (sem edições). */
export function restaurarCatalogoBase(): void {
  aplicarCatalogo(ACOES_BASE);
}

export const acaoPorId = (id: string): AcaoDaTrilha | undefined => ACOES.find((x) => x.id === id);

export const acoesDaFase = (fase: FaseDaTrilha): readonly AcaoDaTrilha[] =>
  ACOES.filter((x) => x.fase === fase);

/** O id é de uma ação ou de uma configuração que existe no catálogo em vigor? */
export const itemDaTrilhaExiste = (id: string): boolean =>
  ACOES.some((x) => x.id === id || (x.configuracoes ?? []).some((c) => c.id === id));
