/**
 * O CAMINHO DA EMPRESA — do estado atual ao desejado, em contas. Funções PURAS (sem banco, sem rede):
 * a mesma conta desenha a tela e decide, no servidor, quais tarefas podem ser criadas.
 *
 * Como decide (aprovado pelo Arthur em 22/12/2026):
 *  1. a meta por mês vira clientes novos por mês, dentro do que a empresa consegue receber (`meta.ts`),
 *     e eles viram contatos, passando pelos bons (MQL);
 *  2. a diferença entre hoje e a meta aponta UM foco: validar, atendimento, vendas, leads, recompra
 *     ou escala;
 *  3. o foco liga as fontes de contato (anúncios, conhecidos, conteúdo, prospecção fria), com
 *     quantidade;
 *  4. cada fonte e cada lacuna das respostas ("não tem site, mas quer") vira tarefa, com o porquê.
 *
 * Número que a empresa não tem NUNCA é inventado em silêncio: entra a hipótese (`HIPOTESES`), com a
 * origem marcada, e "começar a medir" vira tarefa.
 */
import {
  dinheiroParado,
  meioDoFunil,
  type DinheiroParado,
  type FunilDoCrm,
  type MeioDoFunil,
  type ParadosDoCrm,
} from "./funil-e-parados";
import { alavancas, lucroPorCliente, type Alavanca, type LucroPorCliente } from "./lucro";
import {
  carroChefe,
  margemMedia,
  respondida,
  ticketMedio,
  type RespostaDaFase0,
  type RespostasDaFase0,
} from "./onboarding";
import { planoDasRespostas, type Foco } from "./plano-editado";
import {
  alvosCombinados,
  atrasoEmMeses,
  capacidadePorMes,
  diasAteFechar,
  faturamentoInformado,
  mesesEmTexto,
  mesesQueFica,
  metaDoMes,
  pagaTodoMes,
  PERGUNTA_DO_CUSTO,
  planoDaMeta,
  qualidadeDaFonte,
  type EntradaDaMeta,
  type IdDaFonte,
  type PlanoDaMeta,
} from "./meta";
import { paraLevantar } from "./respostas-em-texto";
import { somarDias } from "./trilha-calculos";
import type { TarefaParaCriar } from "./trilha-tarefas";

// ─── os números ───────────────────────────────────────────────────────────────────────────────

/** O que o CRM contou nos últimos 30 dias; `null` = não deu para ler. */
export interface MedidoNoCrm {
  contatos: number | null;
  vendas: number | null;
  /** Anúncios: contatos e gasto (centavos) lançados nas campanhas. */
  contatosDeAnuncio: number | null;
  gastoCents: number | null;
  /** Nos últimos 90 dias: contatos já classificados (bom, comprou, perdido ou desqualificado)… */
  avaliados?: number | null;
  /** …e quantos deles são MQL. */
  mqls?: number | null;
  /** Média das vendas dos últimos 90 dias (na recorrente, a mensalidade). Centavos. */
  ticketCents?: number | null;
  /** O que entrou em 30 dias, e a soma das mensalidades de quem está ativo. Centavos. */
  recebidoCents?: number | null;
  mensalidadesCents?: number | null;
  /** Quantos meses o cliente que paga todo mês fica, em média. */
  ficaMeses?: number | null;
  /** Dias entre o contato entrar e a venda fechar (o caso do meio, em 180 dias). */
  diasAteFechar?: number | null;
  funil?: FunilDoCrm | null;
  parados?: ParadosDoCrm | null;
}
/** Com menos contatos classificados do que isto, a porcentagem de MQL ainda é sorte. */
export const MINIMO_DE_AVALIADOS = 20;
export const NADA_MEDIDO: MedidoNoCrm = {
  contatos: null,
  vendas: null,
  contatosDeAnuncio: null,
  gastoCents: null,
};

/** De onde veio o número: a pessoa respondeu, saiu de outra conta, o CRM contou ou é hipótese. */
export type Origem = "respondido" | "calculado" | "crm" | "hipotese" | "falta";
export interface Medida {
  valor: number | null;
  origem: Origem;
}

/**
 * Os padrões das hipóteses. São pontos de partida da agência, não dados de mercado. O ticket (X7)
 * não tem padrão: só entra na conta quando a agência o supõe. X2 e X3 são sobre os MQL; sem a taxa de MQL
 * (X9), valem sobre todos os contatos.
 */
export const PADRAO_DAS_HIPOTESES: Readonly<Record<string, number>> = {
  X1: 60_000,
  X2: 20,
  X3: 10,
  X4: 2_500,
  X5: 10,
  X6: 3,
  X9: 100,
  X10: 2,
  X11: 5,
};
/** Sem a % de MQL de hoje, metade dos contatos que já chegam conta como boa. Marcada como hipótese. */
export const MQL_SUPOSTA = 50;
/** Sem a margem de nenhum produto, a conta do lucro começa daqui, marcada como hipótese. */
export const MARGEM_SUPOSTA = 50;

/** Abaixo deste ticket, abordar gente fria uma a uma custa mais tempo do que a venda paga. */
export const TICKET_PARA_FRIA_CENTS = 150_000;
/** Quantas mensagens por dia útil dá para sustentar sem virar spam nem parar a operação. */
export const TETO_POR_DIA = 30;
const DIAS_UTEIS = 20;

const numero = (r: RespostaDaFase0 | undefined): number | null =>
  respondida(r) && typeof r?.valor === "number" ? r.valor : null;
const opcao = (r: RespostaDaFase0 | undefined): string | null =>
  respondida(r) && typeof r?.valor === "string" ? r.valor : null;
const marcadas = (r: RespostaDaFase0 | undefined): string[] =>
  respondida(r) && Array.isArray(r?.valor) ? (r.valor as string[]) : [];
const simNao = (r: RespostaDaFase0 | undefined): boolean | null =>
  respondida(r) && typeof r?.valor === "boolean" ? r.valor : null;

const positivo = (n: number | null | undefined): number | null => (n && n > 0 ? n : null);

export const hipotese = (respostas: RespostasDaFase0, id: string): number =>
  // Hipótese zerada não é hipótese (dividir por ela quebra a conta); só a verba mínima pode ser zero.
  (id === "X1" ? numero(respostas[id]) : positivo(numero(respostas[id]))) ??
  PADRAO_DAS_HIPOTESES[id]!;

const medida = (valor: number | null, origem: Origem): Medida =>
  valor === null ? { valor: null, origem: "falta" } : { valor, origem };

export interface NumerosDaEmpresa {
  /** Vendas por mês (média dos meses respondidos). Zero é um número: não é "não sabe". */
  vendas: Medida;
  /** Contatos novos por mês. */
  contatos: Medida;
  /** % de TODOS os contatos que viram venda. */
  conversao: Medida;
  /** % dos contatos que são bons (MQL). Medida no CRM, vence a resposta: é a previsão virando fato. */
  mql: Medida;
  /** Faturamento por mês, hoje (centavos). */
  faturamento: Medida;
  /** Centavos. */
  ticket: Medida;
  custoPorContato: Medida;
  verba: Medida;
  /** Meta de faturamento POR MÊS (`metaDoMes`). */
  metaMes: Medida;
  /** Quantos meses o cliente que paga todo mês fica. */
  fica: Medida;
  /** Dias do primeiro contato até fechar. */
  tempo: Medida;
  /** Quanto sobra de cada venda, em %: escrita na conta, a média dos produtos ou a hipótese. */
  margem: Medida;
}

/** Os números de hoje saem do CRM (completados pelas respostas) ou das respostas (completadas pelo CRM)? */
export const doCrm = (r: RespostasDaFase0): boolean => opcao(r.K17) === "crm";

/** O que o CRM sabe de cada número de hoje; `null` = não tem o bastante para dizer. */
export function numerosDoCrm(r: RespostasDaFase0, crm: MedidoNoCrm) {
  const [contatos, vendas, gasto] = [crm.contatos, crm.vendas, crm.gastoCents].map(positivo);
  return {
    contatos: contatos ?? null,
    vendas: vendas ?? null,
    mql:
      (crm.avaliados ?? 0) >= MINIMO_DE_AVALIADOS && positivo(crm.mqls) !== null
        ? (100 * crm.mqls!) / crm.avaliados!
        : null,
    ticket: positivo(crm.ticketCents),
    faturamento: positivo(pagaTodoMes(r) ? crm.mensalidadesCents : crm.recebidoCents),
    custoPorContato:
      gasto && (crm.contatosDeAnuncio ?? 0) > 0 ? Math.round(gasto / crm.contatosDeAnuncio!) : null,
    fica: positivo(crm.ficaMeses),
    tempo: crm.diasAteFechar ?? null,
  };
}

/** O negócio ainda é uma ideia: não vender nem receber contato é o esperado, e não falta de medida. */
const soIdeia = (r: RespostasDaFase0) => opcao(r.C6) === "ideia";

function vendasPorMes(
  r: RespostasDaFase0,
  crm: MedidoNoCrm,
  ticketReal: number | null,
): NumerosDaEmpresa["vendas"] {
  const meses = [r.G0a, r.G0b, r.G0c].map(numero).filter((v): v is number => v !== null);
  if (meses.length > 0)
    return medida(meses.reduce((a, b) => a + b, 0) / meses.length, "respondido");
  const doProduto = carroChefe(r)?.vendasMes ?? null;
  if (doProduto !== null) return medida(doProduto, "respondido");
  if (positivo(crm.vendas) !== null) return medida(crm.vendas, "crm");
  // O faturamento do ano também diz quantas vendas houve; zerado, nem precisa do ticket.
  const ano = numero(r.K2);
  if (ano === 0 || soIdeia(r)) return medida(0, "respondido");
  // …mas só de quem vende uma vez: na mensalidade, o ano dividido pelo ticket conta a carteira, não as novas.
  if (ano === null || ticketReal === null || pagaTodoMes(r)) return medida(null, "falta");
  return medida(ano / 12 / ticketReal, "calculado");
}

function faturamentoHoje(r: RespostasDaFase0, vendas: Medida, ticket: Medida): Medida {
  const dito = medida(faturamentoInformado(r), numero(r.K15) === null ? "calculado" : "respondido");
  if (pagaTodoMes(r)) return dito.valor === null && soIdeia(r) ? medida(0, "respondido") : dito;
  // Zero venda é zero de faturamento, com ou sem ticket.
  if (vendas.valor !== null && (vendas.valor === 0 || ticket.valor))
    return medida(
      Math.round(vendas.valor * (ticket.valor ?? 0)),
      vendas.valor > 0 && !ehReal(ticket) ? "hipotese" : "calculado",
    );
  return dito;
}

