/**
 * A FASE 0 DO GUIA — as perguntas iniciais, em código. Fonte: `docs/PLANO-TRILHA-FASE-0-E-1-M1.md`
 * (aprovado pelo Arthur em 28/11/2026). São feitas com o cliente numa reunião; as respostas formatam
 * o app (qual trilha, quais motores, quais configurações) e alimentam o Dossiê.
 *
 * Tudo aqui é puro (sem banco, sem rede). O que o banco guarda é só o mapa `id da pergunta → resposta`
 * (`guia_onboarding.respostas`); o catálogo mora aqui, versionado e testado.
 *
 * Valores: `texto`/`longo`/`link` = string · `numero` = inteiro ≥ 0 · `dinheiro` = centavos ·
 * `percentual` = 0 a 100 · `escolha` = uma opção · `multipla` = várias opções · `sim_nao` = booleano ·
 * `produtos` = lista de `ProdutoDaFase0` · `plano` = `PlanoEditado` (o que a pessoa mudou no plano).
 *
 * Enxugada em 22/12/2026 com o Arthur (de 113 para 43 perguntas). NUNCA apague uma pergunta que já foi
 * ao ar: mova para `ANTIGAS`. O banco só devolve respostas de ids que existem aqui, e a gravação
 * seguinte apagaria de vez a resposta de um id que sumiu.
 */
import { MODELOS_DE_FECHAMENTO, MOTORES, type ModeloDeFechamento, type MotorId } from "./trilha";
import { limparValidacao } from "./validacao";
import { limparPlano } from "./plano-editado";
import { trilhaDaRegularidade, type ContextoDaTrilha } from "./trilha-calculos";

/** Quando a pergunta é feita: o cliente antes, a agência na reunião, a agência depois. */
export const MOMENTOS = [
  { id: "antes", titulo: "Antes da reunião", ajuda: "O cliente responde, ou a agência por ele." },
  { id: "reuniao", titulo: "Na reunião", ajuda: "A agência pergunta e já sai com os acessos." },
  { id: "depois", titulo: "Depois da reunião", ajuda: "Decisões da agência." },
] as const;
export type MomentoDaFase0 = (typeof MOMENTOS)[number]["id"];

