/**
 * A FASE 0 DO GUIA — as perguntas iniciais, em código. Fonte: `docs/PLANO-TRILHA-FASE-0-E-1-M1.md`
 * (aprovado pelo Arthur em 28/11/2026). São feitas com o cliente numa reunião; as respostas formatam
 * o app (qual trilha, quais motores, quais configurações) e alimentam o Dossiê.
 *
 * Tudo aqui é puro (sem banco, sem rede). O que o banco guarda é só o mapa `id da pergunta → resposta`
 * (`guia_onboarding.respostas`); o catálogo mora aqui, versionado e testado.
 *
 * Valores: `texto`/`longo`/`link` = string · `numero` = inteiro ≥ 0 · `dinheiro` = centavos ·
 * `percentual` = 0 a 100 · `escolha` = uma opção · `multipla` = várias opções · `sim_nao` = booleano.
 */
import { MODELOS_DE_FECHAMENTO, MOTORES, type ModeloDeFechamento, type MotorId } from "./trilha";
import { trilhaDaRegularidade, type ContextoDaTrilha } from "./trilha-calculos";

export const BLOCOS = [
  {
    id: "antes",
    titulo: "Antes da reunião",
    ajuda: "O cliente preenche ou a agência preenche por ele.",
  },
  { id: "visao", titulo: "Visão e expectativas" },
  { id: "empresa", titulo: "Sobre a empresa" },
  {
    id: "vende",
    titulo: "Como vende",
    ajuda: "Marque tudo o que se aplica: uma empresa pode ter vários modelos.",
  },
  { id: "partida", titulo: "Ponto de partida" },
  { id: "swot", titulo: "SWOT" },
  { id: "produtos", titulo: "Produto e oferta" },
  { id: "autoridade", titulo: "Autoridade e provas" },
  { id: "publico", titulo: "Público-alvo e qualificação" },
  { id: "oportunidades", titulo: "Oportunidades e metrificação" },
  { id: "numeros", titulo: "Números e orçamento" },
  { id: "restricoes", titulo: "Requisitos e restrições" },
  {
    id: "acessos",
    titulo: "Acessos e materiais",
    ajuda: "Nunca peça senha: o acesso é pelo Business Manager.",
  },
] as const;
export type BlocoDaFase0 = (typeof BLOCOS)[number]["id"];

export type TipoDePergunta =
  | "texto"
  | "longo"
  | "link"
  | "numero"
  | "dinheiro"
  | "percentual"
  | "escolha"
  | "multipla"
  | "sim_nao";

/** O que a resposta faz: molda o app, alimenta o Dossiê, vira tarefa. */
export type Efeito = "molda" | "dossie" | "tarefa";

export interface Opcao {
  valor: string;
  rotulo: string;
}

export interface PerguntaDaFase0 {
  id: string;
  bloco: BlocoDaFase0;
  tipo: TipoDePergunta;
  rotulo: string;
  ajuda?: string;
  opcoes?: readonly Opcao[];
  /** Uma das que libera o app: não aceita "Não sei". */
  obrigatoria?: boolean;
  efeitos: readonly Efeito[];
}

export interface RespostaDaFase0 {
  valor?: unknown;
  /** "Não sei": vira a tarefa "Levantar X". Não vale nas obrigatórias. */
  naoSei?: boolean;
  /** Quem respondeu (só importa no bloco "Antes da reunião"). */
  por?: "cliente" | "agencia";
}
export type RespostasDaFase0 = Readonly<Record<string, RespostaDaFase0>>;

// ─── ferramentas de quem escreve a lista ──────────────────────────────────────────────────────

const op = (...pares: Array<readonly [string, string]>): Opcao[] =>
  pares.map(([valor, rotulo]) => ({ valor, rotulo }));

type Extra = { ajuda?: string; opcoes?: readonly Opcao[]; obrigatoria?: boolean };