export function numerosDaEmpresa(r: RespostasDaFase0, crm: MedidoNoCrm): NumerosDaEmpresa {
  const lido = numerosDoCrm(r, crm);
  const auto = doCrm(r);
  /** No automático vence o CRM; no manual, a resposta. Um completa o outro. */
  const juntar = (resposta: number | null, medido: number | null): Medida =>
    medido !== null && (auto || resposta === null)
      ? medida(medido, "crm")
      : medida(resposta, "respondido");
  const ticketDito = positivo(ticketMedio(r)) ?? positivo(carroChefe(r)?.precoCents);
  const ticketReal = juntar(ticketDito, lido.ticket);
  const vendas =
    auto && lido.vendas !== null
      ? medida(lido.vendas, "crm")
      : vendasPorMes(r, crm, ticketReal.valor);

  const contatosNoCrm = positivo(crm.contatos);
  const contatosDitos = auto && contatosNoCrm !== null ? null : numero(r.K10);
  // Zero por cento só é uma medida se houve contato para converter; com venda, foi engano de digitação.
  // No automático, contatos e vendas do CRM já dizem a conversão.
  const contaNoCrm = auto && lido.vendas !== null && contatosNoCrm !== null;
  const dita = contaNoCrm ? null : numero(r.K6);
  const convDita =
    dita === 0 && (vendas.valor || !(positivo(contatosDitos) ?? contatosNoCrm)) ? null : dita;
  const base = contatosDitos ?? (convDita === null || auto ? contatosNoCrm : null);

  const conversao =
    convDita !== null
      ? medida(convDita, "respondido")
      : // Mais vendas do que contatos: um dos dois está errado, e a conta não vira "100%".
        vendas.valor !== null && base !== null && base > 0 && vendas.valor <= base
        ? medida((100 * vendas.valor) / base, "calculado")
        : medida(null, "falta");
  const contatos =
    contatosDitos !== null
      ? medida(contatosDitos, "respondido")
      : auto && contatosNoCrm !== null
        ? medida(contatosNoCrm, "crm")
        : vendas.valor && convDita !== null && convDita > 0
          ? medida(Math.round((100 * vendas.valor) / convDita), "calculado")
          : contatosNoCrm !== null
            ? medida(contatosNoCrm, "crm")
            : soIdeia(r)
              ? medida(0, "respondido")
              : // Sem venda e com o CRM zerado, não chega ninguém: é zero, e não falta de medida.
                medida(vendas.valor === 0 && crm.contatos === 0 ? 0 : null, "crm");

  const meta = metaDoMes(r);
  const ticket =
    ticketReal.valor !== null ? ticketReal : medida(positivo(numero(r.X7)), "hipotese");
  const faturado = faturamentoHoje(r, vendas, ticket);
  return {
    vendas,
    contatos,
    conversao,
    mql: juntar(positivo(numero(r.K14)), lido.mql),
    faturamento:
      lido.faturamento !== null && (auto || faturado.valor === null)
        ? medida(lido.faturamento, "crm")
        : faturado,
    ticket,
    custoPorContato: juntar(positivo(numero(r.K7)), lido.custoPorContato),
    verba: medida(numero(r.K9), "respondido"),
    metaMes: medida(
      meta.valor,
      meta.de === "resposta" ? "respondido" : meta.de === "antiga" ? "calculado" : "hipotese",
    ),
    fica: !pagaTodoMes(r)
      ? medida(null, "falta")
      : mesesQueFica(r) !== null
        ? medida(mesesQueFica(r), "respondido")
        : medida(lido.fica, "crm"),
    tempo:
      // O número escrito vence; "Semanas" é vago, e o que o CRM mediu vale mais do que ele.
      numero(r.K28) === null && lido.tempo !== null
        ? medida(lido.tempo, "crm")
        : medida(diasAteFechar(r), numero(r.K28) === null ? "calculado" : "respondido"),
    margem:
      numero(r.K25) !== null
        ? medida(numero(r.K25), "respondido")
        : margemMedia(r) !== null
          ? medida(margemMedia(r), "calculado")
          : medida(MARGEM_SUPOSTA, "hipotese"),
  };
}

/** O número é da empresa (respondido, calculado ou lido do CRM), e não falta nem é suposição. */
export const ehReal = (m: Medida): boolean => m.origem !== "falta" && m.origem !== "hipotese";

// ─── o foco ───────────────────────────────────────────────────────────────────────────────────

export type { Foco };

export const TITULO_DO_FOCO: Record<Foco, string> = {
  validar: "Criar a oferta e provar que ela vende",
  atendimento: "Atender rápido e acompanhar cada contato",
  vendas: "Vender melhor para quem já chega",
  leads: "Gerar mais contatos",
  retencao: "Fazer o cliente voltar e indicar",
  escala: "Escalar o que já funciona",
};

/** O que o cliente reclama (E5) quando o foco é cada um: serve para confrontar os números com o relato. */
const QUEIXAS_DO_FOCO: Partial<Record<Foco, readonly string[]>> = {
  leads: ["leads"],
  vendas: ["conversao", "qualificacao", "resposta", "noshow"],
  atendimento: ["resposta", "noshow", "conversao", "qualificacao"],
  retencao: ["retencao"],
};

/** A fase da trilha em que o foco mora. */
export const FASE_DO_FOCO: Record<Foco, 1 | 2 | 3> = {
  validar: 1,
  atendimento: 2,
  vendas: 2,
  leads: 2,
  retencao: 3,
  escala: 3,
};

export type SituacaoDaFonte = "ligar" | "manter" | "espera";
export interface Fonte {
  id: "anuncios" | "conhecidos" | "conteudo" | "fria";
  nome: string;
  situacao: SituacaoDaFonte;
  /** O número grande do cartão ("R$ 33 por dia"). */
  dose: string;
  porque: string;
  /** Contatos por mês que a conta espera desta fonte; `null` = não entra na conta. */
  contatos: number | null;
}

/** Uma fonte no plano de contatos: quanto ela deve trazer, e quem decidiu (o app sugere, a pessoa muda). */
export interface OrigemDosContatos {
  id: "anuncios" | "conhecidos" | "conteudo" | "fria";
  nome: string;
  contatos: number;
  /** O que o app sugere, para cobrir o que falta. */
  sugestao: number;
  /** A pessoa escreveu o número (senão, vale a sugestão). */
  definida: boolean;
  /** Mensagens ou abordagens por dia útil que isso pede. */
  porDia: number | null;
  /** De 100 pessoas chamadas, quantas viram contato (%). */
  taxa: number | null;
  /** De 100 contatos desta fonte, quantos são MQL (%), e quantos MQL por mês isso dá. */
  qualidade: number;
  mqls: number;
  /** Centavos por mês: no anúncio, a verba que ainda não roda; nas outras, o que a pessoa escreveu. */
  custoCents: number;
}

export interface DegrauDaPonte {
  id: string;
  nome: string;
  /** Vendas por mês que este degrau soma. */
  vendas: number;
  tipo: "hoje" | "ganho" | "falta";
}

export interface NumeroQueFalta {
  /** A pergunta que resolve (id da Fase 0). */
  pergunta: string;
  nome: string;
  porque: string;
  /** Como começar a medir (vai para a tarefa). */
  como: string;
}

export interface Caminho {
  numeros: NumerosDaEmpresa;
  foco: Foco;
  /** O foco que os números pedem; difere de `foco` quando a pessoa escolheu outro. */
  focoSugerido: Foco;
  titulo: string;
  motivo: string;
  /** A meta, o prazo e o que a empresa consegue receber; `null` sem meta ou sem ticket. */
  plano: PlanoDaMeta | null;
  /** Clientes novos por mês que o plano pede (dentro da capacidade); `null` sem meta ou sem ticket. */
  alvo: number | null;
  /** O que entrou na conta da meta, para refazê-la com outro ritmo. */
  entrada: EntradaDaMeta;
  /** O ticket da meta: o combinado (K18) ou o de hoje. */
  ticketUsado: number | null;
  /** De onde vêm os contatos novos, com número. */
  origens: OrigemDosContatos[];
  /** O cliente paga todo mês (soma) ou uma vez. */
  mensal: boolean;
  /** Clientes novos que a empresa consegue receber por mês; `null` = sem limite. */
  capacidade: number | null;
  /** Contatos por mês que chegam hoje; `null` = ninguém sabe. */
  contatosHoje: number | null;
  /** MQL por mês que a meta pede. É a medida da meta: um contato vale diferente em cada fonte. */
  mqlsNecessarios: number | null;
  /** Contatos por mês que dão esses MQL, com a mistura de fontes do plano, e quantos % deles são MQL. */
  contatosNecessarios: number | null;
  mqlDaMeta: number;
  /** A conversão usada para os contatos que já chegam (%): a da empresa, ou a hipótese. */
  conversaoUsada: number;
  /** A mesma conversão, em duas partes: % dos que já chegam que são MQL e % dos MQL que fecham. */
  mqlUsada: number;
  fechamentoUsado: number;
  custoUsadoCents: number;
  ponte: DegrauDaPonte[];
  fontes: Fonte[];
  /** O dono e os números apontam para lugares diferentes. */
  divergencia: string | null;
  /** Com a oferta provada, o que a meta vai pedir por mês. Só no foco "validar". */
  depois: { vendas: number; contatos: number; verbaCents: number } | null;
  /** A parte da verba que ainda não está rodando, e a que o CRM já vê rodando. */
  verbaNovaCents: number;
  gastoAtualCents: number;
  /** Quando nem com tudo ligado a meta fecha: as saídas, com número. */
  naoFecha: { faltam: number; verbaCents: number; fechamento: number | null } | null;
  /** Cada cliente custa isto (centavos), e a margem não paga. */
  prejuizo: { custoCents: number; sobraCents: number } | null;
  /** O lucro de cada cliente e o que cada melhoria renderia, da maior para a menor. */
  lucro: LucroPorCliente | null;
  alavancas: Alavanca[];
  /** O custo comercial por mês e a taxa de entrada que entraram no lucro. */
  comercialCents: number;
  entradaCents: number;
  /** Até onde os contatos foram e quem está parado no CRM; `null` = o CRM não tem o que mostrar. */
  funil: MeioDoFunil | null;
  parado: DinheiroParado | null;
  /** Os trabalhos de uma semana, na ordem em que se fazem: o primeiro em aberto é o foco da semana. */
  projetos: ProjetoDoCaminho[];
  faltaMedir: NumeroQueFalta[];
  /** Alguma conta usou hipótese no lugar do número da empresa. */
  usaHipotese: boolean;
  tarefas: TarefaDoCaminho[];
}

const inteiroBR = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const reaisBR = (cents: number) => `R$ ${inteiroBR(cents / 100)}`;
const umaCasa = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const plural = (n: number, um: string, varios: string) =>
  `${inteiroBR(n)} ${Math.round(n) === 1 ? um : varios}`;