export const BLOCOS = [
  { id: "antes", momento: "antes", titulo: "Dados do cliente" },
  { id: "empresa", momento: "reuniao", titulo: "A empresa" },
  { id: "produtos", momento: "reuniao", titulo: "Produtos e oferta" },
  { id: "vende", momento: "reuniao", titulo: "Como vende" },
  { id: "metas", momento: "reuniao", titulo: "Metas e problemas" },
  { id: "publico", momento: "reuniao", titulo: "O cliente ideal" },
  { id: "marca", momento: "reuniao", titulo: "Provas, marca e limites" },
  {
    id: "acessos",
    momento: "reuniao",
    titulo: "Acessos: conectar agora",
    ajuda: "Resolva com o cliente ao lado. Nunca peça senha: o acesso é pelo Business Manager.",
  },
  { id: "agencia", momento: "depois", titulo: "Decisões da agência" },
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
  | "sim_nao"
  | "produtos"
  | "plano"
  | "validacao";

/** O que a resposta faz: molda o app, alimenta o Dossiê, vira tarefa. */
export type Efeito = "molda" | "dossie" | "tarefa";

export interface Opcao {
  valor: string;
  rotulo: string;
}

export interface PerguntaDaFase0 {
  id: string;
  /** `antigas` = saiu da lista (dez/2026): não se pergunta mais, mas a resposta dada continua valendo. */
  bloco: BlocoDaFase0 | "antigas" | "caminho";
  tipo: TipoDePergunta;
  rotulo: string;
  /** O nome do campo, quando a pergunta tem mais de um (o `rotulo` é o título do conjunto). */
  campo?: string;
  ajuda?: string;
  /** Esta é um campo de outra pergunta (o id dela): aparece junto e não conta à parte. */
  parteDe?: string;
  /** Aceita "Não temos, mas queremos" e "Não é interesse" (links e canais). */
  aceitaNaoTem?: boolean;
  /** Telas para resolver na hora, durante a reunião (abrem em outra aba). */
  atalhos?: readonly { rotulo: string; href: string }[];
  opcoes?: readonly Opcao[];
  /** Uma das que libera o app: não aceita "Não sei". */
  obrigatoria?: boolean;
  efeitos: readonly Efeito[];
}

/** Um canal que a empresa não tem: `quer` = pretende ter (oportunidade); `nao` = não é interesse. */
export const NAO_TEM = ["quer", "nao"] as const;
export type NaoTem = (typeof NAO_TEM)[number];

export const COBRANCAS = ["unico", "mensal", "sob-consulta"] as const;
/** Um item da pergunta P1 (tipo `produtos`). */
export interface ProdutoDaFase0 {
  nome: string;
  cobranca: (typeof COBRANCAS)[number];
  precoCents: number | null;
  /** Quanto sobra de cada venda, em %. */
  margem: number | null;
  vendasMes: number | null;
  /** O carro-chefe: no máximo um. */
  chefe: boolean;
}
export const MAXIMO_DE_PRODUTOS = 30;

export interface RespostaDaFase0 {
  valor?: unknown;
  /** "Não sei": entra na lista do que falta levantar. Não vale nas obrigatórias. */
  naoSei?: boolean;
  naoTem?: NaoTem;
  /** Quem respondeu (só importa no bloco "Antes da reunião"). */
  por?: "cliente" | "agencia";
}
export type RespostasDaFase0 = Readonly<Record<string, RespostaDaFase0>>;

// ─── ferramentas de quem escreve a lista ──────────────────────────────────────────────────────

const op = (...pares: Array<readonly [string, string]>): Opcao[] =>
  pares.map(([valor, rotulo]) => ({ valor, rotulo }));

type Extra = Partial<Omit<PerguntaDaFase0, "id" | "bloco" | "tipo" | "rotulo" | "efeitos">>;

function q(
  id: string,
  bloco: PerguntaDaFase0["bloco"],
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

const CONEXOES = "/app/connections";
const BM = { rotulo: "Abrir o Business Manager", href: "https://business.facebook.com/settings" };

/** As perguntas em uso, na ordem em que são feitas. */
export const ATIVAS: readonly PerguntaDaFase0[] = [
  // antes da reunião
  q("A1", "antes", "texto", "Qual é o nome da empresa?", DOS, { obrigatoria: true }),
  q("A2", "antes", "texto", "Qual WhatsApp vai receber os contatos?", MOLDA, {
    obrigatoria: true,
    atalhos: [{ rotulo: "Conectar o WhatsApp", href: CONEXOES }],
  }),
  q("A3", "antes", "link", "Onde a empresa está na internet?", DOS, {
    campo: "Site",
    ajuda:
      "O que não existe também é resposta: diga se querem ter ou se não é interesse. Isso define onde vamos trabalhar.",
    aceitaNaoTem: true,
  }),
  q("A4a", "antes", "texto", "Instagram", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A4f", "antes", "link", "Google Meu Negócio", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A4e", "antes", "link", "Facebook", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A4d", "antes", "link", "TikTok", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A4b", "antes", "link", "YouTube", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A4c", "antes", "link", "LinkedIn", DOS, { parteDe: "A3", aceitaNaoTem: true }),
  q("A5", "antes", "longo", "Quais são os 3 maiores concorrentes ou inspirações?", DOS, {
    ajuda: "Um por linha, com o link.",
  }),
  q("A6", "antes", "link", "Qual é o link da pasta de materiais?", TAREFA, {
    ajuda: "Logo, fotos, vídeos e referências.",
  }),
  q("G0a", "antes", "numero", "Quantas vendas do produto principal em cada mês?", DOS, {
    campo: "Há 3 meses",
    ajuda: "Define se o cliente segue a trilha rápida ou a completa.",
  }),
  q("G0b", "antes", "numero", "Há 2 meses", DOS, { parteDe: "G0a" }),
  q("G0c", "antes", "numero", "No último mês", DOS, { parteDe: "G0a" }),
  q("K2", "antes", "dinheiro", "Quanto a empresa fatura?", DOS, {
    campo: "Nos últimos 12 meses",
  }),
  q("K15", "antes", "dinheiro", "Hoje, por mês", MOLDA, { parteDe: "K2" }),
  q("K6", "antes", "percentual", "De cada 100 contatos, quantos viram venda?", MOLDA, {
    campo: "Contatos que viram venda (%)",
  }),
  q("K14", "antes", "percentual", "Contatos que são bons, os MQL (%)", MOLDA, { parteDe: "K6" }),
  q("K10", "antes", "numero", "Contatos novos por mês", MOLDA, { parteDe: "K6" }),
  q("K7", "antes", "dinheiro", "Quanto custa cada contato hoje", MOLDA, { parteDe: "K6" }),

  // a empresa
  q("C1", "empresa", "longo", "O que a empresa faz e para quem?", DOS, { campo: "Resumo" }),
  q("C4", "empresa", "numero", "Anos de empresa", DOS, { parteDe: "C1" }),
  q("C4b", "empresa", "numero", "Pessoas na equipe", DOS, { parteDe: "C1" }),
  q("C2", "empresa", "escolha", "Qual é o nicho?", MOLDA, {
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
  q("C6", "empresa", "escolha", "Em que momento está o negócio?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["ideia", "É uma ideia"],
      ["comecando", "Começando a vender"],
      ["vende", "Já vende todo mês"],
    ),
  }),
  q("C5", "empresa", "escolha", "Onde vocês atendem?", MOLDA, {
    opcoes: op(
      ["local", "Cidade ou região"],
      ["estadual", "Estado"],
      ["nacional", "Brasil todo"],
      ["online", "Online"],
    ),
  }),

  // produtos e oferta
  q("P1", "produtos", "produtos", "Quais produtos ou serviços vocês vendem?", DOS, {
    ajuda:
      "Comece pelos 3 que mais vendem. Marque a estrela no carro-chefe, o que o marketing vai puxar.",
  }),
  q("G6", "produtos", "dinheiro", "Quanto o cliente gasta, em média?", DOS, {
    ajuda: "O ticket médio. Em branco, o app usa a média dos produtos cadastrados acima.",
  }),
  q("G5", "produtos", "longo", "O que está incluso no carro-chefe?", DOS, {
    campo: "O que inclui (um item por linha)",
  }),
  q("H6", "produtos", "longo", "Garantia que podem oferecer", DOS, { parteDe: "G5" }),
  q("G11", "produtos", "longo", "Que problema ele resolve e que resultado prometem?", DOS, {
    ajuda: "Só o que dá para cumprir e provar.",
  }),

  // como vende
  q("D1", "vende", "multipla", "Como o cliente fecha com vocês?", MOLDA, {
    obrigatoria: true,
    ajuda: "Marque tudo o que se aplica.",
    opcoes: op(
      ["reuniao", "Reunião ou ligação"],
      ["checkout", "Checkout ou link de pagamento"],
      ["whatsapp", "WhatsApp direto"],
      ["presencial", "Presencial"],
      ["loja", "Loja online"],
    ),
  }),
  q("D2", "vende", "multipla", "Por onde os contatos chegam hoje?", MOLDA, {
    obrigatoria: true,
    ajuda: "Marque tudo o que se aplica.",
    opcoes: op(
      ["formulario", "Formulário ou página"],
      ["whatsapp", "WhatsApp"],
      ["ligacao", "Ligação"],
      ["indicacao", "Indicação"],
      ["presencial", "Presencial"],
    ),
  }),
  q("E1", "vende", "longo", "De onde vem a maioria dos clientes?", DOS, {
    campo: "Principal fonte de clientes",
  }),
  q("E3", "vende", "longo", "O que já deu mais retorno", DOS, { parteDe: "E1" }),
  q("D3a", "vende", "escolha", "Quem atende os contatos hoje?", MOLDA, {
    obrigatoria: true,
    campo: "Quem atende",
    opcoes: op(["ninguem", "Ninguém em especial"], ["dono", "O dono"], ["time", "Um time"]),
  }),
  q("D3b", "vende", "escolha", "Em quanto tempo responde", MOLDA, {
    parteDe: "D3a",
    opcoes: op(
      ["minutos", "Em minutos"],
      ["horas", "Em horas"],
      ["dia", "No mesmo dia"],
      ["mais", "Mais que isso"],
    ),
  }),
  q("D5", "vende", "escolha", "Do primeiro contato até fechar, quanto tempo leva?", MOLDA, {
    opcoes: op(
      ["dia", "No mesmo dia"],
      ["dias", "Dias"],
      ["semanas", "Semanas"],
      ["meses", "Meses"],
    ),
  }),
  q("D7", "vende", "multipla", "O cliente volta a comprar, assina ou indica?", MOLDA, {
    obrigatoria: true,
    opcoes: op(
      ["recompra", "Recompra"],
      ["recorrencia", "Recorrência"],
      ["indicacao", "Indicação"],
      ["nenhum", "Nenhum dos três"],
    ),
  }),
  q("D6", "vende", "escolha", "Onde guardam os contatos hoje?", MOLDA, {
    campo: "Onde guardam",
    opcoes: op(["nenhum", "Em nada"], ["planilha", "Planilha"], ["crm", "CRM"]),
  }),
  q("D6b", "vende", "texto", "Qual CRM ou planilha", TAREFA, { parteDe: "D6" }),
  q("D10", "vende", "sim_nao", "Alguém da empresa topa aparecer em vídeo toda semana?", MOLDA),

  // metas e problemas
  q("K11", "metas", "dinheiro", "Aonde querem chegar?", MOLDA, {
    campo: "Meta de faturamento por mês",
    ajuda:
      "O prazo sai da conta: quantos clientes novos cabem por mês e quanto tempo cada um fica. Sem limite de clientes, deixe em branco.",
  }),
  q("K12", "metas", "numero", "Clientes novos que dá para receber por mês", MOLDA, {
    parteDe: "K11",
  }),
  q("K13", "metas", "escolha", "Cada cliente paga", MOLDA, {
    parteDe: "K11",
    opcoes: op(["mensal", "Todo mês"], ["unico", "Uma vez"]),
  }),
  q("K16", "metas", "numero", "Quantos meses o cliente fica, se paga todo mês", MOLDA, {
    parteDe: "K11",
  }),
  q("B1", "metas", "longo", "Onde querem estar em 12 meses", DOS, { parteDe: "K11" }),
  q("K9", "metas", "dinheiro", "Quanto podem investir em anúncios por mês?", MOLDA, {
    obrigatoria: true,
  }),
  q("E5", "metas", "multipla", "Qual é o maior problema hoje?", MOLDA, {
    campo: "Maior gargalo",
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
  q("E5b", "metas", "longo", "Por que isso acontece", DOS, { parteDe: "E5" }),
  q("E4", "metas", "longo", "O que já tentaram e deu errado?", DOS),

  // o cliente ideal
  q("I1", "publico", "longo", "Quem é o melhor cliente que vocês já tiveram?", DOS, {
    ajuda: "Pense numa pessoa real: idade, onde mora, o que faz. Não precisa do nome.",
  }),
  q("I6", "publico", "longo", "O que estava acontecendo na vida dele para procurar vocês?", DOS, {
    ajuda: "A dor, o medo e o que fez decidir agora.",
  }),
  q("I10", "publico", "longo", "Quais são os 3 motivos que mais fazem alguém não fechar?", DOS, {
    ajuda: "Um por linha.",
  }),
  q("I15", "publico", "longo", "Que contato vale a pena atender? E qual não vale?", MOLDA, {
    ajuda: "Orçamento mínimo, quem decide, urgência e o que descarta.",
  }),

  // provas, marca e limites
  q("H1", "marca", "numero", "Que provas vocês têm?", DOS, { campo: "Clientes já atendidos" }),
  q("H3", "marca", "sim_nao", "Têm depoimentos em texto?", TAREFA, { parteDe: "H1" }),
  q("H4", "marca", "sim_nao", "Têm depoimentos em vídeo?", TAREFA, { parteDe: "H1" }),
  q("H5", "marca", "sim_nao", "Têm caso com resultado para contar?", TAREFA, { parteDe: "H1" }),
  q("H7", "marca", "longo", "O que fazem diferente dos outros e por que funciona?", DOS),
  q("B4", "marca", "longo", "Como querem ser vistos e como falam com o cliente?", DOS),
  q("L2", "marca", "longo", "O que não pode aparecer nem ser prometido?", DOS, {
    campo: "O que não pode de jeito nenhum",
  }),
  q("L1", "marca", "longo", "O que não pode faltar", DOS, { parteDe: "L2" }),

  // acessos, para sair da reunião conectado
  q("M1", "acessos", "escolha", "A agência já tem acesso ao Business Manager da Meta?", TAREFA, {
    opcoes: op(
      ["concedido", "Sim, acesso concedido"],
      ["tem", "Eles têm, falta conceder"],
      ["nao", "Não têm Business Manager"],
    ),
    atalhos: [BM],
  }),
  q("M2", "acessos", "sim_nao", "A conta de anúncios está criada e conectada?", TAREFA, {
    atalhos: [{ rotulo: "Conectar o Meta Ads", href: `${CONEXOES}?aba=meta-ads` }, BM],
  }),
  q("M3", "acessos", "sim_nao", "A Página do Facebook está ligada?", TAREFA, {
    atalhos: [{ rotulo: "Conectar redes sociais", href: `${CONEXOES}?aba=sociais` }, BM],
  }),
  q("M4", "acessos", "sim_nao", "O Instagram está ligado ao Business Manager?", TAREFA, {
    atalhos: [{ rotulo: "Conectar redes sociais", href: `${CONEXOES}?aba=sociais` }, BM],
  }),
  q("M5", "acessos", "sim_nao", "Temos acesso ao domínio e ao DNS?", TAREFA, {
    ajuda: "Peça um convite no painel onde o domínio foi comprado, nunca a senha.",
  }),

  // depois da reunião
  q("S1", "agencia", "multipla", "Quais serviços foram contratados?", DOS, {
    obrigatoria: true,
    opcoes: op(
      ["trafego", "Tráfego pago"],
      ["social", "Social media"],
      ["criativos", "Criativos e vídeos"],
      ["paginas", "Site ou página de captura"],
      ["crm", "CRM e atendimento"],
      ["estrategia", "Estratégia e oferta"],
      ["outro", "Outro"],
    ),
  }),
  q("D9", "agencia", "multipla", "Quais motores de aquisição vamos ligar?", MOLDA, {
    obrigatoria: true,
    campo: "Motores",
    ajuda: "O app recomenda um motor principal. Pode ligar quantos quiser.",
    opcoes: OPCOES_MOTORES,
  }),
  q("D11", "agencia", "escolha", "Quantos compradores dá para listar pelo nome", MOLDA, {
    parteDe: "D9",
    opcoes: op(
      ["poucos", "Poucos (menos de mil)"],
      ["milhares", "Milhares"],
      ["muitos", "Muitos e dispersos"],
    ),
  }),
];

/** Saíram da lista, mas o que já foi respondido continua guardado, no Raio-X e no Dossiê. */
export const ANTIGAS: readonly PerguntaDaFase0[] = [
  q("B2", "antigas", "escolha", "O que pesa mais: lead qualificado ou volume?", MOLDA, {
    opcoes: op(
      ["qualificado", "Lead qualificado"],
      ["volume", "Volume"],
      ["equilibrio", "Equilibrado"],
    ),
  }),
  q("B3", "antigas", "longo", "Metas com clareza: seguidores, faturamento, ticket", DOS),
  q("B5", "antigas", "longo", "Como imagina a rotina, a empresa e a equipe?", DOS),
  q("C3", "antigas", "escolha", "Momento financeiro da empresa", MOLDA, {
    opcoes: op(["estagnada", "Estagnada"], ["crescendo", "Crescendo"], ["declinio", "Em declínio"]),
  }),
  q("D4", "antigas", "sim_nao", "Tem time comercial?", MOLDA, {}),
  q("D8", "antigas", "escolha", "Quer usar IA no atendimento?", MOLDA, {
    opcoes: op(["sim", "Sim"], ["depois", "Mais tarde"], ["nao", "Não"]),
  }),
  q(
    "E2",
    "antigas",
    "longo",
    "Como o cliente compra? Qual o fluxo atual (anúncios, oferta e marca, posicionamento, vendas, pós-venda)?",
    DOS,
  ),
  q(
    "F1",
    "antigas",
    "longo",
    "Forças: o que fazem bem, o que os diferencia, por que os clientes compram",
    DOS,
  ),
  q(
    "F2",
    "antigas",
    "longo",
    "Fraquezas: o que está abaixo do esperado e o que poderia melhorar",
    DOS,
  ),
  q(
    "F3",
    "antigas",
    "longo",
    "Oportunidades: lacunas de mercado e recursos para melhorar as fraquezas",
    DOS,
  ),
  q(
    "F4",
    "antigas",
    "longo",
    "Ameaças: mudanças no setor, tendências e onde os concorrentes vão melhor",
    DOS,
  ),
  q("G1", "antigas", "longo", "Quais são os produtos que vendem hoje?", DOS),
  q(
    "G2",
    "antigas",
    "texto",
    "Qual produto tem a maior margem e a maior facilidade de entrega?",
    DOS,
  ),
  q("G3", "antigas", "texto", "Qual é o carro-chefe (o foco do marketing)?", DOS),
  q("G4", "antigas", "longo", "Qual é a esteira de produtos e como eles se conectam?", DOS),
  q("G7", "antigas", "longo", "Preço, condições, frete e descontos", DOS),
  q("G8", "antigas", "percentual", "Margem do carro-chefe", DOS),
  q("G9", "antigas", "numero", "Média de vendas por mês", DOS),
  q("G10", "antigas", "percentual", "Peso do carro-chefe no faturamento", DOS),
  q("G12", "antigas", "longo", "Quais problemas o produto resolve?", DOS),
  q("G13", "antigas", "texto", "Quanto tempo leva para o cliente sentir o benefício?", DOS),
  q("G14", "antigas", "longo", "Quais são as vitórias rápidas depois da compra?", DOS),
  q("G15", "antigas", "texto", "O que a pessoa gosta de fazer e não precisa parar de fazer?", DOS),
  q("G16", "antigas", "texto", "O que a pessoa não gosta de fazer e não precisa mais fazer?", DOS),
  q("H2", "antigas", "numero", "Quantos atingiram o resultado e ficaram satisfeitos?", DOS),
  q("H8", "antigas", "longo", "Por que a solução funciona?", DOS),
  q("I2", "antigas", "escolha", "É mais homem, mulher ou equilibrado?", DOS, {
    opcoes: op(["homem", "Homem"], ["mulher", "Mulher"], ["equilibrado", "Equilibrado"]),
  }),
  q("I3", "antigas", "texto", "Região ou cidade que mais concentra clientes", DOS),
  q("I4", "antigas", "texto", "Faixa de renda e escolaridade", DOS),
  q("I5", "antigas", "longo", "Quais medos o cliente sente em relação ao problema?", DOS),
  q("I7", "antigas", "longo", "Que objetivos de vida ele liga à solução?", DOS),
  q(
    "I8",
    "antigas",
    "longo",
    "O que ele ganha, em status, transformação ou alívio, ao comprar? (o ganho oculto)",
    DOS,
  ),
  q("I9", "antigas", "longo", "Onde busca informação antes de comprar?", DOS),
  q("I11", "antigas", "longo", "O que já experimentou de soluções concorrentes?", DOS),
  q("I12", "antigas", "longo", "O que faz o cliente perceber que tem o problema (gatilho)?", DOS),
  q("I13", "antigas", "multipla", "O que mais pesa na decisão?", DOS, {
    opcoes: op(
      ["preco", "Preço"],
      ["autoridade", "Autoridade"],
      ["velocidade", "Velocidade"],
      ["garantia", "Garantia"],
      ["status", "Status"],
    ),
  }),
  q("I14", "antigas", "longo", "O que gera confiança nele?", DOS),
  q("I16", "antigas", "dinheiro", "BANT: orçamento mínimo que o cliente precisa ter", MOLDA),
  q("I17", "antigas", "texto", "BANT: quem precisa estar na reunião para fechar?", MOLDA),
  q("I18", "antigas", "longo", "BANT: o que indica a necessidade real?", MOLDA),
  q("I19", "antigas", "longo", "BANT: o que indica o prazo (timing) de compra?", MOLDA),
  q("J1", "antigas", "longo", "Que problema o cliente tem que ainda não estão resolvendo?", DOS),
  q("J2", "antigas", "longo", "Como medem os resultados? Quais métricas usam?", DOS),
  q("J3", "antigas", "sim_nao", "Fazem pesquisa com os clientes?", TAREFA),
  q("K1", "antigas", "numero", "Vendas nos últimos 12 meses", DOS),
  q("K3", "antigas", "percentual", "Margem de contribuição (lucro por venda)", DOS),
  q("K4", "antigas", "dinheiro", "Faturamento do melhor mês", DOS),
  // A meta virou "por mês" (K11). A de 90 dias, dividida por 3, vale até alguém responder a nova.
  q("K5", "antigas", "dinheiro", "Meta de faturamento para os próximos 90 dias", MOLDA),
  q("X8", "antigas", "dinheiro", "Meta de faturamento por mês suposta", MOLDA),
  q("K8", "antigas", "dinheiro", "Quanto investe por mês em marketing hoje", DOS),
  q("L3", "antigas", "escolha", "Existe órgão regulador que limita a comunicação?", MOLDA, {
    opcoes: op(
      ["nao", "Não"],
      ["saude", "Saúde"],
      ["juridico", "Jurídico"],
      ["financeiro", "Financeiro"],
      ["outro", "Outro"],
    ),
  }),
  q("M6", "antigas", "sim_nao", "Identidade visual enviada (logo, imagens, vídeos)", TAREFA),
  q("M7", "antigas", "sim_nao", "Materiais de referência enviados", TAREFA),
];

/**
 * As HIPÓTESES do Caminho (`caminho.ts`): os números que o app usa quando a empresa não mede. Não se
 * perguntam ao cliente; a agência ajusta na aba Caminho. Sem ajuste, vale o padrão de lá.
 */
export const HIPOTESES: readonly PerguntaDaFase0[] = [
  q("X1", "caminho", "dinheiro", "Verba mínima por mês para ligar anúncio", MOLDA),
  q("X2", "caminho", "percentual", "De 100 MQL, quantos fecham num bom atendimento (%)", MOLDA),
  q("X3", "caminho", "percentual", "De 100 MQL, quantos fecham, até a empresa medir (%)", MOLDA),
  q("X4", "caminho", "dinheiro", "Custo por contato suposto quando a empresa não mede", MOLDA),
  q("X5", "caminho", "percentual", "De 100 conhecidos chamados, quantos viram contato (%)", MOLDA),
  q("X6", "caminho", "percentual", "De 100 abordagens frias, quantas viram contato (%)", MOLDA),
  q("X9", "caminho", "percentual", "De 100 contatos, quantos são MQL, até medir (%)", MOLDA),
  q("X7", "caminho", "dinheiro", "Ticket médio suposto, até a empresa informar", MOLDA),
  q(
    "X10",
    "caminho",
    "percentual",
    "De 100 parados que nunca compraram, quantos compram (%)",
    MOLDA,
  ),
  q("X11", "caminho", "percentual", "De 100 clientes parados chamados, quantos voltam (%)", MOLDA),
];

/**
 * O que se define na CONTA DA META (aba Caminho) e não se pergunta ao cliente: de onde saem os números de
 * hoje, as taxas que a meta oficial combinou, quantos contatos cada fonte deve trazer,
 * quantos deles são bons, quanto ela custa e os custos do lucro.
 */
export const DA_CONTA: readonly PerguntaDaFase0[] = [
  q("K17", "caminho", "escolha", "De onde saem os números de hoje", MOLDA, {
    opcoes: op(["crm", "Do CRM"], ["manual", "Preenchidos à mão"]),
  }),
  q("K18", "caminho", "dinheiro", "Ticket médio na meta", MOLDA),
  q("K19", "caminho", "percentual", "De 100 contatos, quantos são MQL na meta (%)", MOLDA),
  q("K20", "caminho", "percentual", "De 100 MQL, quantos fecham na meta (%)", MOLDA),
  q("K21", "caminho", "dinheiro", "Custo por contato de anúncio na meta", MOLDA),
  q("K22", "caminho", "numero", "Contatos por mês de indicação e conhecidos", MOLDA),
  q("K23", "caminho", "numero", "Contatos por mês de conteúdo", MOLDA),
  q("K24", "caminho", "numero", "Contatos por mês de prospecção ativa", MOLDA),
  q("K25", "caminho", "percentual", "Margem média (quanto sobra de cada venda, em %)", MOLDA),
  q("K26", "caminho", "dinheiro", "Custo comercial por mês, além do anúncio", MOLDA),
  q("K27", "caminho", "dinheiro", "Taxa de entrada que cada cliente novo paga", MOLDA),
  q("K28", "caminho", "numero", "Dias do primeiro contato até fechar", MOLDA),
  q("K29", "caminho", "numero", "Meses sem comprar para contar como cliente parado", MOLDA),
  q("K30", "caminho", "texto", "O foco da semana escolhido à mão", MOLDA),
  q("K31", "caminho", "percentual", "De 100 contatos de anúncio, quantos são MQL (%)", MOLDA),
  q("K32", "caminho", "percentual", "De 100 contatos de indicação, quantos são MQL (%)", MOLDA),
  q("K33", "caminho", "percentual", "De 100 contatos de conteúdo, quantos são MQL (%)", MOLDA),
  q("K34", "caminho", "percentual", "De 100 contatos de prospecção, quantos são MQL (%)", MOLDA),
  q("K35", "caminho", "dinheiro", "Custo por mês de indicação e conhecidos", MOLDA),
  q("K36", "caminho", "dinheiro", "Custo por mês de conteúdo", MOLDA),
  q("K37", "caminho", "dinheiro", "Custo por mês de prospecção ativa", MOLDA),
  q("K38", "caminho", "plano", "O plano editado à mão (foco, etapas e tarefas)", MOLDA),
  q("K39", "caminho", "validacao", "As conversas de validação da oferta", MOLDA),
];

/** Tudo o que o banco pode guardar. */
export const PERGUNTAS: readonly PerguntaDaFase0[] = [
  ...ATIVAS,
  ...ANTIGAS,
  ...HIPOTESES,
  ...DA_CONTA,
];
/** O que se conta e se mostra como UMA pergunta. */
export const PRINCIPAIS: readonly PerguntaDaFase0[] = ATIVAS.filter((p) => !p.parteDe);

const POR_ID = new Map(PERGUNTAS.map((p) => [p.id, p]));
export const perguntaPorId = (id: string): PerguntaDaFase0 | undefined => POR_ID.get(id);
export const perguntasDoBloco = (bloco: BlocoDaFase0): PerguntaDaFase0[] =>
  PRINCIPAIS.filter((p) => p.bloco === bloco);
/** Os outros campos da pergunta, na ordem em que aparecem. */
export const partesDe = (id: string): PerguntaDaFase0[] => ATIVAS.filter((p) => p.parteDe === id);
export const OBRIGATORIAS: readonly PerguntaDaFase0[] = PERGUNTAS.filter((p) => p.obrigatoria);

// ─── validação ────────────────────────────────────────────────────────────────────────────────

const ehTexto = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const ehInteiro = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

function ehProduto(v: unknown): v is ProdutoDaFase0 {
  if (!v || typeof v !== "object") return false;
  const x = v as Record<string, unknown>;
  return (
    ehTexto(x.nome, 200) &&
    (COBRANCAS as readonly unknown[]).includes(x.cobranca) &&
    (x.precoCents === null || ehInteiro(x.precoCents, 100_000_000_000)) &&
    (x.margem === null || (typeof x.margem === "number" && x.margem >= 0 && x.margem <= 100)) &&
    (x.vendasMes === null || ehInteiro(x.vendasMes, 100_000_000)) &&
    typeof x.chefe === "boolean"
  );
}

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
    case "produtos":
      return (
        Array.isArray(v) &&
        v.length > 0 &&
        v.length <= MAXIMO_DE_PRODUTOS &&
        v.every(ehProduto) &&
        v.filter((x) => x.chefe).length <= 1
      );
    case "plano":
      return limparPlano(v) !== null;
    case "validacao":
      return limparValidacao(v) !== null;
  }
}

/**
 * Uma resposta que chegou de fora → a resposta limpa, ou `null` se não vale. "Não sei" não vale
 * nas obrigatórias (elas liberam o app) e descarta qualquer valor.
 */
export function limparResposta(
  p: PerguntaDaFase0,
  entrada: { valor?: unknown; naoSei?: boolean; naoTem?: string; por?: string },
): RespostaDaFase0 | null {
  const por = entrada.por === "cliente" || entrada.por === "agencia" ? entrada.por : undefined;
  if (entrada.naoSei === true) {
    if (p.obrigatoria) return null;
    return { naoSei: true, ...(por ? { por } : {}) };
  }
  if (entrada.naoTem !== undefined) {
    const naoTem = NAO_TEM.find((x) => x === entrada.naoTem);
    return p.aceitaNaoTem && naoTem ? { naoTem, ...(por ? { por } : {}) } : null;
  }
  if (!valorValido(p, entrada.valor)) return null;
  // Produtos: só os campos conhecidos entram no banco.
  const valor =
    p.tipo === "plano"
      ? limparPlano(entrada.valor)
      : p.tipo === "validacao"
        ? limparValidacao(entrada.valor)
        : p.tipo === "produtos"
          ? (entrada.valor as ProdutoDaFase0[]).map((x) => ({
              nome: x.nome.trim(),
              cobranca: x.cobranca,
              precoCents: x.precoCents,
              margem: x.margem,
              vendasMes: x.vendasMes,
              chefe: x.chefe,
            }))
          : typeof entrada.valor === "string"
            ? entrada.valor.trim()
            : entrada.valor;
  return { valor, ...(por ? { por } : {}) };
}

const PERFIL_POR_ARROBA: Record<string, string> = {
  A4a: "https://www.instagram.com/",
  A4b: "https://www.youtube.com/@",
  A4d: "https://www.tiktok.com/@",
};

/** O que a pessoa digita na pressa ("aurora.com.br", "@aurora") → um endereço que vale. */
export function arrumarLink(id: string, texto: string): string {
  const t = texto.trim();
  if (/^https?:\/\//i.test(t)) return t;
  const base = PERFIL_POR_ARROBA[id];
  if (base && /^@[\w.-]+$/.test(t)) return base + t.slice(1);
  return /^[^\s@]+\.[^\s@]{2,}$/.test(t) ? `https://${t}` : t;
}

// ─── o que as respostas dizem ─────────────────────────────────────────────────────────────────

/** Tem resposta de verdade (valor preenchido, não "Não sei")? */
export const respondida = (r: RespostaDaFase0 | undefined): boolean =>
  !!r && r.naoSei !== true && r.valor !== undefined && r.valor !== null;

/** Já foi tratada: tem valor, "Não sei" ou "Não temos". É o que o modo guia pula. */
export const tratada = (r: RespostaDaFase0 | undefined): boolean =>
  respondida(r) || r?.naoSei === true || r?.naoTem !== undefined;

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
      respondidas: lista.filter((p) => tratada(respostas[p.id]) && !respostas[p.id]?.naoSei).length,
      naoSei: lista.filter((p) => respostas[p.id]?.naoSei === true).length,
    };
  });
}