function q(
  id: string,
  bloco: BlocoDaFase0,
  tipo: TipoDePergunta,
  rotulo: string,
  efeitos: readonly Efeito[],
  extra: Extra = {},
): PerguntaDaFase0 {
  return { id, bloco, tipo, rotulo, efeitos, ...extra };
}

const DOS = ["dossie"] as const;
const MOLDA = ["molda"] as const;
const TAREFA = ["tarefa"] as const;

const OPCOES_MOTORES: Opcao[] = MOTORES.map((m) => ({ valor: m.id, rotulo: m.nome }));

export const PERGUNTAS: readonly PerguntaDaFase0[] = [
  // A. antes da reunião
  q("A1", "antes", "texto", "Nome da empresa", DOS, { obrigatoria: true }),
  q("A2", "antes", "texto", "WhatsApp de atendimento (para onde vão os leads)", MOLDA, {
    obrigatoria: true,
  }),
  q("A3", "antes", "link", "Site", DOS),
  q("A4a", "antes", "texto", "Instagram (link ou @)", DOS),
  q("A4b", "antes", "link", "Canal do YouTube", DOS),
  q("A4c", "antes", "link", "LinkedIn", DOS),
  q("A4d", "antes", "link", "TikTok", DOS),
  q("A4e", "antes", "link", "Facebook", DOS),
  q("A4f", "antes", "link", "Google Meu Negócio", DOS),
  q(
    "A5",
    "antes",
    "longo",
    "Maiores concorrentes e inspirações (até 3, um por linha, com link)",
    DOS,
  ),
  q("A6", "antes", "link", "Pasta de materiais (logo, imagens, vídeos, referências)", TAREFA),

  // B. visão e expectativas
  q("B1", "visao", "longo", "Onde quer chegar em 12 meses? Qual é a visão?", DOS),
  q("B2", "visao", "escolha", "O que pesa mais: lead qualificado ou volume?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["qualificado", "Lead qualificado"],
      ["volume", "Volume"],
      ["equilibrio", "Equilibrado"],
    ),
  }),
  q("B3", "visao", "longo", "Metas com clareza: seguidores, faturamento, ticket", DOS),
  q("B4", "visao", "longo", "Como quer ser visto e lembrado?", DOS),
  q("B5", "visao", "longo", "Como imagina a rotina, a empresa e a equipe?", DOS),

  // C. sobre a empresa
  q("C1", "empresa", "longo", "Resumo breve sobre a empresa", DOS),
  q("C2", "empresa", "escolha", "Nicho", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["clinica", "Clínica ou saúde"],
      ["imobiliaria", "Imobiliária"],
      ["servico", "Serviços ou agência"],
      ["loja", "Loja"],
      ["infoproduto", "Curso ou infoproduto"],
      ["advocacia", "Advocacia"],
      ["outro", "Outro"],
    ),
  }),
  q("C3", "empresa", "escolha", "Momento financeiro da empresa", MOLDA, {
    obrigatoria: true,
    opcoes: op(["estagnada", "Estagnada"], ["crescendo", "Crescendo"], ["declinio", "Em declínio"]),
  }),
  q("C4", "empresa", "numero", "Há quantos anos a empresa existe?", DOS),
  q("C4b", "empresa", "numero", "Quantas pessoas trabalham na empresa?", DOS),
  q("C5", "empresa", "escolha", "Região de atuação", MOLDA, {
    opcoes: op(
      ["local", "Local (cidade ou região)"],
      ["estadual", "Estadual"],
      ["nacional", "Nacional"],
      ["online", "Online"],
    ),
  }),

  // D. como vende
  q("D1", "vende", "multipla", "Como o cliente fecha com vocês?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["reuniao", "Reunião ou ligação"],
      ["checkout", "Checkout ou link de pagamento"],
      ["whatsapp", "WhatsApp direto"],
      ["presencial", "Presencial"],
      ["loja", "Loja online"],
    ),
  }),
  q("D2", "vende", "multipla", "Como o lead chega hoje?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["formulario", "Formulário ou página"],
      ["whatsapp", "WhatsApp"],
      ["ligacao", "Ligação"],
      ["indicacao", "Indicação"],
      ["presencial", "Presencial"],
    ),
  }),
  q("D3a", "vende", "escolha", "Quem atende os contatos hoje?", MOLDA, {
    obrigatoria: true,
    opcoes: op(["ninguem", "Ninguém em especial"], ["dono", "O dono"], ["time", "Um time"]),
  }),
  q("D3b", "vende", "escolha", "Em quanto tempo costuma responder?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["minutos", "Em minutos"],
      ["horas", "Em horas"],
      ["dia", "No mesmo dia"],
      ["mais", "Mais que isso"],
    ),
  }),
  q("D4", "vende", "sim_nao", "Tem time comercial?", MOLDA, { obrigatoria: true }),
  q("D5", "vende", "escolha", "Quanto dura o ciclo de venda?", MOLDA, {
    opcoes: op(
      ["dia", "No mesmo dia"],
      ["dias", "Dias"],
      ["semanas", "Semanas"],
      ["meses", "Meses"],
    ),
  }),
  q("D6", "vende", "escolha", "Já usa CRM ou planilha?", MOLDA, {
    obrigatoria: true,
    opcoes: op(["nenhum", "Nada"], ["planilha", "Planilha"], ["crm", "CRM"]),
  }),
  q("D6b", "vende", "texto", "Qual CRM ou planilha?", TAREFA),
  q("D7", "vende", "multipla", "O cliente volta a comprar, assina ou indica?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["recompra", "Recompra"],
      ["recorrencia", "Recorrência"],
      ["indicacao", "Indicação"],
      ["nenhum", "Nenhum dos três"],
    ),
  }),
  q("D8", "vende", "escolha", "Quer usar IA no atendimento?", MOLDA, {
    obrigatoria: true,
    opcoes: op(["sim", "Sim"], ["depois", "Mais tarde"], ["nao", "Não"]),
  }),
  q("D9", "vende", "multipla", "Quais motores de aquisição topa usar?", MOLDA, {
    obrigatoria: true,
    ajuda: "O app recomenda um motor principal. Pode ligar quantos quiser.",
    opcoes: OPCOES_MOTORES,
  }),
  q("D10", "vende", "sim_nao", "Alguém aceita aparecer e produzir conteúdo toda semana?", MOLDA),
  q(
    "D11",
    "vende",
    "escolha",
    "Quantos compradores em potencial dá para listar pelo nome?",
    MOLDA,
    {
      opcoes: op(
        ["poucos", "Poucos (menos de mil)"],
        ["milhares", "Milhares"],
        ["muitos", "Muitos e dispersos"],
      ),
    },
  ),

  // E. ponto de partida
  q("E1", "partida", "longo", "Qual a principal fonte de clientes hoje?", DOS),
  q(
    "E2",
    "partida",
    "longo",
    "Como o cliente compra? Qual o fluxo atual (anúncios, oferta e marca, posicionamento, vendas, pós-venda)?",
    DOS,
  ),
  q("E3", "partida", "longo", "O que já trouxe mais retorno?", DOS),
  q("E4", "partida", "longo", "O que já tentaram e deu muito errado?", DOS),
  q("E5", "partida", "multipla", "Qual o maior gargalo hoje?", MOLDA, {
    opcoes: op(
      ["leads", "Poucos leads"],
      ["qualificacao", "Leads desqualificados"],
      ["resposta", "Demora para responder"],
      ["conversao", "Baixa conversão em venda"],
      ["noshow", "Faltas (no-show)"],
      ["retencao", "Clientes não voltam"],
      ["caixa", "Caixa"],
    ),
  }),
  q("E5b", "partida", "longo", "Explique o gargalo", DOS),

  // F. SWOT
  q(
    "F1",
    "swot",
    "longo",
    "Forças: o que fazem bem, o que os diferencia, por que os clientes compram",
    DOS,
  ),
  q(
    "F2",
    "swot",
    "longo",
    "Fraquezas: o que está abaixo do esperado e o que poderia melhorar",
    DOS,
  ),
  q(
    "F3",
    "swot",
    "longo",
    "Oportunidades: lacunas de mercado e recursos para melhorar as fraquezas",
    DOS,
  ),
  q(
    "F4",
    "swot",
    "longo",
    "Ameaças: mudanças no setor, tendências e onde os concorrentes vão melhor",
    DOS,
  ),

  // G. produto e oferta (o carro-chefe; outros produtos entram depois)
  q("G0a", "produtos", "numero", "Vendas do carro-chefe há 3 meses", DOS, {
    ajuda: "Define se o cliente segue a trilha rápida ou a completa.",
  }),
  q("G0b", "produtos", "numero", "Vendas do carro-chefe há 2 meses", DOS),
  q("G0c", "produtos", "numero", "Vendas do carro-chefe no último mês", DOS),
  q("G1", "produtos", "longo", "Quais são os produtos que vendem hoje?", DOS),
  q(
    "G2",
    "produtos",
    "texto",
    "Qual produto tem a maior margem e a maior facilidade de entrega?",
    DOS,
  ),
  q("G3", "produtos", "texto", "Qual é o carro-chefe (o foco do marketing)?", DOS),
  q("G4", "produtos", "longo", "Qual é a esteira de produtos e como eles se conectam?", DOS),
  q("G5", "produtos", "longo", "O que está incluso no carro-chefe?", DOS),
  q("G6", "produtos", "dinheiro", "Ticket médio do carro-chefe", DOS),
  q("G7", "produtos", "longo", "Preço, condições, frete e descontos", DOS),
  q("G8", "produtos", "percentual", "Margem do carro-chefe", DOS),
  q("G9", "produtos", "numero", "Média de vendas por mês", DOS),
  q("G10", "produtos", "percentual", "Peso do carro-chefe no faturamento", DOS),
  q("G11", "produtos", "longo", "Qual é a promessa? (específica e real)", DOS),
  q("G12", "produtos", "longo", "Quais problemas o produto resolve?", DOS),
  q("G13", "produtos", "texto", "Quanto tempo leva para o cliente sentir o benefício?", DOS),
  q("G14", "produtos", "longo", "Quais são as vitórias rápidas depois da compra?", DOS),
  q("G15", "produtos", "texto", "O que a pessoa gosta de fazer e não precisa parar de fazer?", DOS),
  q("G16", "produtos", "texto", "O que a pessoa não gosta de fazer e não precisa mais fazer?", DOS),

  // H. autoridade
  q("H1", "autoridade", "numero", "Quantos clientes já atendeu?", DOS),
  q("H2", "autoridade", "numero", "Quantos atingiram o resultado e ficaram satisfeitos?", DOS),
  q("H3", "autoridade", "sim_nao", "Tem depoimentos em texto?", TAREFA),
  q("H4", "autoridade", "sim_nao", "Tem depoimentos em vídeo?", TAREFA),
  q(
    "H5",
    "autoridade",
    "sim_nao",
    "Dá para fazer um estudo de caso de um cliente de sucesso?",
    TAREFA,
  ),
  q("H6", "autoridade", "longo", "Qual garantia pode oferecer?", DOS),
  q("H7", "autoridade", "longo", "Tem um método próprio? Ele é único?", DOS),
  q("H8", "autoridade", "longo", "Por que a solução funciona?", DOS),

  // I. público-alvo e qualificação
  q("I1", "publico", "texto", "Idade média do cliente ideal", DOS),
  q("I2", "publico", "escolha", "É mais homem, mulher ou equilibrado?", DOS, {
    opcoes: op(["homem", "Homem"], ["mulher", "Mulher"], ["equilibrado", "Equilibrado"]),
  }),
  q("I3", "publico", "texto", "Região ou cidade que mais concentra clientes", DOS),
  q("I4", "publico", "texto", "Faixa de renda e escolaridade", DOS),
  q("I5", "publico", "longo", "Quais medos o cliente sente em relação ao problema?", DOS),
  q("I6", "publico", "longo", "A dor visceral (o medo das 3 da manhã)", DOS),
  q("I7", "publico", "longo", "Que objetivos de vida ele liga à solução?", DOS),
  q(
    "I8",
    "publico",
    "longo",
    "O que ele ganha, em status, transformação ou alívio, ao comprar? (o ganho oculto)",
    DOS,
  ),
  q("I9", "publico", "longo", "Onde busca informação antes de comprar?", DOS),
  q("I10", "publico", "longo", "As 3 principais objeções antes de fechar", DOS),
  q("I11", "publico", "longo", "O que já experimentou de soluções concorrentes?", DOS),
  q("I12", "publico", "longo", "O que faz o cliente perceber que tem o problema (gatilho)?", DOS),
  q("I13", "publico", "multipla", "O que mais pesa na decisão?", DOS, {
    opcoes: op(
      ["preco", "Preço"],
      ["autoridade", "Autoridade"],
      ["velocidade", "Velocidade"],
      ["garantia", "Garantia"],
      ["status", "Status"],
    ),
  }),
  q("I14", "publico", "longo", "O que gera confiança nele?", DOS),
  q(
    "I15",
    "publico",
    "longo",
    "O que faz um lead ser qualificado? Quais perguntas poderiam estar no formulário?",
    MOLDA,
  ),
  q("I16", "publico", "dinheiro", "BANT: orçamento mínimo que o cliente precisa ter", MOLDA),
  q("I17", "publico", "texto", "BANT: quem precisa estar na reunião para fechar?", MOLDA),
  q("I18", "publico", "longo", "BANT: o que indica a necessidade real?", MOLDA),
  q("I19", "publico", "longo", "BANT: o que indica o prazo (timing) de compra?", MOLDA),

  // J. oportunidades e metrificação
  q(
    "J1",
    "oportunidades",
    "longo",
    "Que problema o cliente tem que ainda não estão resolvendo?",
    DOS,
  ),
  q("J2", "oportunidades", "longo", "Como medem os resultados? Quais métricas usam?", DOS),
  q("J3", "oportunidades", "sim_nao", "Fazem pesquisa com os clientes?", TAREFA),

  // K. números e orçamento
  q("K1", "numeros", "numero", "Vendas nos últimos 12 meses", DOS),
  q("K2", "numeros", "dinheiro", "Faturamento nos últimos 12 meses", DOS),
  q("K3", "numeros", "percentual", "Margem de contribuição (lucro por venda)", DOS),
  q("K4", "numeros", "dinheiro", "Faturamento do melhor mês", DOS),
  q("K5", "numeros", "dinheiro", "Meta de faturamento para os próximos 90 dias", MOLDA),
  q("K6", "numeros", "percentual", "Taxa de conversão atual de lead em venda", MOLDA),
  q("K7", "numeros", "dinheiro", "Custo atual por lead (CPL)", MOLDA),
  q("K8", "numeros", "dinheiro", "Quanto investe por mês em marketing hoje", DOS),
  q("K9", "numeros", "dinheiro", "Verba disponível por mês", MOLDA, { obrigatoria: true }),

  // L. requisitos e restrições
  q("L1", "restricoes", "longo", "O que precisa estar no projeto (requisitos)?", DOS),
  q("L2", "restricoes", "longo", "O que não pode estar de jeito nenhum (restrições)?", DOS),
  q("L3", "restricoes", "escolha", "Existe órgão regulador que limita a comunicação?", MOLDA, {
    opcoes: op(
      ["nao", "Não"],
      ["saude", "Saúde"],
      ["juridico", "Jurídico"],
      ["financeiro", "Financeiro"],
      ["outro", "Outro"],
    ),
  }),

  // M. acessos e materiais
  q("M1", "acessos", "escolha", "Business Manager da Meta", TAREFA, {
    opcoes: op(
      ["concedido", "Tem e concedeu acesso à agência"],
      ["tem", "Tem, falta conceder o acesso"],
      ["nao", "Não tem"],
    ),
  }),
  q("M2", "acessos", "sim_nao", "Conta de anúncios criada", TAREFA),
  q("M3", "acessos", "sim_nao", "Página do Facebook ligada", TAREFA),
  q("M4", "acessos", "sim_nao", "Instagram ligado ao Business Manager", TAREFA),
  q("M5", "acessos", "sim_nao", "Acesso ao domínio e ao DNS", TAREFA),
  q("M6", "acessos", "sim_nao", "Identidade visual enviada (logo, imagens, vídeos)", TAREFA),
  q("M7", "acessos", "sim_nao", "Materiais de referência enviados", TAREFA),
];