function numerosQueFaltam(r: RespostasDaFase0, n: NumerosDaEmpresa, foco: Foco): NumeroQueFalta[] {
  const falta: NumeroQueFalta[] = [];
  const por = (sem: boolean, x: NumeroQueFalta) => sem && falta.push(x);
  por(!ehReal(n.metaMes), {
    pergunta: "K11",
    nome: "Meta de faturamento por mês",
    porque: "Sem destino, não dá para dizer quantas vendas e contatos faltam.",
    como: "Combine com o cliente quanto quer faturar por mês e quantos clientes novos consegue receber.",
  });
  por(!ehReal(n.ticket), {
    pergunta: "G6",
    nome: "Ticket médio",
    porque: "É ele que transforma a meta em número de vendas.",
    como: "Divida o faturamento do último mês pelo número de vendas.",
  });
  por(pagaTodoMes(r) && n.fica.valor === null, {
    pergunta: "K16",
    nome: "Quantos meses o cliente fica",
    porque: "Cliente que sai precisa ser reposto. Sem isso, a conta supõe que ninguém sai.",
    como: "Use o prazo do contrato, ou a média de meses pagos por quem já saiu.",
  });
  // Quem ainda não vende não tem o que medir: cobrar conversão e custo por contato só atrapalha.
  if (foco === "validar") return falta;
  por(n.faturamento.valor === null && pagaTodoMes(r), {
    pergunta: "K15",
    nome: "Faturamento de hoje",
    porque: "O cliente paga todo mês: o que já entra encurta o prazo da meta.",
    como: "Some as mensalidades dos clientes ativos.",
  });
  por(n.vendas.valor === null, {
    pergunta: "G0c",
    nome: "Vendas no último mês",
    porque: "É o ponto de partida: sem ele não se prova que o trabalho deu resultado.",
    como: "Registre cada venda em CRM › Vendas no dia em que ela acontece.",
  });
  por(n.contatos.valor === null, {
    pergunta: "K10",
    nome: "Contatos novos por mês",
    porque: "Mostra se o problema é pouca procura ou venda perdida.",
    como: "Deixe todo contato novo entrar no CRM (WhatsApp, formulário e indicação).",
  });
  por(n.conversao.valor === null && n.contatos.valor !== 0, {
    pergunta: "K6",
    nome: "Contatos que viram venda",
    porque: "É o número que mais muda o resultado sem gastar nada a mais.",
    como: "Mova cada contato até Ganho ou Perdido no funil e anote o motivo da perda.",
  });
  por(n.mql.valor === null && n.contatos.valor !== 0, {
    pergunta: "K14",
    nome: "Contatos bons (MQL)",
    porque: "Separa lista cheia de gente boa: 1.000 contatos podem ter só 100 que servem.",
    como: "Na ficha de cada contato, marque se é MQL, ou mova para Desqualificado. O Guia calcula a porcentagem sozinho.",
  });
  por(n.custoPorContato.valor === null, {
    pergunta: "K7",
    nome: "Custo por contato",
    porque: "Diz quantos contatos a verba de anúncio compra.",
    como: "Conecte o Meta Ads em Campanhas: gasto dividido por contatos.",
  });
  por(opcao(r.D3b) === null, {
    pergunta: "D3b",
    nome: "Tempo de resposta",
    porque: "Contato que espera esfria, e isso parece falta de procura.",
    como: "Anote por uma semana a hora em que o contato chegou e a da primeira resposta.",
  });
  return falta;
}

/** O plano pede tudo o que a empresa consegue receber, e ainda não chegou na meta? */
const noLimite = (p: PlanoDaMeta | null): boolean =>
  p !== null &&
  p.capacidade !== null &&
  p.porMes >= p.capacidade &&
  (p.mensal ? p.meses !== 0 : p.meses === null);

/** O atendimento, e não a conversa de venda, é onde os contatos se perdem? */
function atendimentoRuim(r: RespostasDaFase0): boolean {
  const demora = opcao(r.D3b);
  return demora === "dia" || demora === "mais" || opcao(r.D3a) === "ninguem";
}

function decidirFoco(
  r: RespostasDaFase0,
  n: NumerosDaEmpresa,
  alvo: number | null,
  boa: number,
  plano: PlanoDaMeta | null,
): Foco {
  const momento = opcao(r.C6);
  if (momento === "ideia" || (n.vendas.valor === 0 && momento !== "vende")) return "validar";

  const vendas = n.vendas.valor;
  const voltam = marcadas(r.D7);
  if (plano?.meses === 0) return voltam.includes("nenhum") ? "retencao" : "escala";
  if (alvo !== null && vendas !== null && vendas >= alvo) {
    // Já entra tudo o que a empresa consegue receber: mais contato não adianta; segurar o cliente, sim.
    if (noLimite(plano)) return "retencao";
    return voltam.includes("nenhum") ? "retencao" : "escala";
  }

  const queixas = marcadas(r.E5);
  const reclamaDaVenda = ["conversao", "qualificacao", "resposta", "noshow"].some((x) =>
    queixas.includes(x),
  );
  const conv = n.conversao.valor;
  let perdeNaVenda: boolean;
  if (conv === null) {
    // Sem o número, vale o relato; mas quem também reclama de poucos contatos começa por eles.
    perdeNaVenda = reclamaDaVenda && !queixas.includes("leads");
  } else if (alvo !== null && vendas !== null && n.contatos.valor !== null) {
    // Só a conversão boa, com os contatos de hoje, cobre pelo menos metade do que falta?
    perdeNaVenda =
      conv < boa && (n.contatos.valor * (boa - conv)) / 100 >= (alvo - vendas) / 2 && vendas < alvo;
  } else {
    perdeNaVenda = conv < boa / 2;
  }
  if (perdeNaVenda) return atendimentoRuim(r) ? "atendimento" : "vendas";
  if (alvo === null && queixas.length === 1 && queixas[0] === "retencao") return "retencao";
  return "leads";
}

// ─── a conta inteira ──────────────────────────────────────────────────────────────────────────