function lista(r: RespostaDaFase0 | undefined): string[] {
  return respondida(r) && Array.isArray(r?.valor) ? (r.valor as string[]) : [];
}
const numero = (r: RespostaDaFase0 | undefined): number | null =>
  respondida(r) && typeof r?.valor === "number" ? r.valor : null;

export function produtosDasRespostas(respostas: RespostasDaFase0): ProdutoDaFase0[] {
  const r = respostas.P1;
  return respondida(r) && Array.isArray(r?.valor) ? (r.valor as ProdutoDaFase0[]) : [];
}

/** O produto marcado como carro-chefe; com um produto só, é ele. */
export function carroChefe(respostas: RespostasDaFase0): ProdutoDaFase0 | null {
  const produtos = produtosDasRespostas(respostas);
  return produtos.find((p) => p.chefe) ?? (produtos.length === 1 ? produtos[0]! : null);
}

/**
 * O cliente paga todo mês? Vale a resposta (K13); sem ela, a cobrança do carro-chefe; sem ele, a da maioria
 * dos produtos; sem produto, a D7.
 */
export function pagaTodoMes(r: RespostasDaFase0): boolean {
  if (respondida(r.K13)) return r.K13?.valor === "mensal";
  const chefe = carroChefe(r);
  if (chefe && chefe.cobranca !== "sob-consulta") return chefe.cobranca === "mensal";
  const [mensais, unicos] = (["mensal", "unico"] as const).map(
    (c) => produtosDasRespostas(r).filter((p) => p.cobranca === c).length,
  ) as [number, number];
  if (mensais !== unicos) return mensais > unicos;
  return lista(r.D7).includes("recorrencia");
}