const POR_ID = new Map(PERGUNTAS.map((p) => [p.id, p]));
export const perguntaPorId = (id: string): PerguntaDaFase0 | undefined => POR_ID.get(id);
export const perguntasDoBloco = (bloco: BlocoDaFase0): PerguntaDaFase0[] =>
  PERGUNTAS.filter((p) => p.bloco === bloco);
export const OBRIGATORIAS: readonly PerguntaDaFase0[] = PERGUNTAS.filter((p) => p.obrigatoria);

// ─── validação ────────────────────────────────────────────────────────────────────────────────

const ehTexto = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const ehInteiro = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

/** O valor tem a forma que a pergunta pede? */
export function valorValido(p: PerguntaDaFase0, v: unknown): boolean {
  const valores = (p.opcoes ?? []).map((o) => o.valor);
  switch (p.tipo) {
    case "texto":
      return ehTexto(v, 300);
    case "longo":
      return ehTexto(v, 4000);
    case "link":
      return ehTexto(v, 500) && /^https?:\/\/\S+$/i.test(v.trim());
    case "numero":
      return ehInteiro(v, 100_000_000);
    case "dinheiro":
      return ehInteiro(v, 100_000_000_000);
    case "percentual":
      return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100;
    case "escolha":
      return typeof v === "string" && valores.includes(v);
    case "multipla":
      return (
        Array.isArray(v) &&
        v.length > 0 &&
        v.length <= valores.length &&
        new Set(v).size === v.length &&
        v.every((x) => typeof x === "string" && valores.includes(x))
      );
    case "sim_nao":
      return typeof v === "boolean";
  }
}