export function calcularCaminho(
  respostas: RespostasDaFase0,
  crm: MedidoNoCrm = NADA_MEDIDO,
): Caminho {
  const r = respostas;
  const n = numerosDaEmpresa(r, crm);
  // Das hipóteses, as conversões são sobre os MQL; na conta, valem sobre todos os contatos. A taxa de MQL
  // nunca é menor do que a de venda: quem comprou era um contato bom.
  const pelosDeHoje = (taxa: number) => Math.min(100, Math.max(0.1, n.conversao.valor ?? 0, taxa));
  const mqlDita = n.mql.valor ?? positivo(numero(r.X9));
  const mql = pelosDeHoje(mqlDita ?? MQL_SUPOSTA);
  const dosMql = (id: "X2" | "X3") =>
    (Math.min(100, Math.max(1, hipotese(r, id))) * pelosDeHoje(mqlDita ?? hipotese(r, "X9"))) / 100;
  const boa = dosMql("X2");
  const combinado = alvosCombinados(r);
  const ticket = combinado.ticket ?? n.ticket.valor;
  const mensal = pagaTodoMes(r);
  const entrada: EntradaDaMeta = {
    meta: n.metaMes.valor,
    ticket,
    hoje: mensal ? (n.faturamento.valor ?? 0) : 0,
    capacidade: capacidadePorMes(r),
    mensal,
    fica: n.fica.valor,
    atraso: atrasoEmMeses(n.tempo.valor),
    jaEntram: n.vendas.valor ?? 0,
  };
  const plano = planoDaMeta(entrada);
  const alvo = plano === null ? null : Math.max(1, plano.porMes);
  const editado = planoDasRespostas(r);
  const focoSugerido = decidirFoco(r, n, alvo, boa, plano);
  const foco = editado.foco?.id ?? focoSugerido;
  const vendas = n.vendas.valor;

  const convHoje =
    n.conversao.valor !== null && n.conversao.valor > 0 ? n.conversao.valor : dosMql("X3");
  const consertaVenda = foco === "vendas" || foco === "atendimento";
  // A taxa combinada na meta vence a sugerida. Combinar menos do que já acontece não conserta venda nenhuma.
  const sugerida = consertaVenda ? Math.max(convHoje, boa) : convHoje;
  const mqlUsada = Math.min(100, combinado.mql ?? mql);
  const alvoDeConversao =
    (mqlUsada * Math.min(100, combinado.fechamento ?? (100 * sugerida) / mql)) / 100;
  const conv = Math.max(
    0.01,
    consertaVenda && alvoDeConversao <= convHoje + 0.05 ? sugerida : alvoDeConversao,
  );
  const cpl = combinado.custo ?? n.custoPorContato.valor ?? hipotese(r, "X4");
  const verba = n.verba.valor ?? 0;
  const minimo = hipotese(r, "X1");

  // Sem o número, as vendas dizem quantos contatos chegaram. Zero venda não diz nada: pode chegar gente
  // e ninguém comprar. E "zero contato" com venda feita é engano: vale a conta.
  const contatosHoje = vendas
    ? (positivo(n.contatos.valor) ?? Math.round((100 * vendas) / convHoje))
    : n.contatos.valor;
  // A meta se conta em MQL: 20 contatos de anúncio valem mais que 20 abordados a frio.
  const fechamento = Math.min(100, (100 * conv) / mqlUsada);
  const q = (id: IdDaFonte) => qualidadeDaFonte(r, id) / 100;
  /** De 100 contatos da fonte, quantos viram venda. */
  const rende = (id: IdDaFonte) => q(id) * fechamento;
  const paraCima = (x: number) => Math.ceil(x - 1e-9) || 0;
  const mqlsNecessarios = alvo === null ? null : (100 * alvo) / fechamento;
  const mqlsHoje = ((contatosHoje ?? 0) * mqlUsada) / 100;
  const faltaMql = mqlsNecessarios === null ? null : Math.max(0, mqlsNecessarios - mqlsHoje);

  // Anúncios: só a verba que ainda não está rodando soma contato novo.
  const podeAnunciar = foco !== "validar" && verba > 0 && verba >= minimo;
  const verbaNova = Math.max(0, verba - (crm.gastoCents ?? 0));
  const contatosDeAnuncio = podeAnunciar ? Math.floor(verbaNova / cpl) : 0;

  const chama = foco === "leads";
  const friaVale = ticket !== null && ticket >= TICKET_PARA_FRIA_CENTS;
  const taxaQuente = Math.min(100, Math.max(0.1, hipotese(r, "X5")));
  const taxaFria = Math.min(100, Math.max(0.1, hipotese(r, "X6")));
  // Sem meta não há "quanto falta": vale um volume de partida, dito como tal.
  const doses = (alvoDaFonte: number | null, taxa: number) => {
    if (alvoDaFonte === null) return { porDia: 10, contatos: null };
    if (alvoDaFonte <= 0) return { porDia: 0, contatos: 0 };
    const porDia = Math.min(TETO_POR_DIA, Math.ceil((100 * alvoDaFonte) / taxa / DIAS_UTEIS));
    return {
      porDia,
      contatos: Math.min(alvoDaFonte, Math.floor((porDia * DIAS_UTEIS * taxa) / 100)),
    };
  };
  /** O que a pessoa definiu para a fonte (K22 a K24); zero é uma decisão: não usar. */
  const definidos = { quente: numero(r.K22), conteudo: numero(r.K23), fria: numero(r.K24) };
  /** Reparte os MQL que faltam entre as fontes que a pessoa não definiu. */
  const repartir = (falta: number | null, anuncio: number) => {
    const { quente: h, conteudo: k, fria: f } = definidos;
    const vem =
      anuncio * q("anuncios") +
      (k ?? 0) * q("conteudo") +
      (h ?? 0) * q("conhecidos") +
      (f ?? 0) * q("fria");
    const resto = falta === null ? null : Math.max(0, falta - vem);
    const usaFria = f === null && friaVale;
    const quente = doses(
      h !== null
        ? 0
        : resto === null
          ? null
          : paraCima((usaFria ? resto / 2 : resto) / q("conhecidos")),
      taxaQuente,
    );
    const sobra = resto === null ? null : resto - (quente.contatos ?? 0) * q("conhecidos");
    const fria = usaFria
      ? doses(sobra === null ? null : paraCima(sobra / q("fria")), taxaFria)
      : { porDia: 0, contatos: 0 };
    return { quente, fria };
  };
  const definida = (contatos: number, taxa: number) => ({
    porDia: Math.ceil((100 * contatos) / taxa / DIAS_UTEIS),
    contatos,
  });
  const auto = repartir(chama ? faltaMql : 0, contatosDeAnuncio);
  const quente = definidos.quente === null ? auto.quente : definida(definidos.quente, taxaQuente);
  const fria = definidos.fria === null ? auto.fria : definida(definidos.fria, taxaFria);
  const conteudo = definidos.conteudo ?? 0;

  const dose: Doses = {
    contatosDeAnuncio,
    podeAnunciar,
    tudoRodando: podeAnunciar && foco === "leads" && contatosDeAnuncio === 0 && verbaNova < verba,
    verba,
    quente,
    fria,
    conteudo,
    liga: {
      quente:
        foco !== "validar" &&
        (definidos.quente === null ? chama && quente.porDia > 0 : definidos.quente > 0),
      fria:
        foco !== "validar" &&
        (definidos.fria === null ? chama && fria.porDia > 0 : definidos.fria > 0),
      conteudo:
        foco !== "validar" &&
        (definidos.conteudo === null
          ? simNao(r.D10) === true && (chama || foco === "escala")
          : definidos.conteudo > 0),
    },
    friaVale,
    faltaContatos: faltaMql === null ? null : paraCima(faltaMql / q("anuncios")),
    cpl,
  };
  const fontes = comAsDecisoes(montarFontes(r, foco, dose, ticket), dose, definidos);

  // O plano de contatos da calculadora: vale em qualquer foco, porque ali se decide a meta.
  const anuncioNoPlano = Math.floor(verbaNova / cpl);
  const plana = repartir(faltaMql ?? 0, anuncioNoPlano);
  const origem = (
    id: OrigemDosContatos["id"],
    nome: string,
    dito: number | null,
    sugestao: number,
    taxa: number | null,
  ): OrigemDosContatos => {
    const contatos = dito ?? sugestao;
    return {
      id,
      nome,
      contatos,
      sugestao,
      definida: dito !== null,
      porDia: taxa === null ? null : definida(contatos, taxa).porDia,
      taxa,
      qualidade: 100 * q(id),
      mqls: contatos * q(id),
      custoCents: id === "anuncios" ? verbaNova : (numero(r[PERGUNTA_DO_CUSTO[id]]) ?? 0),
    };
  };
  const origens = [
    origem("anuncios", "Anúncios", null, anuncioNoPlano, null),
    origem(
      "conhecidos",
      "Indicação e conhecidos",
      definidos.quente,
      plana.quente.contatos ?? 0,
      taxaQuente,
    ),
    origem("conteudo", "Conteúdo", definidos.conteudo, 0, null),
    origem("fria", "Prospecção ativa", definidos.fria, plana.fria.contatos ?? 0, taxaFria),
  ];
  const somar = (campo: "contatos" | "mqls" | "custoCents") =>
    origens.reduce((a, o) => a + o[campo], 0);
  // Quantos contatos dão os MQL que faltam: depende da mistura de fontes do plano. Sem nenhuma, só anúncio.
  const daMistura = somar("contatos") > 0 ? somar("mqls") / somar("contatos") : q("anuncios");
  const contatosNecessarios =
    mqlsNecessarios === null
      ? null
      : faltaMql! > 1e-9
        ? (contatosHoje ?? 0) + paraCima(faltaMql! / daMistura)
        : paraCima((100 * mqlsNecessarios) / mqlUsada);
  const mqlDaMeta = Math.min(
    100,
    contatosNecessarios ? (100 * mqlsNecessarios!) / contatosNecessarios : 100 * daMistura,
  );
  const ponte = montarPonte({ foco, vendas, alvo, conv, convHoje, contatosHoje, dose, rende });
  const semCobrir = ponte.find((d) => d.tipo === "falta")?.vendas ?? 0;

  const custoDoCliente = Math.round((100 * cpl) / rende("anuncios"));
  const margem = n.margem.valor!;
  const [comercial, taxaDeEntrada] = [numero(r.K26) ?? 0, numero(r.K27) ?? 0];
  // Os clientes que o plano traz com todas as fontes, dentro do que a empresa recebe.
  const doPlano = ((mqlsHoje + somar("mqls")) * fechamento) / 100;
  const lucro = lucroPorCliente({
    ticket,
    margem,
    mensal,
    fica: n.fica.valor,
    entrada: taxaDeEntrada,
    verba: verba + origens.reduce((a, o) => a + (o.id === "anuncios" ? 0 : o.custoCents), 0),
    comercial,
    clientes: Math.min(doPlano, entrada.capacidade ?? Infinity),
  });
  const sobra = lucro && ehReal(n.margem) ? lucro.porCliente : null;
  const funil = meioDoFunil(crm.funil);
  const parado = dinheiroParado(crm.parados, {
    meses: numero(r.K29),
    ticket,
    taxaDosNovos: hipotese(r, "X10"),
    taxaDosSumidos: hipotese(r, "X11"),
  });
  const melhorias =
    foco === "validar" || ticket === null
      ? []
      : alavancas({
          ticket,
          margem,
          mensal,
          meses: lucro?.meses ?? 1,
          semMeses: mensal && n.fica.valor === null,
          novos: vendas || (alvo ?? 0),
          capacidade: entrada.capacidade,
          contatos: vendas ? (contatosHoje ?? 0) : (contatosNecessarios ?? 0),
          conversao: vendas ? convHoje : (mqlDaMeta * fechamento) / 100,
          // Quantos contatos de anúncio valem um dos que já chegam.
          custoPorContato: (cpl * (vendas ? mqlUsada : mqlDaMeta)) / (100 * q("anuncios")),
          resposta: funil?.resposta ?? null,
          comparecimento: funil?.comparecimento ?? null,
          escrevem: funil?.escrevem ?? 0,
          passamPelaAgenda: funil?.passamPelaAgenda ?? 0,
          parados: parado?.clientes ?? 0,
        });
  const faltaMedir = numerosQueFaltam(r, n, foco);

  const mqlsDoPlano =
    mqlsHoje +
    contatosDeAnuncio * q("anuncios") +
    (quente.contatos ?? 0) * q("conhecidos") +
    (fria.contatos ?? 0) * q("fria") +
    conteudo * q("conteudo");
  const fecharia =
    alvo !== null && mqlsDoPlano > 0 ? Math.ceil((100 * alvo) / mqlsDoPlano - 1e-9) : null;
  const arredondar50 = (c: number) => Math.ceil(c / 5_000) * 5_000;

  const semTarefas: SemTarefas = {
    numeros: n,
    foco,
    focoSugerido,
    titulo: editado.foco?.titulo ?? TITULO_DO_FOCO[foco],
    motivo:
      editado.foco?.texto ??
      (foco !== focoSugerido
        ? `Foco escolhido por vocês. Pelos números, o app sugere: ${TITULO_DO_FOCO[focoSugerido].toLowerCase()}.`
        : motivoDoFoco(r, foco, n, {
            alvo,
            conv,
            contatosHoje,
            contatosNecessarios,
            mql: mqlDaMeta,
            fechamento,
            plano,
          })),
    plano,
    entrada,
    ticketUsado: ticket,
    origens,
    mensal,
    capacidade: capacidadePorMes(r),
    contatosHoje,
    alvo,
    mqlsNecessarios,
    contatosNecessarios,
    mqlDaMeta,
    conversaoUsada: conv,
    mqlUsada,
    fechamentoUsado: fechamento,
    custoUsadoCents: cpl,
    ponte,
    depois:
      foco === "validar" && alvo !== null && mqlsNecessarios !== null
        ? {
            vendas: alvo,
            contatos: paraCima(mqlsNecessarios / q("anuncios")),
            verbaCents: arredondar50(paraCima(mqlsNecessarios / q("anuncios")) * cpl),
          }
        : null,
    verbaNovaCents: podeAnunciar ? verbaNova : 0,
    gastoAtualCents: crm.gastoCents ?? 0,
    fontes,
    divergencia: divergenciaDe(r, foco, n),
    naoFecha:
      foco === "leads" && semCobrir > 0
        ? {
            faltam: semCobrir,
            verbaCents: arredondar50(
              verba + Math.ceil((100 * semCobrir) / rende("anuncios")) * cpl,
            ),
            fechamento: fecharia !== null && fecharia <= 100 ? fecharia : null,
          }
        : null,
    prejuizo:
      podeAnunciar && sobra !== null && custoDoCliente >= sobra
        ? { custoCents: custoDoCliente, sobraCents: sobra }
        : null,
    lucro,
    alavancas: melhorias,
    comercialCents: comercial,
    entradaCents: taxaDeEntrada,
    funil,
    parado,
    faltaMedir,
    usaHipotese:
      [n.ticket, n.metaMes].some((m) => m.origem === "hipotese") ||
      ((foco !== "validar" || alvo !== null) &&
        (!n.conversao.valor || n.custoPorContato.valor === null)),
  };
  return { ...semTarefas, ...montarTarefas(r, semTarefas, dose) };
}
type SemTarefas = Omit<Caminho, "tarefas" | "projetos">;

interface Doses {
  contatosDeAnuncio: number;
  /** O CRM já vê a verba inteira rodando: o anúncio não traz ninguém além de "Hoje". */
  tudoRodando: boolean;
  podeAnunciar: boolean;
  verba: number;
  quente: { porDia: number; contatos: number | null };
  fria: { porDia: number; contatos: number | null };
  /** Contatos por mês que se espera do conteúdo (só entra quando a pessoa define). */
  conteudo: number;
  /** A fonte está no plano: pela regra do foco ou porque a pessoa definiu. */
  liga: { quente: boolean; fria: boolean; conteudo: boolean };
  friaVale: boolean;
  /** Contatos por mês que faltam, se todos viessem de anúncio. */
  faltaContatos: number | null;
  cpl: number;
}

