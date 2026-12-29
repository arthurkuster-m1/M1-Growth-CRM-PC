/**
 * A META DA EMPRESA, num lugar só. Funções PURAS. A meta é um faturamento POR MÊS (K11); o prazo não se
 * chuta: sai de quantos clientes novos a empresa consegue receber por mês (K12). Tudo o que fala de meta
 * (Perguntas iniciais, Caminho, Raio-X, Dossiê) lê daqui.
 *
 *  - Cliente que paga TODO MÊS soma: 2 clientes novos por mês × R$ 1.500 chegam a R$ 15 mil em 5 meses.
 *  - Cliente que paga UMA VEZ não soma: o mês vale os clientes novos daquele mês, e se a empresa não
 *    recebe o bastante, a meta não cabe em prazo nenhum. A conta diz isso em vez de prometer um prazo.
 */
import {
  carroChefe,
  respondida,
  ticketDoCarroChefe,
  type RespostaDaFase0,
  type RespostasDaFase0,
} from "./onboarding";

const numero = (r: RespostaDaFase0 | undefined): number | null =>
  respondida(r) && typeof r?.valor === "number" ? r.valor : null;
const positivo = (n: number | null | undefined): number | null => (n && n > 0 ? n : null);
/** Arredonda para cima sem deixar a sobra do ponto flutuante virar um cliente a mais. */
const paraCima = (n: number) => Math.ceil(n - 1e-9) || 0;

export interface MetaDoMes {
  /** Centavos por mês. */
  valor: number | null;
  /**
   * `resposta` = combinada (K11); `antiga` = veio da pergunta de 90 dias (K5), dividida por 3; `suposta` =
   * um chute guardado pela calculadora de antes (X8).
   */
  de: "resposta" | "antiga" | "suposta" | null;
}

export function metaDoMes(r: RespostasDaFase0): MetaDoMes {
  const combinada = positivo(numero(r.K11));
  if (combinada !== null) return { valor: combinada, de: "resposta" };
  const de90 = positivo(numero(r.K5));
  if (de90 !== null) return { valor: Math.round(de90 / 3), de: "antiga" };
  const suposta = positivo(numero(r.X8));
  return suposta !== null ? { valor: suposta, de: "suposta" } : { valor: null, de: null };
}

/** Quantos clientes novos a empresa consegue receber por mês; `null` = sem limite conhecido. */
export const capacidadePorMes = (r: RespostasDaFase0): number | null => positivo(numero(r.K12));

/** O cliente paga todo mês? Vale a resposta (K13); sem ela, a cobrança do carro-chefe; sem ele, a D7. */
export function pagaTodoMes(r: RespostasDaFase0): boolean {
  if (respondida(r.K13)) return r.K13?.valor === "mensal";
  const chefe = carroChefe(r);
  if (chefe && chefe.cobranca !== "sob-consulta") return chefe.cobranca === "mensal";
  return Array.isArray(r.D7?.valor) && r.D7.valor.includes("recorrencia");
}

export interface EntradaDaMeta {
  /** Meta de faturamento por mês, em centavos. */
  meta: number | null;
  ticket: number | null;
  /** O que já fatura por mês, em centavos (só conta para quem cobra todo mês). */
  hoje: number;
  capacidade: number | null;
  mensal: boolean;
}

export interface PlanoDaMeta {
  mensal: boolean;
  capacidade: number | null;
  /** O que falta de faturamento por mês (centavos). */
  falta: number;
  /** Todo mês: quantos clientes a mais, no total. Uma vez: quantos clientes novos em cada mês. */
  clientes: number;
  /** Clientes novos por mês no plano, dentro do que a empresa consegue receber. */
  porMes: number;
  /** Meses até a meta; 0 = já bate; `null` = não cabe em prazo nenhum. */
  meses: number | null;
  /** O faturamento por mês que a capacidade permite (só quando não cabe). */
  teto: number | null;
}

/** `null` sem meta ou sem ticket: não dá para dizer quantos clientes são. */
export function planoDaMeta(e: EntradaDaMeta): PlanoDaMeta | null {
  const meta = positivo(e.meta);
  const ticket = positivo(e.ticket);
  if (meta === null || ticket === null) return null;
  const capacidade = positivo(e.capacidade);
  const falta = Math.max(0, meta - Math.max(0, e.hoje || 0));
  const clientes = paraCima((e.mensal ? falta : meta) / ticket);
  const porMes = capacidade === null ? clientes : Math.min(capacidade, clientes);
  const cabe = e.mensal || porMes >= clientes;
  return {
    mensal: e.mensal,
    capacidade,
    falta,
    clientes,
    porMes,
    meses: !cabe ? null : falta === 0 ? 0 : e.mensal ? paraCima(clientes / porMes) : 1,
    teto: cabe ? null : porMes * ticket,
  };
}

/** Para chegar em tantos meses, quantos clientes novos por mês? Só faz sentido para quem cobra todo mês. */
export const ritmoParaOPrazo = (clientes: number, meses: number): number =>
  Math.max(1, paraCima(clientes / Math.max(1, meses)));

/** "5 meses", "1 mês". */
export const mesesEmTexto = (n: number): string => `${n} ${n === 1 ? "mês" : "meses"}`;

/** O plano da meta em uma frase, para o Raio-X e o Dossiê; `null` sem meta ou ticket. */
export function prazoEmTexto(p: PlanoDaMeta | null): string | null {
  if (!p) return null;
  if (p.meses === 0) return "já bate a meta";
  if (p.meses === null)
    return `não cabe com ${p.capacidade} clientes novos por mês (precisa de ${p.clientes})`;
  return `prazo de ${mesesEmTexto(p.meses)}, com ${p.porMes} ${p.porMes === 1 ? "cliente novo" : "clientes novos"} por mês`;
}

/** Faturamento por mês que a empresa informou: o de hoje (K15) ou a média do ano (K2). */
export const faturamentoInformado = (r: RespostasDaFase0): number | null => {
  const ano = numero(r.K2);
  return numero(r.K15) ?? (ano === null ? null : Math.round(ano / 12));
};

export interface AlvoDoPeriodo {
  /** Custo para trazer um cliente: custo por contato ÷ conversão (e NÃO vezes). Centavos. */
  cacCents: number | null;
  /** Clientes novos por mês. */
  vendasNecessarias: number | null;
  /** Contatos por mês. */
  leadsNecessarios: number | null;
  /** Contatos por mês × custo por contato. Centavos por mês. */
  investimentoNecessarioCents: number | null;
}

/** O alvo de CADA MÊS, só com o que foi respondido: o que falta deixa em `null` o que depende dele. */
export function alvoDoPeriodo(r: RespostasDaFase0): AlvoDoPeriodo {
  const conv = positivo(numero(r.K6));
  const cpl = numero(r.K7);
  const mensal = pagaTodoMes(r);
  const plano = planoDaMeta({
    meta: metaDoMes(r).valor,
    ticket: ticketDoCarroChefe(r),
    hoje: mensal ? (faturamentoInformado(r) ?? 0) : 0,
    capacidade: capacidadePorMes(r),
    mensal,
  });
  const vendas = plano?.porMes ?? null;
  const leads = vendas !== null && conv !== null ? paraCima((100 * vendas) / conv) : null;
  return {
    cacCents: cpl !== null && conv !== null ? Math.round((100 * cpl) / conv) : null,
    vendasNecessarias: vendas,
    leadsNecessarios: leads,
    investimentoNecessarioCents: leads !== null && cpl !== null ? leads * cpl : null,
  };
}
