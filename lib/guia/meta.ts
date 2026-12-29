/**
 * A META DA EMPRESA, num lugar só. Funções PURAS. A meta é um faturamento POR MÊS (K11); o prazo não se
 * chuta: sai de quantos clientes novos a empresa consegue receber por mês (K12). Tudo o que fala de meta
 * (Perguntas iniciais, Caminho, Raio-X, Dossiê) lê daqui.
 *
 *  - Cliente que paga TODO MÊS soma: 2 clientes novos por mês × R$ 1.500 chegam a R$ 15 mil em 5 meses.
 *  - …mas ele também SAI (K16): ficando 6 meses, quem entrou no mês 1 sai no 7 e precisa ser reposto. Por
 *    isso o ritmo tem um teto: clientes novos por mês × meses que ficam. Abaixo da meta, ela não se sustenta.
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

/** Quantos meses o cliente fica pagando; `null` = ninguém disse, e a conta supõe que ninguém sai. */
export const mesesQueFica = (r: RespostasDaFase0): number | null => positivo(numero(r.K16));

export interface EntradaDaMeta {
  /** Meta de faturamento por mês, em centavos. */
  meta: number | null;
  ticket: number | null;
  /** O que já fatura por mês, em centavos (só conta para quem cobra todo mês). */
  hoje: number;
  capacidade: number | null;
  mensal: boolean;
  /** Meses que o cliente fica (só para quem cobra todo mês); `null` = ninguém sai. */
  fica?: number | null;
}

export interface PlanoDaMeta {
  mensal: boolean;
  capacidade: number | null;
  /** Meses que o cliente fica: 1 para quem compra uma vez; `null` = sem saída na conta. */
  fica: number | null;
  /** O que falta de faturamento por mês (centavos). */
  falta: number;
  /** Quantos clientes pagando ao mesmo tempo a meta pede. */
  ativos: number;
  /** Todo mês: quantos clientes novos até chegar na meta. Uma vez: quantos em cada mês. */
  clientes: number;
  /** Clientes novos por mês até a meta, dentro do que a empresa consegue receber. */
  porMes: number;
  /** Depois da meta: clientes novos por mês, em média, só para repor quem sai. 0 = ninguém sai. */
  repor: number;
  /** Meses até a meta; 0 = já bate; `null` = não se sustenta em prazo nenhum. */
  meses: number | null;
  /** O máximo de faturamento por mês que esse ritmo sustenta (só quando não alcança a meta). */
  teto: number | null;
}

type Entrada = Required<EntradaDaMeta> & { meta: number; ticket: number };
const inteiro = (n: number | null | undefined) => {
  const x = positivo(n);
  return x === null || !Number.isFinite(x) ? null : Math.max(1, Math.round(x));
};
const limpar = (e: EntradaDaMeta): Entrada | null => {
  const [meta, ticket] = [positivo(e.meta), positivo(e.ticket)];
  if (meta === null || ticket === null || !Number.isFinite(meta + ticket)) return null;
  const capacidade = positivo(e.capacidade);
  return {
    meta,
    ticket,
    hoje: e.mensal && e.hoje > 0 ? e.hoje : 0,
    capacidade: capacidade !== null && Number.isFinite(capacidade) ? capacidade : null,
    mensal: e.mensal,
    fica: e.mensal ? inteiro(e.fica) : 1,
  };
};

/** Dos clientes de hoje, quantos já saíram no mês `m`: ninguém sabe a data de cada um, então saem aos poucos. */
const sairamDeHoje = (e: Entrada, m: number): number => {
  if (e.fica === null || e.hoje === 0) return 0;
  const tinha = e.hoje / e.ticket;
  return m >= e.fica ? Math.max(1, Math.round(tinha)) : Math.round((tinha * m) / e.fica);
};
const sobraDeHoje = (e: Entrada, m: number): number =>
  e.fica === null ? e.hoje : m >= e.fica ? 0 : Math.max(0, e.hoje - sairamDeHoje(e, m) * e.ticket);

/** Com tantos clientes novos por mês, em quanto tempo chega, ou em quanto para. */
function ritmo(e: Entrada, porMes: number): { meses: number | null; teto: number | null } {
  const chegou = e.hoje >= e.meta;
  if (e.fica === null) {
    if (chegou) return { meses: 0, teto: null };
    if (porMes <= 0) return { meses: null, teto: e.hoje };
    return { meses: paraCima((e.meta - e.hoje) / e.ticket / porMes), teto: null };
  }
  // Entra sempre a mesma quantia e cada um fica `fica` meses: a carteira para de crescer aí.
  const maximo = Math.round(porMes * e.fica * e.ticket);
  const teto = maximo >= e.meta - 0.5 ? null : maximo;
  if (chegou) return { meses: 0, teto };
  if (teto !== null) return { meses: null, teto };
  let m = 1;
  while (m < e.fica && sobraDeHoje(e, m) + porMes * m * e.ticket < e.meta - 0.5) m += 1;
  return { meses: m, teto: null };
}