function motivoDoFoco(
  r: RespostasDaFase0,
  foco: Foco,
  n: NumerosDaEmpresa,
  c: {
    alvo: number | null;
    conv: number;
    contatosHoje: number | null;
    contatosNecessarios: number | null;
    /** % dos contatos da meta que são MQL, e % dos MQL que fecham. */
    mql: number;
    fechamento: number;
    plano: PlanoDaMeta | null;
  },
): string {
  const v = n.vendas.valor;
  const p = c.plano;
  switch (foco) {
    case "validar":
      return "Ainda não há venda que prove a oferta. Primeiro entender o problema, depois criar a oferta e só então testar em dez conversas, antes de gastar com anúncio.";
    case "retencao":
      if (p && noLimite(p) && v !== null && v >= p.porMes)
        return p.mensal
          ? `Já entram ${plural(v, "cliente novo", "clientes novos")} por mês, tudo o que dá para receber. ${
              p.meses === null
                ? `Mas cada um fica ${mesesEmTexto(p.fica!)}, e nesse ritmo a meta não se sustenta: o ganho está em fazer o cliente ficar mais.`
                : `Nesse ritmo a meta chega em ${mesesEmTexto(p.meses)}${p.fica === null ? ", desde que ninguém saia" : ""}.`
            }`
          : `Já entram ${plural(v, "cliente novo", "clientes novos")} por mês, tudo o que dá para receber. Daqui para a frente, a meta vem de quem volta, de um ticket maior ou de abrir mais espaço.`;
      if (p?.meses === 0 && p.mensal)
        return "A empresa já fatura a meta. O próximo ganho está em segurar quem já paga.";
      return c.alvo !== null && v !== null
        ? `A empresa já vende ${inteiroBR(v)} por mês e a meta pede ${inteiroBR(c.alvo)}. O próximo ganho está em quem já comprou.`
        : "O cliente compra uma vez e some. Trazer de volta quem já confia custa menos que conquistar gente nova.";
    case "escala":
      if (p?.meses === 0 && p.mensal)
        return "A empresa já fatura a meta, e o cliente fica. É hora de combinar uma meta maior e aumentar o volume, uma fonte de cada vez.";
      return `A empresa vende ${inteiroBR(v ?? 0)} por mês, a meta pede ${inteiroBR(c.alvo ?? 0)}, e o cliente volta. É hora de aumentar o volume, uma fonte de cada vez.`;
    case "atendimento":
    case "vendas": {
      const onde =
        foco === "atendimento"
          ? "Boa parte se perde na espera e na falta de retorno."
          : "Eles se perdem na conversa de venda.";
      if (c.contatosHoje !== null && n.conversao.valor !== null) {
        const daria = Math.round((c.contatosHoje * c.conv) / 100);
        return `Já chegam ${inteiroBR(c.contatosHoje)} contatos por mês e ${umaCasa(n.conversao.valor)}% viram venda. ${onde} Com ${umaCasa(c.conv)}%, seriam cerca de ${inteiroBR(daria)} vendas, sem gastar mais.`;
      }
      return `O problema relatado está depois que o contato chega. ${onde} Comprar mais contatos agora seria desperdício.`;
    }
    case "leads":
      if (c.contatosNecessarios !== null && c.alvo !== null) {
        const chegam =
          c.contatosHoje === null
            ? "e a empresa não sabe quantos chegam"
            : `e hoje chegam ${inteiroBR(c.contatosHoje)}`;
        const pede =
          p?.mensal && p.meses
            ? `Com ${plural(c.alvo, "cliente novo", "clientes novos")} por mês, a meta chega em ${mesesEmTexto(p.meses)}.`
            : `A meta pede ${plural(c.alvo, "venda", "vendas")} por mês.`;
        const taxa =
          c.mql < 100
            ? `${umaCasa(c.mql)}% de contatos bons e ${umaCasa(c.fechamento)}% deles fechando`
            : `${umaCasa(c.fechamento)}% de conversão`;
        return `${pede} Com ${taxa}, isso exige ${inteiroBR(c.contatosNecessarios)} contatos por mês, ${chegam}.`;
      }
      return marcadas(r.E5).includes("leads")
        ? "O relato é de poucos contatos. Falta a meta ou o ticket para dizer quantos."
        : "Sem a meta e o ticket não dá para fechar a conta. Até lá, o caminho mais comum é gerar mais contatos.";
  }
}

const NOME_DA_QUEIXA: Record<string, string> = {
  leads: "poucos leads",
  qualificacao: "leads desqualificados",
  resposta: "demora para responder",
  conversao: "baixa conversão",
  noshow: "faltas",
  retencao: "clientes que não voltam",
  caixa: "caixa",
};

function divergenciaDe(r: RespostasDaFase0, foco: Foco, n: NumerosDaEmpresa): string | null {
  const vendas = n.vendas.valor;
  const [conv, ditos] = [numero(r.K6), numero(r.K10)];
  if (ditos !== null && vendas !== null && vendas > ditos) {
    return `As respostas não batem: foram ditas ${plural(vendas, "venda", "vendas")} e só ${plural(ditos, "contato", "contatos")} por mês. Confira com o cliente quantos contatos chegam.`;
  }
  if (conv !== null && ditos !== null && vendas !== null && ditos > 0) {
    const daria = (ditos * conv) / 100;
    if (Math.abs(daria - vendas) > Math.max(2, vendas * 0.3)) {
      return `As respostas não batem: ${inteiroBR(ditos)} contatos com ${umaCasa(conv)}% de conversão dariam ${inteiroBR(daria)} vendas, mas foram ditas ${inteiroBR(vendas)}. Confira com o cliente.`;
    }
  }
  const [mqlDito, convTotal] = [n.mql.valor, n.conversao.valor];
  if (mqlDito !== null && convTotal !== null && convTotal > mqlDito + 0.05) {
    return `As respostas não batem: ${umaCasa(convTotal)}% dos contatos compram, mas só ${umaCasa(mqlDito)}% seriam bons (MQL). Confira os dois com o cliente.`;
  }
  const queixas = marcadas(r.E5).filter((x) => x !== "caixa");
  const esperadas = QUEIXAS_DO_FOCO[foco];
  if (!esperadas || queixas.length === 0 || queixas.some((x) => esperadas.includes(x))) return null;
  // Só há o que confrontar se o foco saiu de números, e não do próprio relato.
  if (vendas === null || n.metaMes.valor === null) return null;
  return `O cliente citou ${queixas.map((x) => NOME_DA_QUEIXA[x] ?? x).join(" e ")}, mas os números apontam outro gargalo. Mostre a conta a ele antes de seguir.`;
}

function montarPonte(p: {
  foco: Foco;
  vendas: number | null;
  alvo: number | null;
  conv: number;
  convHoje: number;
  contatosHoje: number | null;
  dose: Doses;
  /** De 100 contatos da fonte, quantos viram venda. */
  rende: (id: IdDaFonte) => number;
}): DegrauDaPonte[] {
  if (p.foco === "validar" || p.alvo === null) return [];
  const hoje = Math.round(p.vendas ?? 0);
  const degraus: DegrauDaPonte[] = [
    {
      id: "hoje",
      nome: p.vendas === null ? "Hoje (não medido)" : "Hoje",
      vendas: hoje,
      tipo: "hoje",
    },
  ];
  let soma = hoje;
  const ganho = (id: string, nome: string, vendas: number) => {
    const cabe = Math.min(Math.round(vendas), Math.max(0, p.alvo! - soma));
    if (cabe <= 0) return;
    degraus.push({ id, nome, vendas: cabe, tipo: "ganho" });
    soma += cabe;
  };
  if (p.foco === "vendas" || p.foco === "atendimento" || p.conv > p.convHoje + 0.05) {
    ganho(
      "conversao",
      p.foco === "atendimento" ? "Atender e acompanhar" : "Converter melhor",
      // O que os contatos de hoje dariam com a conversão boa, menos o que já se vende.
      p.vendas !== null
        ? ((p.contatosHoje ?? 0) * p.conv) / 100 - p.vendas
        : ((p.contatosHoje ?? 0) * (p.conv - p.convHoje)) / 100,
    );
  }
  if (p.foco === "leads")
    ganho("anuncios", "Anúncios", (p.dose.contatosDeAnuncio * p.rende("anuncios")) / 100);
  // Fora do foco em contatos estas valem zero, a não ser que a pessoa tenha definido um número.
  ganho("conhecidos", "Conhecidos", ((p.dose.quente.contatos ?? 0) * p.rende("conhecidos")) / 100);
  ganho("fria", "Prospecção", ((p.dose.fria.contatos ?? 0) * p.rende("fria")) / 100);
  ganho("conteudo", "Conteúdo", (p.dose.conteudo * p.rende("conteudo")) / 100);
  // Diferença de arredondamento de uma venda não é "o que falta".
  if (p.alvo - soma > (p.foco === "leads" ? 1 : 0))
    degraus.push({ id: "falta", nome: "Ainda sem fonte", vendas: p.alvo - soma, tipo: "falta" });
  else if (p.alvo > soma) degraus[degraus.length - 1]!.vendas += p.alvo - soma;
  return degraus;
}

function montarFontes(r: RespostasDaFase0, foco: Foco, d: Doses, ticket: number | null): Fonte[] {
  const leads = foco === "leads";
  const cresce = leads || foco === "escala";
  const grava = simNao(r.D10);
  const porDia = d.verba / 30;
  const cobrirTudo =
    leads && d.faltaContatos !== null && d.faltaContatos > d.contatosDeAnuncio
      ? ` Para o anúncio cobrir a meta sozinho, seriam ${d.tudoRodando ? "mais " : ""}${reaisBR(Math.ceil((d.faltaContatos * d.cpl) / 5_000) * 5_000)} por mês.`
      : "";

  const anuncios: Fonte = {
    id: "anuncios",
    nome: "Anúncios",
    situacao: !d.podeAnunciar ? "espera" : cresce && !d.tudoRodando ? "ligar" : "manter",
    dose: d.podeAnunciar
      ? `${reaisBR(porDia)} por dia`
      : foco === "validar"
        ? "Depois da oferta provada"
        : "Falta verba",
    porque: !d.podeAnunciar
      ? foco === "validar"
        ? "Anunciar antes de provar a oferta queima dinheiro."
        : `Abaixo de ${reaisBR(hipotese(r, "X1"))} por mês o anúncio mal aprende.${cobrirTudo}`
      : !cresce
        ? "Mantenha o que já roda, sem aumentar, até a venda melhorar."
        : d.tudoRodando
          ? `Esta verba já está rodando, e os contatos dela já contam em "Hoje".${cobrirTudo}`
          : `Uma campanha só, com 3 anúncios: verba pequena dividida não aprende.${cobrirTudo}`,
    contatos: d.podeAnunciar && leads ? d.contatosDeAnuncio : null,
  };
  if (d.podeAnunciar && cresce && !d.tudoRodando && d.verba >= 300_000)
    anuncios.porque = `Uma campanha principal e uma parte menor para quem já visitou.${cobrirTudo}`;

  const ligaQuente = leads ? d.quente.porDia > 0 : foco !== "escala";
  const conhecidos: Fonte = {
    id: "conhecidos",
    nome: "Conhecidos e clientes antigos",
    situacao: ligaQuente ? "ligar" : "manter",
    dose: leads
      ? d.quente.porDia > 0
        ? `${d.quente.porDia} ${d.quente.porDia === 1 ? "mensagem" : "mensagens"} por dia`
        : "Pedir indicação"
      : foco === "validar"
        ? "10 conversas"
        : foco === "retencao"
          ? "Chamar a base"
          : foco === "escala"
            ? "Pedir indicação"
            : "Rechamar 90 dias",
    porque:
      foco === "validar"
        ? "Quem já conhece vocês responde com sinceridade e sem custo."
        : foco === "vendas" || foco === "atendimento"
          ? "Quem chegou e não comprou é a venda mais perto. Custa só tempo."
          : "Custa só tempo e traz contato que já confia. É sempre a primeira fonte a ligar.",
    contatos: leads ? d.quente.contatos : null,
  };

  const conteudo: Fonte = {
    id: "conteudo",
    nome: "Conteúdo",
    situacao: foco === "validar" || grava !== true ? "espera" : cresce ? "ligar" : "manter",
    dose:
      foco === "validar"
        ? "Depois da oferta provada"
        : grava === null
          ? "Falta saber quem grava"
          : !grava
            ? "Ninguém topa gravar"
            : cresce
              ? "4 vídeos por mês"
              : "Manter o ritmo",
    porque:
      grava === true
        ? "Demora a dar retorno, por isso não entra na conta do mês. Os melhores vídeos viram anúncio."
        : "Use fotos, provas e depoimentos até alguém topar aparecer.",
    contatos: null,
  };

  const ligaFria = leads && d.fria.porDia > 0;
  const fria: Fonte = {
    id: "fria",
    nome: "Prospecção fria",
    situacao: ligaFria ? "ligar" : "espera",
    dose: ligaFria
      ? `${d.fria.porDia} abordagens por dia`
      : ticket === null
        ? "Falta o ticket"
        : !d.friaVale
          ? "Ticket baixo para isso"
          : "Ainda não precisa",
    porque: ligaFria
      ? `O ticket de ${reaisBR(ticket!)} paga o tempo de abordar um a um.`
      : d.friaVale
        ? "Entra quando as outras fontes não bastarem."
        : "Abordar um a um custa mais tempo do que a venda paga.",
    contatos: leads ? d.fria.contatos : null,
  };
  return [anuncios, conhecidos, conteudo, fria];
}