export interface MediaDosProdutos {
  /** Centavos. */
  ticketCents: number | null;
  /** Quanto sobra de cada venda, em %. */
  margem: number | null;
  /** Quantos produtos entraram no ticket, e quantos na margem. */
  produtos: number;
  comMargem: number;
  /** Pesou quanto cada um vende (senão, todos valem igual). */
  pelasVendas: boolean;
  /** Produtos com preço que ficaram fora por cobrarem de outro jeito (uma vez × todo mês). */
  deFora: number;
}

/**
 * O TICKET E A MARGEM MÉDIOS de TODOS os produtos cadastrados, e não só do carro-chefe. Se todos dizem
 * quanto vendem, o que vende mais pesa mais. A margem pesa pelo dinheiro de cada um: assim ticket × margem dá
 * o lucro médio de verdade. Quem paga todo mês não se soma com quem paga uma vez: conta o jeito principal.
 */
export function mediaDosProdutos(respostas: RespostasDaFase0): MediaDosProdutos {
  const comPreco = produtosDasRespostas(respostas).filter((p) => (p.precoCents ?? 0) > 0);
  const pagam = pagaTodoMes(respostas) ? "mensal" : "unico";
  const iguais = comPreco.filter((p) => p.cobranca === pagam || p.cobranca === "sob-consulta");
  const usados = iguais.length > 0 ? iguais : comPreco;
  const pelasVendas = usados.length > 1 && usados.every((p) => (p.vendasMes ?? 0) > 0);
  const peso = (p: ProdutoDaFase0) => (pelasVendas ? p.vendasMes! : 1);
  const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  // Sem preço nenhum, a margem ainda vale: média simples.
  const comMargem = (usados.length > 0 ? usados : produtosDasRespostas(respostas)).filter(
    (p) => p.margem !== null,
  );
  const dinheiro = (p: ProdutoDaFase0) => (p.precoCents ? p.precoCents * peso(p) : 1);
  return {
    ticketCents:
      usados.length === 0
        ? null
        : Math.round(soma(usados.map((p) => p.precoCents! * peso(p))) / soma(usados.map(peso))),
    margem:
      comMargem.length === 0
        ? null
        : soma(comMargem.map((p) => p.margem! * dinheiro(p))) / soma(comMargem.map(dinheiro)),
    produtos: usados.length,
    comMargem: comMargem.length,
    pelasVendas,
    deFora: comPreco.length - usados.length,
  };
}