/**
 * Uma resposta que chegou de fora → a resposta limpa, ou `null` se não vale. "Não sei" não vale
 * nas obrigatórias (elas liberam o app) e descarta qualquer valor.
 */
export function limparResposta(
  p: PerguntaDaFase0,
  entrada: { valor?: unknown; naoSei?: boolean; por?: string },
): RespostaDaFase0 | null {
  const por = entrada.por === "cliente" || entrada.por === "agencia" ? entrada.por : undefined;
  if (entrada.naoSei === true) {
    if (p.obrigatoria) return null;
    return { naoSei: true, ...(por ? { por } : {}) };
  }
  if (!valorValido(p, entrada.valor)) return null;
  const valor = typeof entrada.valor === "string" ? entrada.valor.trim() : entrada.valor;
  return { valor, ...(por ? { por } : {}) };
}

// ─── o que as respostas dizem ─────────────────────────────────────────────────────────────────

/** Tem resposta de verdade (valor preenchido, não "Não sei")? */
export const respondida = (r: RespostaDaFase0 | undefined): boolean =>
  !!r && r.naoSei !== true && r.valor !== undefined && r.valor !== null;

/** As obrigatórias que ainda não têm resposta: é o que segura a liberação do app. */
export function faltandoParaLiberar(respostas: RespostasDaFase0): PerguntaDaFase0[] {
  return OBRIGATORIAS.filter((p) => !respondida(respostas[p.id]));
}