/** `null` sem meta ou sem ticket: não dá para dizer quantos clientes são. */
export function planoDaMeta(entrada: EntradaDaMeta): PlanoDaMeta | null {
  const e = limpar(entrada);
  if (!e) return null;
  const falta = Math.max(0, e.meta - e.hoje);
  const ativos = paraCima(e.meta / e.ticket);
  const repor = e.fica === null ? 0 : ativos / e.fica;
  // Num mês só, o que a meta pediria de uma vez; depois dela, só repor quem sai.
  const deUmaVez =
    falta === 0 ? paraCima(repor) : Math.max(1, paraCima((e.meta - sobraDeHoje(e, 1)) / e.ticket));
  const porMes = e.capacidade === null ? deUmaVez : Math.min(e.capacidade, deUmaVez);
  const { meses, teto } = ritmo(e, porMes);
  const clientes =
    !e.mensal || meses === null
      ? ativos
      : meses === 0
        ? 0
        : paraCima((e.meta - sobraDeHoje(e, meses)) / e.ticket);
  return {
    mensal: e.mensal,
    capacidade: e.capacidade,
    fica: e.fica,
    falta,
    ativos,
    clientes,
    porMes,
    repor,
    meses,
    teto,
  };
}

/** O mesmo plano, com um ritmo qualquer de clientes novos (o que as fontes de contato trazem). */
export function ritmoDaMeta(
  entrada: EntradaDaMeta,
  porMes: number,
): { meses: number | null; teto: number | null } {
  const e = limpar(entrada);
  return e ? ritmo(e, Math.max(0, porMes)) : { meses: null, teto: null };
}

/** Para chegar em tantos meses, e a meta se sustentar, quantos clientes novos por mês? */
export function ritmoParaOPrazo(entrada: EntradaDaMeta, meses: number): number | null {
  const e = limpar(entrada);
  if (!e) return null;
  const m = Math.min(Math.max(1, Math.round(meses)), e.fica ?? Infinity);
  const chegar = paraCima((e.meta - sobraDeHoje(e, m)) / e.ticket / m);
  const manter = e.fica === null ? 0 : paraCima(paraCima(e.meta / e.ticket) / e.fica);
  return Math.max(1, chegar, manter);
}

export interface MesDaMeta {
  mes: number;
  entram: number;
  saem: number;
  ativos: number;
  /** Centavos. */
  faturamento: number;
}

/**
 * Mês a mês: entram os que cabem até a meta, saem os que completaram o tempo, e quem sai é reposto no
 * mesmo mês. Quem entra no mês 1 e fica 6 meses paga do mês 1 ao 6, e sai no 7.
 */
export function mesAMes(entrada: EntradaDaMeta, quantos = 12): MesDaMeta[] {
  const e = limpar(entrada);
  if (!e) return [];
  const entradas: number[] = [];
  const lista: MesDaMeta[] = [];
  for (let mes = 1; mes <= quantos; mes += 1) {
    const doGrupo = e.fica === null ? 0 : (entradas[mes - 1 - e.fica] ?? 0);
    const saem = doGrupo + sairamDeHoje(e, mes) - sairamDeHoje(e, mes - 1);
    const novos = entradas.slice(e.fica === null ? 0 : Math.max(0, mes - e.fica));
    const ficam = sobraDeHoje(e, mes) + novos.reduce((a, b) => a + b, 0) * e.ticket;
    const precisa = Math.max(0, paraCima((e.meta - ficam) / e.ticket));
    const entram = e.capacidade === null ? precisa : Math.min(e.capacidade, precisa);
    entradas.push(entram);
    const faturamento = ficam + entram * e.ticket;
    lista.push({ mes, entram, saem, ativos: Math.round(faturamento / e.ticket), faturamento });
  }
  return lista;
}

/** "5 meses", "1 mês". */
export const mesesEmTexto = (n: number): string => `${n} ${n === 1 ? "mês" : "meses"}`;

const novosEmTexto = (n: number) => `${n} ${n === 1 ? "cliente novo" : "clientes novos"} por mês`;

/** O plano da meta em uma frase, para o Raio-X e o Dossiê; `null` sem meta ou ticket. */
export function prazoEmTexto(p: PlanoDaMeta | null): string | null {
  if (!p) return null;
  if (p.meses === null)
    return p.mensal
      ? `não se sustenta com ${novosEmTexto(p.porMes)} ficando ${mesesEmTexto(p.fica!)} (precisa de ${p.ativos} ativos)`
      : `não cabe com ${novosEmTexto(p.porMes)} (precisa de ${p.clientes})`;
  if (p.meses === 0) return "já bate a meta";
  const saida = p.mensal && p.fica !== null ? `, cada um ficando ${mesesEmTexto(p.fica)}` : "";
  return `prazo de ${mesesEmTexto(p.meses)}, com ${novosEmTexto(p.porMes)}${saida}`;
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

/** O que a meta oficial combinou no lugar do número de hoje (K18 a K21); `null` = segue o de hoje. */
export const alvosCombinados = (r: RespostasDaFase0) => ({
  ticket: positivo(numero(r.K18)),
  mql: positivo(numero(r.K19)),
  fechamento: positivo(numero(r.K20)),
  custo: positivo(numero(r.K21)),
});

/** O alvo de CADA MÊS, só com o que foi respondido: o que falta deixa em `null` o que depende dele. */
export function alvoDoPeriodo(r: RespostasDaFase0): AlvoDoPeriodo {
  const alvo = alvosCombinados(r);
  const conv =
    alvo.mql !== null && alvo.fechamento !== null
      ? (alvo.mql * alvo.fechamento) / 100
      : positivo(numero(r.K6));
  const cpl = alvo.custo ?? numero(r.K7);
  const mensal = pagaTodoMes(r);
  const plano = planoDaMeta({
    meta: metaDoMes(r).valor,
    ticket: alvo.ticket ?? ticketDoCarroChefe(r),
    hoje: mensal ? (faturamentoInformado(r) ?? 0) : 0,
    capacidade: capacidadePorMes(r),
    mensal,
    fica: mesesQueFica(r),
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