/** Ticket médio: o que a empresa informou (G6) ou a média dos produtos cadastrados. Centavos. */
export const ticketMedio = (respostas: RespostasDaFase0): number | null =>
  numero(respostas.G6) ?? mediaDosProdutos(respostas).ticketCents;

/** Margem média (%): a dos produtos ou, sem ela, a das perguntas antigas. `null` = ninguém informou. */
export const margemMedia = (respostas: RespostasDaFase0): number | null =>
  mediaDosProdutos(respostas).margem ?? numero(respostas.G8) ?? numero(respostas.K3);

/** Tem time comercial? A pergunta antiga (D4) vale se foi respondida; senão, quem atende (D3a). */
function temTimeComercial(respostas: RespostasDaFase0): boolean {
  if (respondida(respostas.D4)) return respostas.D4?.valor === true;
  return respondida(respostas.D3a) ? respostas.D3a?.valor === "time" : true;
}

/**
 * As configurações de "Confirmar acessos e materiais" (F1.ON.06) que as respostas já resolvem: quem
 * confirmou o acesso na reunião não marca de novo na trilha.
 */
export function marcasDosAcessos(respostas: RespostasDaFase0): Record<string, boolean> {
  const sim = (id: string) => respostas[id]?.valor === true;
  return {
    "F1.ON.06.c1": respostas.M1?.valor === "concedido",
    "F1.ON.06.c2": sim("M2") && sim("M3"),
    "F1.ON.06.c3": sim("M4"),
    "F1.ON.06.c4": sim("M5"),
    "F1.ON.06.c5": respondida(respostas.A6),
  };
}