export const liberada = (respostas: RespostasDaFase0): boolean =>
  faltandoParaLiberar(respostas).length === 0;

export interface ProgressoDoBloco {
  bloco: BlocoDaFase0;
  total: number;
  respondidas: number;
  /** "Não sei" marcado: não conta como respondida, mas já foi tratada. */
  naoSei: number;
}

export function progressoDosBlocos(respostas: RespostasDaFase0): ProgressoDoBloco[] {
  return BLOCOS.map((b) => {
    const lista = perguntasDoBloco(b.id);
    return {
      bloco: b.id,
      total: lista.length,
      respondidas: lista.filter((p) => respondida(respostas[p.id])).length,
      naoSei: lista.filter((p) => respostas[p.id]?.naoSei === true).length,
    };
  });
}

function lista(r: RespostaDaFase0 | undefined): string[] {
  return respondida(r) && Array.isArray(r?.valor) ? (r.valor as string[]) : [];
}
const numero = (r: RespostaDaFase0 | undefined): number | null =>
  respondida(r) && typeof r?.valor === "number" ? r.valor : null;

/**
 * O contexto da trilha, vindo das respostas: modelo de fechamento (D1), motores (D9), time (D4) e
 * a trilha (G0: vendas dos 3 últimos meses contra o ticket). Sem resposta, o padrão é o mais seguro:
 * trilha completa, nenhum modelo, tráfego pago e com time.
 */