/** O que a pessoa definiu na conta da meta vence a regra do foco. */
function comAsDecisoes(
  fontes: Fonte[],
  d: Doses,
  definidos: { quente: number | null; conteudo: number | null; fria: number | null },
): Fonte[] {
  const de = {
    anuncios: null,
    conhecidos: [definidos.quente, `${d.quente.porDia} mensagens por dia`] as const,
    conteudo: [definidos.conteudo, "4 vídeos por mês"] as const,
    fria: [definidos.fria, `${d.fria.porDia} abordagens por dia`] as const,
  };
  return fontes.map((f) => {
    const [contatos, dose] = de[f.id] ?? [null, ""];
    if (contatos === null) return f;
    return contatos === 0
      ? { ...f, situacao: "espera", dose: "Fora do plano", porque: DECIDIDO, contatos: 0 }
      : { ...f, situacao: "ligar", dose, porque: DECIDIDO, contatos };
  });
}
const DECIDIDO = "Vocês definiram assim na conta da meta.";

// ─── as tarefas ───────────────────────────────────────────────────────────────────────────────

export type Servico = "trafego" | "social" | "criativos" | "paginas" | "crm" | "estrategia";
export const NOME_DO_SERVICO: Record<Servico, string> = {
  trafego: "Tráfego pago",
  social: "Social media",
  criativos: "Criativos e vídeos",
  paginas: "Site ou página",
  crm: "CRM e atendimento",
  estrategia: "Estratégia e oferta",
};

export type GrupoDaTarefa =
  | "base"
  | "oferta"
  | "anuncios"
  | "conhecidos"
  | "conteudo"
  | "fria"
  | "vendas"
  | "parado"
  | "clientes"
  | "medir"
  /** A tarefa que a pessoa escreveu. */
  | "minha";
export const NOME_DO_GRUPO: Record<GrupoDaTarefa, string> = {
  base: "Posicionamento",
  oferta: "Oferta",
  anuncios: "Anúncios",
  conhecidos: "Conhecidos",
  conteudo: "Conteúdo",
  fria: "Prospecção fria",
  vendas: "Vendas e atendimento",
  parado: "Quem está parado",
  clientes: "Pós-venda",
  medir: "Medir",
  minha: "Sua tarefa",
};

/**
 * Um PROJETO é o trabalho de uma semana, com as tarefas dele ("Subir a campanha": oferta, roteiro, anúncio e
 * campanha no ar). O que se resolve num dia só, como criar um perfil, é uma TAREFA MENOR e fica à parte.
 */
export interface ProjetoDoCaminho {
  id: GrupoDaTarefa;
  titulo: string;
  porque: string;
}
/** Com menos gente parada do que isto, não vale abrir um projeto. */
export const MINIMO_DE_PARADOS = 5;

const CURTAS: ReadonlySet<string> = new Set(
  ["06", "12", "13", "21", "22", "23", "24", "25", "26", "27", "28", "29", "45", "46", "47"].map(
    (n) => `F2.CA.${n}`,
  ),
);
/** O que só se faz com o resto do projeto pronto (ler o anúncio depois de 7 dias no ar): uma semana a mais. */
export const SO_DEPOIS: ReadonlySet<string> = new Set(
  ["05", "11", "35", "44"].map((n) => `F2.CA.${n}`),
);

/** Dias até o prazo de cada etapa (1ª semana, 2ª semana, semanas 3 e 4). */
export const PRAZO_DA_ETAPA = { 1: 7, 2: 14, 3: 28 } as const;
export type EtapaDoCaminho = keyof typeof PRAZO_DA_ETAPA;

export interface TarefaDoCaminho {
  /** No formato do vínculo de tarefas da trilha, com o código `CA`, que nenhuma área usa. */
  id: string;
  etapa: EtapaDoCaminho;
  grupo: GrupoDaTarefa;
  titulo: string;
  porque: string;
  como: string;
  quem: "agencia" | "cliente" | "ambos";
  onde?: { href: string; rotulo: string };
  /** O serviço que a entrega; sem ele, é do cliente ou de qualquer contrato. */
  servico?: Servico;
  /** Faz parte do contrato (S1)? O que não faz vira conversa para ampliar. */
  contratada: boolean;
  /** Volta todo ciclo: concluída, pode ser criada de novo. */
  repete?: boolean;
  /** Resolve num dia: não ocupa o foco da semana. */
  curta?: boolean;
  /** A etapa do plano em que a pessoa a colocou (só as dela). */
  etapaDoPlano?: string;
}

const CONTEUDO = { href: "/app/conteudo", rotulo: "Conteúdo" };
const CAMPANHAS = { href: "/app/marketing/geracao-de-demanda", rotulo: "Campanhas" };
const CRIATIVOS = { href: "/app/guia/ir/criativos", rotulo: "Criativos da campanha" };
const CONEXOES = { href: "/app/connections", rotulo: "Conexões" };
const CLIENTES = { href: "/app/clientes", rotulo: "CRM" };
const VENDAS = { href: "/app/vendas", rotulo: "Vendas" };
const RESPOSTAS_RAPIDAS = { href: "/app/templates", rotulo: "Respostas rápidas" };
const PROSPECCAO = { href: "/app/prospecting", rotulo: "Prospecção" };
const PERGUNTAS_INICIAIS = { href: "/app/guia?aba=fase0", rotulo: "Perguntas iniciais" };

/** Os canais que se criam quando a resposta é "não temos, mas queremos". */
const CANAIS: ReadonlyArray<readonly [string, string, string]> = [
  ["A4a", "21", "Instagram"],
  ["A4e", "22", "Facebook"],
  ["A4d", "23", "TikTok"],
  ["A4b", "24", "YouTube"],
  ["A4c", "25", "LinkedIn"],
];

