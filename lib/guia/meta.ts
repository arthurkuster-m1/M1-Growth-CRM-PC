/**
 * A META DA EMPRESA, num lugar só. Funções PURAS. A meta é um faturamento POR MÊS (K11); o prazo não se
 * chuta: sai de quantos clientes novos a empresa consegue receber por mês (K12). Tudo o que fala de meta
 * (Perguntas iniciais, Caminho, Raio-X, Dossiê) lê daqui.
 *
 *  - Cliente que paga TODO MÊS soma: 2 clientes novos por mês × R$ 1.500 chegam a R$ 15 mil em 5 meses.
 *  - …mas ele também SAI (K16): ficando 6 meses, quem entrou no mês 1 sai no 7 e precisa ser reposto. Por
 *    isso o ritmo tem um teto: clientes novos por mês × meses que ficam. Abaixo da meta, ela não se sustenta.
 *  - A venda não sai no dia em que o contato chega (D5, K28): quem demora 1 mês para fechar só vende em
 *    fevereiro o que captou em janeiro. Nos primeiros meses entram só os clientes de sempre; o ritmo novo
 *    começa depois do tempo de venda, e o prazo já conta com isso.
 *  - Cliente que paga UMA VEZ não soma: o mês vale os clientes novos daquele mês, e se a empresa não
 *    recebe o bastante, a meta não cabe em prazo nenhum. A conta diz isso em vez de prometer um prazo.
 */
import {
  carroChefe,
  pagaTodoMes,
  respondida,
  ticketMedio,
  type RespostaDaFase0,
  type RespostasDaFase0,
} from "./onboarding";

export { pagaTodoMes };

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

/** Quantos meses o cliente fica pagando; `null` = ninguém disse, e a conta supõe que ninguém sai. */
export const mesesQueFica = (r: RespostasDaFase0): number | null => positivo(numero(r.K16));

/** Quantos dias cada resposta da D5 costuma valer, até a empresa medir o dela. */
const DIAS_DA_D5: Readonly<Record<string, number>> = { dia: 0, dias: 7, semanas: 21, meses: 60 };

/** Dias do primeiro contato até fechar: o número da conta (K28) ou o que a D5 diz. `null` = ninguém disse. */
export function diasAteFechar(r: RespostasDaFase0): number | null {
  const dito = numero(r.K28);
  if (dito !== null) return dito;
  return respondida(r.D5) ? (DIAS_DA_D5[String(r.D5?.valor)] ?? null) : null;
}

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
  /** Meses entre captar o contato e fechar a venda: o ritmo novo só aparece depois deles. */
  atraso?: number;
  /** Clientes novos por mês que já entram hoje, e seguem entrando durante o atraso. */
  jaEntram?: number;
}

/** Do primeiro contato até fechar, em meses cheios: até duas semanas, a venda ainda cai no mesmo mês. */
export const atrasoEmMeses = (dias: number | null): number =>
  dias === null || dias <= 0 ? 0 : Math.round(dias / 30);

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
    atraso: Math.max(0, Math.round(e.atraso ?? 0)),
    jaEntram: Math.max(0, Math.round(e.jaEntram ?? 0)),
  };
};

/** Quantos dos que entraram desde o mês 1 ainda pagam no mês `m`: no atraso, só entram os de sempre. */
function novosAtivos(e: Entrada, porMes: number, m: number): number {
  const desde = e.fica === null ? 1 : Math.max(1, m - e.fica + 1);
  const noAtraso = Math.max(0, Math.min(m, e.atraso) - desde + 1);
  return noAtraso * Math.min(e.jaEntram, porMes) + (m - desde + 1 - noAtraso) * porMes;
}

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
    const pedem = (e.meta - e.hoje) / e.ticket;
    const noAtraso = e.atraso * Math.min(e.jaEntram, porMes);
    if (noAtraso >= pedem - 1e-9)
      return { meses: paraCima(pedem / Math.min(e.jaEntram, porMes)), teto: null };
    return { meses: e.atraso + paraCima((pedem - noAtraso) / porMes), teto: null };
  }
  // Entra sempre a mesma quantia e cada um fica `fica` meses: a carteira para de crescer aí.
  const maximo = Math.round(porMes * e.fica * e.ticket);
  const teto = maximo >= e.meta - 0.5 ? null : maximo;
  if (chegou) return { meses: 0, teto };
  if (teto !== null) return { meses: null, teto };
  const fim = e.fica + e.atraso;
  let m = 1;
  while (m < fim && sobraDeHoje(e, m) + novosAtivos(e, porMes, m) * e.ticket < e.meta - 0.5) m += 1;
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
  const m = Math.min(Math.max(1, Math.round(meses)), (e.fica ?? Infinity) + e.atraso);
  const pedem = (e.meta - sobraDeHoje(e, m)) / e.ticket;
  // Prazo menor que o tempo de venda não existe: vale o mais rápido possível.
  const desde = e.fica === null ? 1 : Math.max(1, m - e.fica + 1);
  const depois = Math.max(1, m - Math.max(e.atraso, desde - 1));
  const noAtraso = Math.max(0, m - desde + 1 - depois);
  const comOsDeSempre = paraCima((pedem - noAtraso * e.jaEntram) / depois);
  const chegar = comOsDeSempre < e.jaEntram ? paraCima(pedem / (depois + noAtraso)) : comOsDeSempre;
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
    const cabem = e.capacidade ?? Infinity;
    // Até o tempo de venda passar, só fecham os que já fechavam.
    const entram = Math.min(precisa, mes <= e.atraso ? Math.min(cabem, e.jaEntram) : cabem);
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
  /** Contatos por mês, se todos viessem de anúncio. */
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

