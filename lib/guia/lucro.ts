/**
 * O LUCRO DE CADA CLIENTE e QUAL ALAVANCA RENDE MAIS. Funções PURAS, em centavos.
 *
 * Um cliente de R$ 1.500 por mês que fica 6 meses, com 70% de margem, deixa R$ 6.300. Se trazer cada um custa
 * R$ 1.000, o dinheiro volta no primeiro mês, e dá para pagar até um terço do lucro (R$ 2.100) por cliente.
 *
 * As alavancas respondem "se eu só puder melhorar uma coisa, qual?": cada uma melhora um passo que cabe na
 * vida real (preço 10%, as outras 20%) e mostra quanto lucro A MAIS por mês isso dá, com o que custa e com o
 * limite de clientes que a empresa consegue receber.
 */
import { mesesEmTexto } from "./meta";

/** Quando ninguém disse quanto o cliente fica, conta um ano: supor "para sempre" daria lucro infinito. */
export const MESES_SEM_RESPOSTA = 12;
/** Pagar até um terço do lucro para trazer o cliente: sobra para entregar o serviço e crescer. */
export const PARTE_DO_LUCRO = 3;

export interface EntradaDoLucro {
  ticket: number | null;
  /** % que sobra de cada venda. */
  margem: number;
  mensal: boolean;
  fica: number | null;
  /** Taxa de entrada paga uma vez, no começo. */
  entrada: number;
  verba: number;
  /** Equipe, ferramentas e agência, por mês, além da verba. */
  comercial: number;
  /** Clientes novos por mês que o plano traz. */
  clientes: number;
}

export interface LucroPorCliente {
  /** Meses que entraram na conta; `supoe` = ninguém disse, vale um ano. */
  meses: number;
  supoe: boolean;
  porMes: number;
  porCliente: number;
  /** Tudo o que se gasta para vender ÷ clientes novos; `null` = falta o gasto ou os clientes. */
  custo: number | null;
  /** O máximo que vale pagar por um cliente. */
  maximo: number;
  /** Meses até o cliente devolver o que custou; 0 = já na entrada; `null` = não devolve. */
  voltaEm: number | null;
  situacao: "sem-custo" | "prejuizo" | "apertado" | "saudavel";
}

export function lucroPorCliente(e: EntradaDoLucro): LucroPorCliente | null {
  if (!e.ticket) return null;
  const sobra = (n: number) => (n * e.margem) / 100;
  const meses = e.mensal ? (e.fica ?? MESES_SEM_RESPOSTA) : 1;
  const porMes = sobra(e.ticket);
  const naEntrada = sobra(e.entrada);
  const porCliente = Math.round(porMes * meses + naEntrada);
  const gasto = e.verba + e.comercial;
  const custo = gasto > 0 && e.clientes > 0 ? Math.round(gasto / e.clientes) : null;
  const volta =
    custo === null || porMes <= 0
      ? null
      : Math.ceil(Math.max(0, custo - naEntrada) / porMes - 1e-9) || 0;
  return {
    meses,
    supoe: e.mensal && e.fica === null,
    porMes: Math.round(porMes),
    porCliente,
    custo,
    maximo: Math.round(porCliente / PARTE_DO_LUCRO),
    voltaEm: volta !== null && volta <= meses ? volta : null,
    situacao:
      custo === null
        ? "sem-custo"
        : custo >= porCliente
          ? "prejuizo"
          : custo * PARTE_DO_LUCRO > porCliente
            ? "apertado"
            : "saudavel",
  };
}

export function voltaEmTexto(l: LucroPorCliente, mensal: boolean): string {
  if (l.custo === null) return "Falta o custo";
  if (l.voltaEm === null) return "Não volta";
  if (l.voltaEm === 0) return "Na entrada";
  return mensal ? `Em ${mesesEmTexto(l.voltaEm)}` : "Na venda";
}

// ─── as alavancas ─────────────────────────────────────────────────────────────────────────────

export type IdDaAlavanca =
  "preco" | "permanencia" | "conversao" | "contatos" | "resposta" | "faltas" | "parados" | "espaco";

export interface EntradaDasAlavancas {
  ticket: number;
  margem: number;
  mensal: boolean;
  meses: number;
  /** Ninguém disse quanto o cliente fica: não há o que comparar na permanência. */
  semMeses: boolean;
  /** Clientes novos por mês: os de hoje ou, para quem ainda não vende, os do plano. */
  novos: number;
  capacidade: number | null;
  contatos: number;
  /** % dos contatos que compram. */
  conversao: number;
  custoPorContato: number;
  /** % das conversas respondidas e das reuniões em que a pessoa apareceu; `null` = o CRM não mede. */
  resposta: number | null;
  comparecimento: number | null;
  /** Que parte (0 a 1) dos contatos escreve, e que parte das vendas passa pela agenda. */
  escrevem: number;
  passamPelaAgenda: number;
  /** Clientes que voltariam se todos os parados fossem chamados. */
  parados: number;
}