function montarTarefas(
  r: RespostasDaFase0,
  c: SemTarefas,
  d: Doses,
): Pick<Caminho, "tarefas" | "projetos"> {
  const contratados = marcadas(r.S1);
  const cobre = (s?: Servico) =>
    !s ||
    contratados.length === 0 ||
    contratados.includes(s) ||
    // Quem cuida de social ou de tráfego já escolhe oferta e ângulo.
    (s === "estrategia" && contratados.some((x) => x === "trafego" || x === "social"));

  const lista: TarefaDoCaminho[] = [];
  const add = (n: string, t: Omit<TarefaDoCaminho, "id" | "contratada">) =>
    lista.push({ ...t, id: `F2.CA.${n}`, contratada: cobre(t.servico) });

  const { foco } = c;
  const leads = foco === "leads";
  const vendaOuAtendimento = foco === "vendas" || foco === "atendimento";
  const validar = foco === "validar";
  const grava = simNao(r.D10) === true;
  const verba = reaisBR(d.verba);
  const demora = opcao(r.D3b);

  // ── a oferta, quando ainda não vende ──
  if (validar) {
    const porque = "O negócio ainda não tem venda que prove a oferta.";
    add("01", {
      etapa: 1,
      grupo: "oferta",
      titulo: "Escrever a oferta em uma frase",
      porque,
      como: "Para quem é, que resultado entrega, em quanto tempo e por quanto. Se não couber em uma frase, está confusa.",
      quem: "ambos",
      servico: "estrategia",
    });
    add("02", {
      etapa: 1,
      grupo: "oferta",
      titulo: "Listar 30 conhecidos que têm o problema que a oferta resolve",
      porque: "Dá para validar sem gastar com anúncio.",
      como: "Nome, de onde se conhecem e por que essa pessoa teria interesse.",
      quem: "cliente",
    });
    add("03", {
      etapa: 1,
      grupo: "oferta",
      titulo: "Montar o roteiro da conversa de validação",
      porque: "Perguntar certo evita elogio que não vira venda.",
      como: "Três perguntas sobre o problema, uma sobre o que já tentou e o convite para comprar.",
      quem: "agencia",
      servico: "estrategia",
    });
    add("04", {
      etapa: 2,
      grupo: "oferta",
      titulo: "Conversar com 10 pessoas e oferecer",
      porque: "Só quem paga valida.",
      como: "Logo depois de cada conversa, registre em Conversas de validação, no topo desta etapa: a frase da pessoa, a objeção e se comprou.",
      quem: "cliente",
    });
    add("05", {
      etapa: 3,
      grupo: "oferta",
      titulo: "Ajustar a oferta com as objeções ouvidas",
      porque: "Corrigir agora sai de graça; corrigir com anúncio no ar custa caro.",
      como: "Junte as objeções que se repetem e mude preço, garantia ou promessa.",
      quem: "ambos",
      servico: "estrategia",
    });
  }

  // ── atendimento e venda ──
  if (!validar && (atendimentoRuim(r) || demora === "horas")) {
    add("06", {
      etapa: 1,
      grupo: "vendas",
      titulo: "Definir quem responde e a meta de responder em minutos",
      porque:
        opcao(r.D3a) === "ninguem"
          ? "Hoje ninguém é responsável por atender."
          : demora === "horas"
            ? "Hoje a resposta demora horas."
            : "Hoje a resposta leva um dia ou mais.",
      como: "Uma pessoa por horário, com substituto, e a mensagem de boas-vindas pronta.",
      quem: "ambos",
      servico: "crm",
      onde: RESPOSTAS_RAPIDAS,
    });
  }
  if (vendaOuAtendimento) {
    add("07", {
      etapa: 1,
      grupo: "vendas",
      titulo: "Ler 10 conversas perdidas e anotar o motivo",
      porque: "O motivo real está na conversa, não na opinião.",
      como: "Marque onde a pessoa parou: demora, preço, dúvida, sem retorno ou perfil errado.",
      quem: "agencia",
      servico: "crm",
      onde: CLIENTES,
    });
    add("08", {
      etapa: 1,
      grupo: "vendas",
      titulo: "Escrever o roteiro de venda e as respostas às 3 objeções",
      porque: "Quem atende precisa saber conduzir, não só responder.",
      como: "Abertura, perguntas, oferta, objeções e pedido de fechamento.",
      quem: "agencia",
      servico: "crm",
      onde: RESPOSTAS_RAPIDAS,
    });
    add("09", {
      etapa: 2,
      grupo: "vendas",
      titulo: "Criar a sequência de retorno para quem não respondeu",
      porque: "Contato sem retorno esfria e parece falta de procura.",
      como: "Quatro mensagens em 10 dias, cada uma com um motivo novo para responder.",
      quem: "agencia",
      servico: "crm",
      onde: RESPOSTAS_RAPIDAS,
    });
    add("11", {
      etapa: 3,
      grupo: "vendas",
      titulo: "Treinar quem atende e medir a conversão de novo",
      porque: "O roteiro só vale se for usado.",
      como: "Uma simulação por pessoa e, em duas semanas, compare a conversão.",
      quem: "ambos",
      servico: "crm",
      onde: VENDAS,
    });
  }
  // ── quem está parado no CRM ──
  const nunca = validar ? 0 : (c.parado?.nuncaCompraram ?? 0);
  const sumidos = validar ? 0 : (c.parado?.sumidos ?? 0);
  const temNunca = nunca >= MINIMO_DE_PARADOS;
  const temSumidos = sumidos >= MINIMO_DE_PARADOS;
  if (temNunca || temSumidos) {
    add("48", {
      etapa: 1,
      grupo: "parado",
      titulo: "Escrever a mensagem para quem está parado",
      porque: "Quem já deixou o contato custa menos do que trazer gente nova.",
      como: "Uma mensagem para quem nunca comprou e outra para quem já foi cliente. Cada uma com um motivo para responder hoje.",
      quem: "agencia",
      servico: "crm",
      onde: RESPOSTAS_RAPIDAS,
    });
  }
  if (temNunca || vendaOuAtendimento) {
    add("10", {
      etapa: 2,
      grupo: "parado",
      titulo: temNunca
        ? `Chamar os ${inteiroBR(nunca)} contatos que nunca compraram`
        : "Chamar de novo os contatos dos últimos 90 dias",
      porque: "É a venda mais perto e não custa anúncio.",
      como: temNunca
        ? `Comece pelos mais novos e por quem pediu preço. Com ${plural(Math.min(TETO_POR_DIA, Math.ceil(nunca / DIAS_UTEIS)), "pessoa", "pessoas")} por dia útil, a lista ${nunca > TETO_POR_DIA * DIAS_UTEIS ? "começa a render ainda neste mês" : "acaba em um mês"}.`
        : "Comece por quem pediu preço e parou. Use a sequência de retorno.",
      quem: "cliente",
      onde: CLIENTES,
      repete: true,
    });
  }
  if (!validar && marcadas(r.E5).includes("noshow")) {
    add("12", {
      etapa: 2,
      grupo: "vendas",
      titulo: "Ligar os lembretes de agendamento",
      porque: "O cliente relatou faltas.",
      como: "Confirmação na hora, lembrete no dia anterior e outro uma hora antes.",
      quem: "agencia",
      servico: "crm",
      onde: { href: "/app/agenda", rotulo: "Agenda" },
    });
  }

  // ── anúncios ──
  const acesso = (id: string) => simNao(r[id]) === true;
  if (d.podeAnunciar && !(opcao(r.M1) === "concedido" && ["M2", "M3", "M4"].every(acesso))) {
    add("13", {
      etapa: 1,
      grupo: "base",
      titulo: "Conectar Business Manager, conta de anúncios, Página e Instagram",
      porque: "Sem os acessos, a campanha não sobe.",
      como: "Peça o acesso de parceiro no Business Manager, nunca a senha.",
      quem: "ambos",
      onde: CONEXOES,
    });
  }
  if (d.podeAnunciar && (leads || foco === "escala")) {
    add("30", {
      etapa: 1,
      grupo: "anuncios",
      titulo: "Escolher a oferta e 3 ângulos de anúncio",
      porque: `Há ${verba} por mês para investir.`,
      como: "Um ângulo de dor, um de desejo e um de prova. Um público só.",
      quem: "agencia",
      servico: "estrategia",
      onde: CAMPANHAS,
      repete: true,
    });
    add("31", {
      etapa: 1,
      grupo: "anuncios",
      titulo: "Roteirizar 3 anúncios",
      porque: "Três é o mínimo para comparar sem espalhar a verba.",
      como: "Gancho nos 3 primeiros segundos, problema, prova e um pedido só.",
      quem: "agencia",
      servico: "criativos",
      onde: CRIATIVOS,
      repete: true,
    });
    add("32", {
      etapa: 2,
      grupo: "anuncios",
      titulo: grava ? "Gravar os 3 anúncios" : "Criar os 3 anúncios em imagem",
      porque: grava ? "Tem quem apareça em vídeo." : "Ainda não há quem apareça em vídeo.",
      como: grava
        ? "Celular na vertical, luz de frente, três ganchos diferentes por roteiro."
        : "Foto real do serviço, uma frase grande e o pedido.",
      quem: grava ? "ambos" : "agencia",
      servico: "criativos",
      onde: CRIATIVOS,
      repete: true,
    });
    add("33", {
      etapa: 2,
      grupo: "anuncios",
      titulo: "Editar e aprovar os anúncios",
      porque: "O cliente aprova antes de gastar.",
      como: "Legenda na tela, corte seco e o que não pode aparecer conferido.",
      quem: "agencia",
      servico: "criativos",
      onde: CRIATIVOS,
      repete: true,
    });
    add("34", {
      etapa: 2,
      grupo: "anuncios",
      titulo: d.tudoRodando
        ? "Trocar os anúncios da campanha que já roda"
        : leads
          ? `Subir a campanha com ${reaisBR(d.verba / 30)} por dia`
          : "Aumentar a verba em degraus de 20%",
      porque: d.tudoRodando
        ? "A verba combinada já está toda em uso: o ganho vem de anúncio melhor."
        : leads
          ? `A conta espera cerca de ${plural(d.contatosDeAnuncio, "contato", "contatos")} por mês.`
          : "Subir de uma vez desregula o que já funciona.",
      como: leads
        ? "Uma campanha, um conjunto e 3 anúncios. Não mexa por 7 dias."
        : "Um degrau por semana, só enquanto o custo por cliente couber na margem.",
      quem: "agencia",
      servico: "trafego",
      onde: CAMPANHAS,
    });
    add("35", {
      etapa: 3,
      grupo: "anuncios",
      titulo: "Ler o custo por contato e trocar o anúncio mais fraco",
      porque: "Depois de 7 dias já dá para comparar.",
      como: `Compare com ${reaisBR(d.cpl)} por contato, o número usado na conta.`,
      quem: "agencia",
      servico: "trafego",
      onde: CAMPANHAS,
      repete: true,
    });
  }

  // ── conhecidos ──
  if (d.liga.quente) {
    add("36", {
      etapa: 1,
      grupo: "conhecidos",
      titulo: "Listar clientes antigos e conhecidos para chamar",
      porque: "É a fonte mais barata: custa só tempo.",
      como: "Agenda do celular, clientes antigos e quem já pediu preço.",
      quem: "cliente",
      onde: { href: "/app/clientes/importar", rotulo: "Importar contatos" },
    });
    add("37", {
      etapa: 1,
      grupo: "conhecidos",
      titulo: "Escrever a mensagem para conhecidos, com pedido de indicação",
      porque: "Mensagem pessoal responde mais que texto pronto.",
      como: "Pergunte como a pessoa está, diga o que mudou e peça: quem você conhece que precisa disso?",
      quem: "agencia",
      servico: "estrategia",
      onde: RESPOSTAS_RAPIDAS,
    });
    add("38", {
      etapa: 2,
      grupo: "conhecidos",
      titulo: `Chamar ${plural(d.quente.porDia, "conhecido", "conhecidos")} por dia útil`,
      porque:
        d.quente.contatos === null
          ? "É um volume de partida, até a meta ser definida."
          : `A conta espera cerca de ${plural(d.quente.contatos, "contato", "contatos")} por mês.`,
      como: "Uma a uma, em horário fixo, e anote cada resposta no CRM.",
      quem: "cliente",
      onde: CLIENTES,
      repete: true,
    });
  }

  // ── prospecção fria ──
  if (d.liga.fria) {
    add("39", {
      etapa: 1,
      grupo: "fria",
      titulo: "Montar a lista do perfil ideal",
      porque: "O ticket paga o tempo de abordar um a um.",
      como: "Comece com 100 nomes que se parecem com o melhor cliente que já tiveram.",
      quem: "agencia",
      servico: "estrategia",
      onde: PROSPECCAO,
    });
    add("40", {
      etapa: 2,
      grupo: "fria",
      titulo: "Escrever o roteiro de prospecção com 3 retornos",
      porque: "Muita resposta só vem no segundo ou terceiro toque.",
      como: "Primeira mensagem curta, com um motivo específico para aquela pessoa.",
      quem: "agencia",
      servico: "estrategia",
      onde: PROSPECCAO,
    });
    add("41", {
      etapa: 3,
      grupo: "fria",
      titulo: `Abordar ${plural(d.fria.porDia, "pessoa", "pessoas")} por dia útil`,
      porque:
        d.fria.contatos === null
          ? "É um volume de partida, até a meta ser definida."
          : `A conta espera cerca de ${plural(d.fria.contatos, "contato", "contatos")} por mês.`,
      como: "Horário fixo todo dia. Pare quem pedir para não receber.",
      quem: "cliente",
      onde: PROSPECCAO,
      repete: true,
    });
  }

  // ── conteúdo ──
  if (d.liga.conteudo) {
    add("42", {
      etapa: 2,
      grupo: "conteudo",
      titulo: "Escolher 3 temas e roteirizar 4 vídeos",
      porque: "Conteúdo começa junto com o anúncio porque demora a dar retorno.",
      como: "Dúvida que o cliente sempre faz, um caso real, um erro comum e os bastidores.",
      quem: "agencia",
      servico: "social",
      onde: CONTEUDO,
      repete: true,
    });
    add("43", {
      etapa: 3,
      grupo: "conteudo",
      titulo: "Gravar os 4 vídeos em um dia só",
      porque: "Um dia por mês cabe na agenda; toda semana, não.",
      como: "Leve os roteiros prontos e troque de roupa ou de lugar entre um e outro.",
      quem: "ambos",
      servico: "social",
      onde: CONTEUDO,
      repete: true,
    });
    add("44", {
      etapa: 3,
      grupo: "conteudo",
      titulo: "Editar, aprovar e agendar os vídeos",
      porque: "Um por semana mantém o perfil vivo para quem vem do anúncio.",
      como: "O que passar da média de visualizações vira anúncio no mês seguinte.",
      quem: "agencia",
      servico: "social",
      onde: CONTEUDO,
      repete: true,
    });
  }

  // ── quem já comprou ──
  if (temSumidos || foco === "retencao") {
    add("14", {
      etapa: 1,
      grupo: temSumidos ? "parado" : "clientes",
      titulo: temSumidos
        ? `Chamar os ${inteiroBR(sumidos)} clientes que não compram há ${mesesEmTexto(c.parado!.meses)}`
        : "Listar quem comprou há mais de 60 dias",
      porque: temSumidos ? "Já confiam na empresa: voltam mais fácil." : "A base está parada.",
      como: temSumidos
        ? "Pergunte do resultado da última compra antes de oferecer. Comece por quem mais gastou."
        : "Nome, o que comprou e quando faria sentido comprar de novo.",
      quem: "cliente",
      onde: temSumidos ? CLIENTES : VENDAS,
      ...(temSumidos ? { repete: true } : {}),
    });
  }
  if (foco === "retencao") {
    add("15", {
      etapa: 2,
      grupo: "clientes",
      titulo: "Criar uma oferta de retorno para a base",
      porque: "Precisa de um motivo para voltar agora.",
      como: "Um próximo passo natural do que a pessoa já comprou, com prazo.",
      quem: "ambos",
      servico: "estrategia",
    });
  }
  if (!validar && (foco === "retencao" || marcadas(r.D7).includes("nenhum"))) {
    add("16", {
      etapa: foco === "retencao" ? 1 : 3,
      grupo: "clientes",
      titulo: "Criar a mensagem de pós-venda e o pedido de indicação",
      porque: "Hoje o cliente não volta nem indica.",
      como: "Uma mensagem 3 dias depois, perguntando do resultado, e outra pedindo uma indicação.",
      quem: "agencia",
      servico: "crm",
      onde: RESPOSTAS_RAPIDAS,
    });
  }

  // ── a melhoria que mais rende, quando nenhuma tarefa de cima cuida dela ──
  const melhor = c.alavancas[0];
  if (melhor?.id === "preco" && melhor.ganho > 0) {
    add("50", {
      etapa: 2,
      grupo: "clientes",
      titulo: `Cobrar ${melhor.para} dos próximos clientes`,
      porque: `É a melhoria que mais rende hoje: cerca de ${reaisBR(melhor.ganho)} a mais de lucro por mês.`,
      como: "Só para cliente novo, sem mexer em quem já paga. Teste com os próximos 10 e compare quantos fecham.",
      quem: "ambos",
      servico: "estrategia",
      onde: VENDAS,
    });
  }
  if (melhor?.id === "permanencia" && melhor.ganho > 0) {
    add("51", {
      etapa: 2,
      grupo: "clientes",
      titulo: "Montar os primeiros 30 dias do cliente novo",
      porque: `Fazer o cliente ficar mais é o que mais rende hoje: cerca de ${reaisBR(melhor.ganho)} a mais de lucro por mês.`,
      como: "Boas-vindas no dia 1, um resultado rápido na primeira semana e uma conversa marcada antes do dia 30.",
      quem: "ambos",
      servico: "estrategia",
      onde: CLIENTES,
    });
  }

  // ── o que falta na casa ──
  if (!validar && r.A3?.naoTem === "quer") {
    add("20", {
      etapa: 3,
      grupo: "base",
      titulo: "Criar o site: uma página com oferta, provas e WhatsApp",
      porque: "Não têm site e querem ter.",
      como: "Uma página só: o que faz, para quem, provas, dúvidas e o botão de contato.",
      quem: "agencia",
      servico: "paginas",
      onde: CAMPANHAS,
    });
  }
  if (!validar && r.A4f?.naoTem === "quer") {
    add("26", {
      etapa: 2,
      grupo: "base",
      titulo: "Criar o Google Meu Negócio e pedir 10 avaliações",
      porque: "Não têm e querem ter. É gratuito e pega quem já está procurando.",
      como: "Fotos reais, horário, serviços e um link curto para o cliente avaliar.",
      quem: "ambos",
      servico: "paginas",
    });
  }
  const canais = validar ? [] : CANAIS.filter(([id]) => r[id]?.naoTem === "quer");
  canais.forEach(([, n, nome]) =>
    add(n, {
      etapa: 3,
      grupo: "base",
      titulo: `Criar o perfil no ${nome}`,
      porque: `Não têm ${nome} e querem ter.`,
      como: "Nome igual ao dos outros canais, descrição com a oferta e link para o WhatsApp.",
      quem: "agencia",
      servico: "social",
    }),
  );
  const [texto, video] = [simNao(r.H3), simNao(r.H4)];
  if (!validar && (texto !== null || video !== null) && !texto && !video) {
    add("27", {
      etapa: 1,
      grupo: "base",
      titulo: "Pedir 5 depoimentos a clientes satisfeitos",
      porque: "Não há prova para mostrar no anúncio nem no site.",
      como: "Pergunte como era antes, o que mudou e se indicaria. Vídeo de celular serve.",
      quem: "cliente",
    });
  }
  const guarda = opcao(r.D6);
  if (!validar && (guarda === "nenhum" || guarda === "planilha")) {
    add("28", {
      etapa: vendaOuAtendimento ? 1 : 2,
      grupo: "vendas",
      titulo: "Colocar todos os contatos no CRM, com etapa e próximo passo",
      porque:
        guarda === "nenhum"
          ? "Hoje os contatos não ficam guardados em lugar nenhum."
          : "Planilha não avisa quem ficou sem retorno.",
      como: "Importe o que existir e combine: contato novo entra no CRM no mesmo dia.",
      quem: "agencia",
      servico: "crm",
      onde: CLIENTES,
    });
  }
  if (r.A6?.naoSei === true || (!respondida(r.A6) && (leads || foco === "escala"))) {
    add("29", {
      etapa: 1,
      grupo: "base",
      titulo: "Pedir logo, fotos e vídeos da empresa",
      porque: "Ainda não há pasta de materiais, e tudo o que se produz depende dela.",
      como: "Uma pasta compartilhada, com fotos reais do lugar, da equipe e do serviço.",
      quem: "cliente",
      onde: PERGUNTAS_INICIAIS,
    });
  }

  // ── medir ──
  const medir = c.faltaMedir.filter((x) => x.pergunta !== "K11" && x.pergunta !== "G6");
  if (medir.length > 0 && !validar) {
    add("45", {
      etapa: 1,
      grupo: "medir",
      titulo:
        `Começar a medir: ${medir.map((x) => x.nome.toLowerCase().replace("mql", "MQL")).join(", ")}`.slice(
          0,
          250,
        ),
      porque: "Sem esses números a conta usa hipótese. Com eles, vira só matemática.",
      como: medir.map((x) => `${x.nome}: ${x.como}`).join("\n"),
      quem: "ambos",
      onde: VENDAS,
    });
  }
  if (c.faltaMedir.some((x) => x.pergunta === "K11" || x.pergunta === "G6")) {
    add("46", {
      etapa: 1,
      grupo: "medir",
      titulo: "Fechar com o cliente a meta por mês e o ticket médio",
      porque: "Sem os dois não dá para dizer quanto falta.",
      como: "Pergunte quanto quer faturar por mês, quantos clientes novos consegue receber e quanto cada um gasta em média.",
      quem: "ambos",
      onde: PERGUNTAS_INICIAIS,
    });
  }
  const numericas = new Set(["K11", "G6", "G0a", "K6", "D3a"]);
  const levantar = paraLevantar(r).filter((p) => !numericas.has(p.id) && p.id !== "A6");
  if (levantar.length > 0) {
    add("47", {
      etapa: 2,
      grupo: "medir",
      titulo: `Levantar com o cliente ${plural(levantar.length, "resposta que faltou", "respostas que faltaram")}`,
      porque: "Foram marcadas como “Não sei” nas perguntas iniciais.",
      como: levantar.map((p) => p.rotulo).join("\n"),
      quem: "ambos",
      onde: PERGUNTAS_INICIAIS,
    });
  }

  // ── as que a pessoa escreveu ──
  for (const t of planoDasRespostas(r).minhas ?? [])
    lista.push({
      id: t.id,
      etapa: 1,
      grupo: "minha",
      titulo: t.titulo,
      porque: "Você colocou no plano desta empresa.",
      como: "",
      quem: "ambos",
      contratada: true,
      etapaDoPlano: t.etapa,
    });

  // ── os projetos da semana ──
  const TITULO: Partial<Record<GrupoDaTarefa, readonly [string, string]>> = {
    oferta: ["Validar a oferta", "Dez conversas ensinam mais do que um mês de anúncio."],
    anuncios: [
      d.tudoRodando
        ? "Renovar os anúncios que já rodam"
        : leads
          ? "Subir a campanha"
          : "Aumentar a campanha",
      "Da oferta ao anúncio no ar, tudo na mesma semana.",
    ],
    parado: ["Chamar quem está parado no CRM", "Já conhecem a empresa e não custam anúncio."],
    conhecidos: ["Chamar conhecidos e pedir indicação", "É a fonte mais barata: custa só tempo."],
    fria: ["Começar a prospecção ativa", "O ticket paga o tempo de abordar um a um."],
    vendas: ["Arrumar a conversa de venda", "Vender mais para quem já chega, sem gastar a mais."],
    conteudo: ["Gravar os vídeos do mês", "Um dia de gravação rende o mês inteiro."],
    clientes: [
      "Cuidar de quem já compra",
      "Cliente que fica e indica vale mais do que cliente novo.",
    ],
    base: ["Colocar o site no ar", "É para onde vai quem procura a empresa."],
  };
  const PRIMEIRO: Record<Foco, readonly GrupoDaTarefa[]> = {
    validar: ["oferta"],
    atendimento: ["vendas", "parado"],
    vendas: ["vendas", "parado"],
    leads: ["anuncios", "parado", "conhecidos", "fria"],
    retencao: ["parado", "clientes"],
    escala: ["anuncios"],
  };
  const escolhido = opcao(r.K30) as GrupoDaTarefa | null;
  const naOrdem = [
    ...new Set([
      ...(escolhido ? [escolhido] : []),
      ...PRIMEIRO[foco],
      ...(Object.keys(TITULO) as GrupoDaTarefa[]),
    ]),
  ];
  const doGrupo = (g: GrupoDaTarefa) => lista.filter((t) => t.grupo === g && !CURTAS.has(t.id));
  // O que o contrato não cobre não pode ser o foco da semana.
  const grupos = naOrdem.filter((g) => TITULO[g] && doGrupo(g).some((t) => t.contratada));

  // Curtas: esta semana. Projetos: um por semana, na ordem; do terceiro em diante, no mês. O preparo que
  // ainda falta empurra tudo uma semana: quem sabe disso é `semana.ts`.
  const semana = (t: TarefaDoCaminho): EtapaDoCaminho => {
    if (CURTAS.has(t.id)) return 1;
    const i = grupos.indexOf(t.grupo);
    if (i < 0) return t.etapa;
    return Math.min(3, 1 + i + (SO_DEPOIS.has(t.id) ? 1 : 0)) as EtapaDoCaminho;
  };
  const cresce = leads || foco === "escala";
  // Responder rápido e ter os acessos vêm antes de tudo; depois, os projetos; por fim, as outras curtas.
  const peso = (t: TarefaDoCaminho) =>
    t.id === "F2.CA.06"
      ? -2
      : t.id === "F2.CA.13" && cresce
        ? -1
        : CURTAS.has(t.id)
          ? 100
          : grupos.includes(t.grupo)
            ? grupos.indexOf(t.grupo)
            : 50;
  return {
    tarefas: lista
      .map((t) => ({ ...t, etapa: semana(t), ...(CURTAS.has(t.id) ? { curta: true } : {}) }))
      .map((t, i) => ({ t, i }))
      .sort((a, b) => a.t.etapa - b.t.etapa || peso(a.t) - peso(b.t) || a.i - b.i)
      .map(({ t }) => t),
    projetos: grupos.map((id) => ({ id, titulo: TITULO[id]![0], porque: TITULO[id]![1] })),
  };
}

/** Uma tarefa do caminho → o que gravar em Tarefas. */
export function tarefaDoCaminhoParaCriar(t: TarefaDoCaminho, inicio: string): TarefaParaCriar {
  return {
    acaoId: t.id,
    titulo: t.titulo,
    descricao: [
      `Caminho da empresa · ${NOME_DO_GRUPO[t.grupo]}`,
      "",
      `Por quê: ${t.porque}`,
      "",
      t.como,
      ...(t.onde ? ["", `Onde fazer: ${t.onde.rotulo}`] : []),
    ].join("\n"),
    prazo: somarDias(inicio, PRAZO_DA_ETAPA[t.etapa]),
    lado: t.quem === "ambos" ? null : t.quem,
    ritmo: null,
  };
}

/** A tarefa já existe e não precisa de outra? A que se repete volta depois de concluída. */
export function jaCriada(
  t: Pick<TarefaDoCaminho, "repete">,
  vinculo: { taskId: string | null; status: string | null } | undefined,
): boolean {
  if (!vinculo?.taskId || vinculo.status === "cancelled") return false;
  return !(t.repete && vinculo.status === "done");
}
