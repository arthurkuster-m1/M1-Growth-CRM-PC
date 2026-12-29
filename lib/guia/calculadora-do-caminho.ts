/**
 * A CALCULADORA DO CAMINHO: contatos × conversão × ticket, com números de verdade ou supostos. Funções
 * PURAS. Empresa que ainda não vende (zero contato, zero faturamento) também simula: a calculadora abre
 * no cenário que bate a meta ou, sem meta, num exemplo, e o que a pessoa gostar vai para o plano como
 * hipótese, sem nunca passar por cima do que a empresa informou.
 */
import { ehReal, reaisBR, type Caminho } from "./caminho";

export interface Cenario {
  /** Contatos por mês que não vêm da verba nova. */
  contatos: number;
  /** Verba nova em anúncio, por mês (centavos). */
  verba: number;
  /** Centavos por contato de anúncio. */
  custo: number;
  /** % dos contatos que viram venda. */
  conversao: number;
  /** Centavos. */
  ticket: number;
  /** Meta de faturamento por mês (centavos); `null` = sem meta. */
  meta: number | null;
}

/** O ticket de partida de quem ainda não tem um: é só um exemplo, e a tela diz isso. */
export const TICKET_DE_EXEMPLO = 30_000;
const CONTATOS_DE_EXEMPLO = 20;

export interface ResultadoDoCenario {
  contatosDeAnuncio: number;
  contatos: number;
  vendas: number;
  receitaCents: number;
  /** Quanto custa em anúncio cada venda; `null` se ninguém compra ou não há verba. */
  custoPorVenda: number | null;
  /** 0 a 100 ou mais; `null` sem meta. */
  pctDaMeta: number | null;
  /** O que falta para a meta, só com mais anúncio; `null` se já bate ou se não dá para calcular. */
  paraAMeta: { contatos: number; verba: number } | null;
}

const seguro = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const para50 = (cents: number) => Math.ceil(cents / 5_000) * 5_000;

export function resultadoDoCenario(c: Cenario): ResultadoDoCenario {
  const custo = seguro(c.custo);
  const conversao = Math.min(100, seguro(c.conversao));
  const ticket = seguro(c.ticket);
  const contatosDeAnuncio = custo > 0 ? Math.floor(seguro(c.verba) / custo) : 0;
  const contatos = Math.round(seguro(c.contatos)) + contatosDeAnuncio;
  const vendas = (contatos * conversao) / 100;
  const receitaCents = Math.round(vendas * ticket);
  const meta = seguro(c.meta ?? 0) || null;
  let paraAMeta: ResultadoDoCenario["paraAMeta"] = null;
  if (meta !== null && receitaCents < meta && conversao > 0 && ticket > 0) {
    const faltam = Math.ceil((100 * meta) / ticket / conversao - 1e-9) - contatos;
    // A sobra da verba que não chegou a comprar um contato inteiro não conta.
    const verba = para50((contatosDeAnuncio + faltam) * custo);
    if (faltam > 0) paraAMeta = { contatos: faltam, verba };
  }
  return {
    contatosDeAnuncio,
    contatos,
    vendas,
    receitaCents,
    custoPorVenda:
      contatosDeAnuncio > 0 && conversao > 0 ? Math.round((100 * custo) / conversao) : null,
    pctDaMeta: meta === null ? null : Math.round((100 * receitaCents) / meta),
    paraAMeta,
  };
}

export type IdDoCenario = "hoje" | "plano" | "meta" | "exemplo";
export interface CenarioPronto {
  id: IdDoCenario;
  nome: string;
  valores: Cenario;
}