export interface Alavanca {
  id: IdDaAlavanca;
  nome: string;
  de: string;
  para: string;
  /** Lucro A MAIS por mês, quando o ritmo novo se estabiliza. Centavos. */
  ganho: number;
  nota: string | null;
}

/** Aonde a agência quer levar a resposta e o comparecimento. São metas de trabalho, não dado de mercado. */
export const META_DE_RESPOSTA = 95;
export const META_DE_COMPARECIMENTO = 75;
/** Em quantos meses se chama a base parada inteira. */
export const MESES_DA_REPESCAGEM = 3;

const numeroBR = (n: number, casas = 1) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const reais = (cents: number) => `R$ ${numeroBR(Math.round(cents / 100), 0)}`;

export function alavancas(e: EntradaDasAlavancas): Alavanca[] {
  if (e.novos <= 0 || e.ticket <= 0 || e.margem <= 0) return [];
  const doCliente = (e.ticket * e.meses * e.margem) / 100;
  const cabem = e.capacidade === null ? Infinity : Math.max(0, e.capacidade - e.novos);
  const lista: Alavanca[] = [];
  const add = (
    id: IdDaAlavanca,
    nome: string,
    de: string,
    para: string,
    ganho: number,
    nota: string | null = null,
  ) => lista.push({ id, nome, de, para, ganho: Math.round(ganho), nota });
  /** Mais clientes só valem até onde a empresa consegue receber. */
  const comMais = (mais: number) => ({
    entram: Math.min(mais, cabem),
    nota:
      cabem <= 0 ? "Já entram todos os que cabem" : mais > cabem ? "Limitado pelo espaço" : null,
  });

  add(
    "preco",
    "Cobrar 10% a mais",
    reais(e.ticket),
    reais(e.ticket * 1.1),
    0.1 * e.novos * e.meses * e.ticket,
    "O aumento vira lucro inteiro",
  );
  if (e.mensal && !e.semMeses)
    add(
      "permanencia",
      "Fazer o cliente ficar mais",
      mesesEmTexto(e.meses),
      `${numeroBR(e.meses * 1.2)} meses`,
      0.2 * e.novos * doCliente,
    );
  const vinte = comMais(0.2 * e.novos);
  add(
    "conversao",
    "Fechar mais dos que chegam",
    `${numeroBR(e.conversao)}%`,
    `${numeroBR(Math.min(100, e.conversao * 1.2))}%`,
    e.conversao >= 100 ? 0 : vinte.entram * doCliente,
    vinte.nota,
  );
  if (e.contatos > 0)
    add(
      "contatos",
      "Trazer mais contatos",
      numeroBR(e.contatos, 0),
      numeroBR(e.contatos * 1.2, 0),
      vinte.entram * doCliente - 0.2 * e.contatos * e.custoPorContato,
      vinte.nota ?? "Já descontado o anúncio",
    );
  const ate = (
    id: "resposta" | "faltas",
    nome: string,
    taxa: number | null,
    meta: number,
    parte: number,
  ) => {
    if (taxa === null || taxa <= 0 || taxa >= meta || parte <= 0) return;
    const x = comMais(e.novos * parte * (meta / taxa - 1));
    add(id, nome, `${numeroBR(taxa, 0)}%`, `${meta}%`, x.entram * doCliente, x.nota);
  };
  ate("resposta", "Responder quem chama", e.resposta, META_DE_RESPOSTA, e.escrevem);
  ate("faltas", "Reduzir as faltas", e.comparecimento, META_DE_COMPARECIMENTO, e.passamPelaAgenda);
  if (e.parados > 0) {
    const x = comMais(e.parados / MESES_DA_REPESCAGEM);
    add(
      "parados",
      "Chamar quem está parado",
      "0",
      `${numeroBR(x.entram)} por mês`,
      x.entram * doCliente,
      x.nota ?? `Por ${mesesEmTexto(MESES_DA_REPESCAGEM)}, até acabar a lista`,
    );
  }
  if (e.capacidade !== null && cabem <= 0)
    add(
      "espaco",
      "Abrir espaço para mais clientes",
      `${numeroBR(e.capacidade, 0)} por mês`,
      `${numeroBR(e.capacidade * 1.2)} por mês`,
      0.2 * e.capacidade * doCliente,
      "Se houver contato para preencher",
    );
  return lista
    .map((x, i) => ({ x, i }))
    .sort((a, b) => b.x.ganho - a.x.ganho || a.i - b.i)
    .map(({ x }) => x);
}