/** As linhas para cadastrar os produtos em Produtos e Ofertas (o formato da importação do app). */
export function produtosParaCadastro(respostas: RespostasDaFase0): Array<Record<string, string>> {
  const chefe = carroChefe(respostas);
  const inclui = respondida(respostas.G5) ? String(respostas.G5?.valor).slice(0, 2000) : "";
  return produtosDasRespostas(respostas).map((p) => ({
    nome: p.nome,
    preco: p.precoCents === null ? "" : (p.precoCents / 100).toFixed(2).replace(".", ","),
    tipo_de_preco: p.precoCents === null ? "sob consulta" : p.cobranca.replace("-", " "),
    carro_chefe: p === chefe ? "sim" : "não",
    inclui: p === chefe ? inclui : "",
  }));
}

/**
 * O contexto da trilha, vindo das respostas: modelo de fechamento (D1), motores (D9), time (D3a) e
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
  return {
    // Negócio que ainda é uma ideia (C6) faz a trilha inteira, com ou sem número digitado.
    tipo:
      respostas.C6?.valor === "ideia"
        ? "completa"
        : trilhaDaRegularidade(ticketMedio(respostas), historico),
    motores: motores.length > 0 ? motores : ["pago"],
    fechamento,
    temTime: temTimeComercial(respostas),
  };
}