/** De onde a pessoa pode partir, e em qual a calculadora abre: sempre num que venda alguma coisa. */
export function cenariosDoCaminho(c: Caminho): { lista: CenarioPronto[]; inicial: Cenario } {
  const n = c.numeros;
  const vendas = n.vendas.valor;
  const ticket = n.ticket.valor ?? TICKET_DE_EXEMPLO;
  const meta = n.metaMes.valor;
  const custo = c.custoUsadoCents;

  // O mês de hoje, do jeito que as três contas batem: contatos × conversão = vendas.
  const suposta = n.conversao.valor || c.conversaoUsada;
  const contatosHoje =
    (vendas ? n.contatos.valor || Math.round((100 * vendas) / suposta) : n.contatos.valor) ?? 0;
  const bate = vendas === null || Math.abs((contatosHoje * suposta) / 100 - vendas) <= 0.5;
  const conversaoHoje =
    contatosHoje > 0 && vendas !== null && !bate
      ? Math.min(100, Math.round((1000 * vendas) / contatosHoje) / 10)
      : suposta;
  const base = { custo, ticket, meta };
  const hoje: Cenario = { ...base, contatos: contatosHoje, verba: 0, conversao: conversaoHoje };

  const daAbordagem = c.fontes
    .filter((f) => f.id === "conhecidos" || f.id === "fria")
    .reduce((a, f) => a + (f.contatos ?? 0), 0);
  const deAnuncio = c.fontes.find((f) => f.id === "anuncios")?.contatos ?? 0;
  const plano: Cenario = {
    ...base,
    contatos: contatosHoje + daAbordagem,
    verba: deAnuncio > 0 ? c.verbaNovaCents : 0,
    conversao: Math.max(c.conversaoUsada, conversaoHoje),
  };

  const rPlano = resultadoDoCenario(plano);
  const comVendas = rPlano.vendas > 0;
  const lista: CenarioPronto[] = [];
  if (vendas) lista.push({ id: "hoje", nome: "Como está hoje", valores: hoje });
  if (comVendas) lista.push({ id: "plano", nome: "Com o plano", valores: plano });
  if (rPlano.paraAMeta)
    lista.push({
      id: "meta",
      nome: "Para bater a meta",
      valores: { ...plano, verba: rPlano.paraAMeta.verba },
    });
  if (!comVendas && meta === null)
    lista.push({
      id: "exemplo",
      nome: "Um exemplo",
      valores: {
        ...plano,
        contatos: Math.max(plano.contatos, CONTATOS_DE_EXEMPLO),
        verba: Math.max(n.verba.valor ?? 0, 100_000),
      },
    });
  const inicial = lista.find((x) => x.id === "plano") ?? lista.find((x) => x.id !== "hoje");
  return { lista, inicial: (inicial ?? lista[0])?.valores ?? plano };
}

export interface ParaOPlano {
  /** O id da pergunta (K9) ou da hipótese (X3, X4, X7, X8) e o valor a gravar. */
  valores: Record<string, number>;
  /** Em palavras, para o botão dizer o que vai mudar. */
  textos: string[];
}

/**
 * O que a simulação leva para o plano. A verba é uma decisão e sempre pode mudar; ticket, meta, conversão
 * e custo só entram, como HIPÓTESE, enquanto a empresa não tem o número de verdade.
 */
export function paraOPlano(c: Caminho, v: Cenario): ParaOPlano {
  const n = c.numeros;
  const valores: Record<string, number> = {};
  const textos: string[] = [];
  const por = (id: string, valor: number, atual: number | null, texto: string) => {
    if (!(valor > 0) || valor === atual) return;
    valores[id] = valor;
    textos.push(texto);
  };
  if (v.verba > 0)
    por(
      "K9",
      v.verba + c.gastoAtualCents,
      n.verba.valor,
      `verba de ${reaisBR(v.verba + c.gastoAtualCents)}`,
    );
  if (!ehReal(n.ticket)) por("X7", v.ticket, n.ticket.valor, `ticket de ${reaisBR(v.ticket)}`);
  if (!ehReal(n.metaMes) && v.meta !== null)
    por("X8", v.meta, n.metaMes.valor, `meta de ${reaisBR(v.meta)} por mês`);
  // Quando o foco é vender melhor, a conta usa a conversão BOA (X2); senão, a suposta (X3).
  const mira = c.foco === "vendas" || c.foco === "atendimento";
  if (mira || !n.conversao.valor)
    por(
      mira ? "X2" : "X3",
      v.conversao,
      c.conversaoUsada,
      `conversão de ${v.conversao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
    );
  if (!ehReal(n.custoPorContato))
    por("X4", v.custo, c.custoUsadoCents, `${reaisBR(v.custo)} por contato`);
  return { valores, textos };
}