export type IdDaFonte = "anuncios" | "conhecidos" | "conteudo" | "fria";
/**
 * Um contato não vale o mesmo em toda fonte: de 100 que chegam por ela, quantos são MQL (%). São pontos de
 * partida da experiência da agência, não dado de mercado, e se mudam na conta da meta. Anúncio com formulário
 * que qualifica chega perto de 100; quem é abordado a frio quase sempre ainda precisa ser aquecido.
 */
export const QUALIDADE_DAS_FONTES: Readonly<Record<IdDaFonte, number>> = {
  anuncios: 50,
  conhecidos: 30,
  conteudo: 70,
  fria: 10,
};
export const PERGUNTA_DA_QUALIDADE = {
  anuncios: "K31",
  conhecidos: "K32",
  conteudo: "K33",
  fria: "K34",
} as const;
/** O custo por mês das fontes sem verba de anúncio; vazio = de graça. */
export const PERGUNTA_DO_CUSTO = { conhecidos: "K35", conteudo: "K36", fria: "K37" } as const;

export const qualidadeDaFonte = (r: RespostasDaFase0, id: IdDaFonte): number =>
  Math.min(100, positivo(numero(r[PERGUNTA_DA_QUALIDADE[id]])) ?? QUALIDADE_DAS_FONTES[id]);

/** O plano da meta só com o que foi respondido (sem o CRM), para o Raio-X e o alvo do mês. */
export function planoDasRespostas(r: RespostasDaFase0): PlanoDaMeta | null {
  const mensal = pagaTodoMes(r);
  const vendas = [r.G0a, r.G0b, r.G0c].map(numero).filter((v): v is number => v !== null);
  return planoDaMeta({
    meta: metaDoMes(r).valor,
    ticket: alvosCombinados(r).ticket ?? ticketMedio(r),
    hoje: mensal ? (faturamentoInformado(r) ?? 0) : 0,
    capacidade: capacidadePorMes(r),
    mensal,
    fica: mesesQueFica(r),
    atraso: atrasoEmMeses(diasAteFechar(r)),
    jaEntram:
      vendas.length > 0
        ? vendas.reduce((a, b) => a + b, 0) / vendas.length
        : (carroChefe(r)?.vendasMes ?? 0),
  });
}

/** O alvo de CADA MÊS, só com o que foi respondido: o que falta deixa em `null` o que depende dele. */
export function alvoDoPeriodo(r: RespostasDaFase0): AlvoDoPeriodo {
  const alvo = alvosCombinados(r);
  const conv =
    alvo.fechamento !== null
      ? (qualidadeDaFonte(r, "anuncios") * alvo.fechamento) / 100
      : positivo(numero(r.K6));
  const cpl = alvo.custo ?? numero(r.K7);
  const plano = planoDasRespostas(r);
  const vendas = plano?.porMes ?? null;
  const leads = vendas !== null && conv !== null ? paraCima((100 * vendas) / conv) : null;
  return {
    cacCents: cpl !== null && conv !== null ? Math.round((100 * cpl) / conv) : null,
    vendasNecessarias: vendas,
    leadsNecessarios: leads,
    investimentoNecessarioCents: leads !== null && cpl !== null ? leads * cpl : null,
  };
}