export function contextoDasRespostas(respostas: RespostasDaFase0): ContextoDaTrilha {
  const fechamento = lista(respostas.D1).filter((v): v is ModeloDeFechamento =>
    (MODELOS_DE_FECHAMENTO as readonly string[]).includes(v),
  );
  const ids = new Set<string>(MOTORES.map((m) => m.id));
  const motores = lista(respostas.D9).filter((v): v is MotorId => ids.has(v));
  const vendas = [respostas.G0a, respostas.G0b, respostas.G0c].map(numero);
  const historico = vendas.every((v): v is number => v !== null) ? vendas : [];
  const d4 = respostas.D4;
  return {
    tipo: trilhaDaRegularidade(numero(respostas.G6), historico),
    motores: motores.length > 0 ? motores : ["pago"],
    fechamento,
    temTime: respondida(d4) ? d4?.valor === true : true,
  };
}

export interface AlvoDoPeriodo {
  /** Custo para trazer um cliente: CPL ÷ taxa de conversão (e NÃO vezes). Centavos. */
  cacCents: number | null;
  vendasNecessarias: number | null;
  leadsNecessarios: number | null;
  /** Leads necessários × CPL. Centavos. */
  investimentoNecessarioCents: number | null;
}

/**
 * O "alvo": a meta de 90 dias (K5) vira vendas (meta ÷ ticket G6), leads (vendas ÷ conversão K6) e
 * investimento (leads × CPL K7). Qualquer dado faltando deixa o que depende dele em `null`.
 */
export function alvoDoPeriodo(respostas: RespostasDaFase0): AlvoDoPeriodo {
  const meta = numero(respostas.K5);
  const ticket = numero(respostas.G6);
  const conv = numero(respostas.K6);
  const cpl = numero(respostas.K7);
  const taxa = conv !== null && conv > 0 ? conv / 100 : null;
  const vendas = meta !== null && ticket !== null && ticket > 0 ? Math.ceil(meta / ticket) : null;
  const leads = vendas !== null && taxa !== null ? Math.ceil(vendas / taxa) : null;
  return {
    cacCents: cpl !== null && taxa !== null ? Math.round(cpl / taxa) : null,
    vendasNecessarias: vendas,
    leadsNecessarios: leads,
    investimentoNecessarioCents: leads !== null && cpl !== null ? leads * cpl : null,
  };
}
