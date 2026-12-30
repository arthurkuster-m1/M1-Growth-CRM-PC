import { z } from "zod";

import {
  investimentoLiquido,
  type CampanhaDeDemanda,
  type CanalDaCampanha,
} from "@/lib/marketing/campanhas";

/**
 * O RESUMO DA CAMPANHA (C2): a planilha de gestão do Arthur dentro do app. Tudo puro — recebe a
 * campanha e os dias e devolve os números (período, metas, pace de gastos, funil) e os alertas.
 * As fórmulas são as da planilha, conferidas com o print (docs/PLANO-CAMPANHAS-M1.md §3).
 */

export interface DiaDaCampanha {
  id?: string;
  day: string;
  impressions: number;
  reach: number;
  link_clicks: number;
  lp_views: number;
  leads: number;
  spend: number;
  extras: Record<string, number>;
  source: string;
}

export const COLUNAS_DO_DIA =
  "id, day, impressions, reach, link_clicks, lp_views, leads, spend, extras, source";

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const contagem = z.number().int().min(0).max(2e9);

export const diaSchema = z.object({
  day: dia,
  impressions: contagem.default(0),
  reach: contagem.default(0),
  link_clicks: contagem.default(0),
  lp_views: contagem.default(0),
  leads: contagem.default(0),
  spend: z.number().finite().min(0).max(1e10).default(0),
  extras: z
    .record(z.string().regex(/^[a-z_]{1,40}$/), z.number().finite().min(0).max(1e10))
    .default({}),
});

export const MAXIMO_DE_DIAS_POR_ENVIO = 400;
export const gravarDiasSchema = z.object({
  dias: z.array(diaSchema).min(1).max(MAXIMO_DE_DIAS_POR_ENVIO),
  source: z.enum(["manual", "csv"]).default("manual"),
});

/** A linha do banco (numeric chega como texto) como `DiaDaCampanha`. */
export function diaDaLinha(l: Record<string, unknown>): DiaDaCampanha {
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const extras: Record<string, number> = {};
  if (l.extras && typeof l.extras === "object" && !Array.isArray(l.extras)) {
    for (const [k, v] of Object.entries(l.extras as Record<string, unknown>)) {
      if (Number.isFinite(Number(v))) extras[k] = Number(v);
    }
  }
  return {
    id: typeof l.id === "string" ? l.id : undefined,
    day: String(l.day),
    impressions: n(l.impressions),
    reach: n(l.reach),
    link_clicks: n(l.link_clicks),
    lp_views: n(l.lp_views),
    leads: n(l.leads),
    spend: n(l.spend),
    extras,
    source: typeof l.source === "string" ? l.source : "manual",
  };
}

// ---------------------------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------------------------

const MS_DO_DIA = 86_400_000;
const emDias = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / MS_DO_DIA;

/** O dia de hoje (no fuso do navegador) como `AAAA-MM-DD`. */
export function hojeIso(agora: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

export interface PeriodoDaCampanha {
  totais: number;
  passados: number;
  restantes: number;
}

/** Dias totais, passados e restantes — só existe com início e fim (e sem ser contínua). */
export function periodoDaCampanha(
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">,
  hoje: string,
): PeriodoDaCampanha | null {
  if (c.continuous || !c.start_date || !c.end_date) return null;
  const totais = emDias(c.end_date) - emDias(c.start_date) + 1;
  if (totais < 1) return null;
  const passados = Math.min(totais, Math.max(0, emDias(hoje) - emDias(c.start_date) + 1));
  return { totais, passados, restantes: totais - passados };
}

/** O investimento bruto do período todo, a partir do valor e do "vale por". */
export function investimentoBrutoTotal(
  c: Pick<CampanhaDeDemanda, "budget" | "budget_period">,
  totais: number,
  /** Campanha contínua: os dias do mês corrente (o orçamento mensal divide por eles, não por 30). */
  diasDoMes?: number,
): number | null {
  if (c.budget === null) return null;
  switch (c.budget_period) {
    case "total":
      // Na campanha contínua não há "total": o valor vale para o mês e se divide pelos dias dele.
      return diasDoMes ? (c.budget * totais) / diasDoMes : c.budget;
    case "diario":
      return c.budget * totais;
    case "semanal":
      return (c.budget * totais) / 7;
    case "mensal":
      return (c.budget * totais) / (diasDoMes ?? 30);
  }
}

export interface RitmoDeGasto {
  /** O que a campanha tem para gastar no período (sem os impostos). */
  total: number;
  /** `null` no primeiro dia: ainda não há dia fechado para comparar. */
  mediaDiaria: number | null;
  diariaIdeal: number;
  /** Até 10% de diferença é no ritmo; até 25%, atenção; acima disso, fora. */
  nivel: "bom" | "atencao" | "ruim" | null;
  sentido: "no_ritmo" | "abaixo" | "acima" | "em_andamento";
}

/**
 * O gasto do card: a média por dia fechado contra o total dividido pelos dias do período.
 * `investidoHoje` presente = `ate` é hoje e o dia não acabou: ele fica fora da conta.
 */
export function ritmoDeGasto(
  c: Pick<
    CampanhaDeDemanda,
    "start_date" | "end_date" | "continuous" | "budget" | "budget_period" | "tax_pct"
  >,
  investido: number,
  ate: string,
  investidoHoje?: number,
): RitmoDeGasto | null {
  const janela = janelaDoResumo(c, ate);
  if (!janela || janela.passados <= 0) return null;
  const bruto = investimentoBrutoTotal(c, janela.totais, janela.diasDoMes ?? undefined);
  if (bruto === null || bruto <= 0) return null;
  const total = investimentoLiquido(bruto, c.tax_pct);
  const diariaIdeal = total / janela.totais;
  const aberto = investidoHoje !== undefined;
  const fechados = janela.passados - (aberto ? 1 : 0);
  if (fechados <= 0)
    return { total, mediaDiaria: null, diariaIdeal, nivel: null, sentido: "em_andamento" };
  const mediaDiaria = (investido - (investidoHoje ?? 0)) / fechados;
  const desvio = mediaDiaria / diariaIdeal - 1;
  const modulo = Math.abs(desvio);
  return {
    total,
    mediaDiaria,
    diariaIdeal,
    nivel: modulo <= 0.1 ? "bom" : modulo <= 0.25 ? "atencao" : "ruim",
    sentido: modulo <= 0.1 ? "no_ritmo" : desvio < 0 ? "abaixo" : "acima",
  };
}

/**
 * A janela que o resumo analisa. Campanha com início e fim: do início ao fim. Campanha CONTÍNUA
 * (ou sem data final): o MÊS corrente, que recomeça todo mês — no primeiro mês só valem os dias
 * a partir do início (`fracao` = dias da janela ÷ dias do mês, para ratear meta e orçamento).
 */
export interface JanelaDoResumo extends PeriodoDaCampanha {
  de: string;
  ate: string;
  mensal: boolean;
  diasDoMes: number | null;
  fracao: number;
}

export function janelaDoResumo(
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">,
  hoje: string,
): JanelaDoResumo | null {
  const fixa = periodoDaCampanha(c, hoje);
  if (fixa)
    return {
      ...fixa,
      de: c.start_date!,
      ate: c.end_date!,
      mensal: false,
      diasDoMes: null,
      fracao: 1,
    };
  if (!c.continuous && c.end_date && c.start_date) return null;
  // Contínua: o mês de hoje (ou o do início, se a campanha ainda não começou).
  const ref = c.start_date && c.start_date > hoje ? c.start_date : hoje;
  const [a, m] = ref.split("-").map(Number) as [number, number];
  const mesIni = `${ref.slice(0, 7)}-01`;
  const diasDoMes = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const ate = `${ref.slice(0, 7)}-${String(diasDoMes).padStart(2, "0")}`;
  const de = c.start_date && c.start_date > mesIni ? c.start_date : mesIni;
  const totais = emDias(ate) - emDias(de) + 1;
  const passados = Math.min(totais, Math.max(0, emDias(hoje) - emDias(de) + 1));
  return {
    totais,
    passados,
    restantes: totais - passados,
    de,
    ate,
    mensal: true,
    diasDoMes,
    fracao: totais / diasDoMes,
  };
}

// ---------------------------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------------------------

const razao = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export interface FunilDeTrafego {
  investido: number;
  impressoes: number;
  alcance: number;
  cliques: number;
  visitas: number;
  leads: number;
  cpm: number | null;
  cpc: number | null;
  ctr: number | null; // %
  custoPorVisita: number | null;
  connectionRate: number | null; // %
  cpl: number | null;
  conversaoDaLp: number | null; // %
}

export function funilDeTrafego(dias: readonly DiaDaCampanha[]): FunilDeTrafego {
  const soma = (f: (d: DiaDaCampanha) => number) => dias.reduce((s, d) => s + f(d), 0);
  const investido = Math.round(soma((d) => d.spend) * 100) / 100;
  const impressoes = soma((d) => d.impressions);
  const cliques = soma((d) => d.link_clicks);
  const visitas = soma((d) => d.lp_views);
  const leads = soma((d) => d.leads);
  const pct = (a: number, b: number) => {
    const r = razao(a, b);
    return r === null ? null : r * 100;
  };
  return {
    investido,
    impressoes,
    alcance: soma((d) => d.reach),
    cliques,
    visitas,
    leads,
    cpm: ((r) => (r === null ? null : r * 1000))(razao(investido, impressoes)),
    cpc: razao(investido, cliques),
    ctr: pct(cliques, impressoes),
    custoPorVisita: razao(investido, visitas),
    connectionRate: pct(visitas, cliques),
    cpl: razao(investido, leads),
    conversaoDaLp: pct(leads, visitas),
  };
}

export interface MetasDaCampanha {
  metaDeLeads: number | null;
  captados: number;
  faltam: number | null;
  metaDeCpl: number | null;
  cplNecessario: number | null;
  porDia: number | null;
  metaParaHoje: number | null;
  /** captados − meta de hoje: positivo = adiantado, negativo = atrasado. */
  adiantamento: number | null;
  novaMetaDiaria: number | null;
  /** Leads captados ÷ dias passados: a média real por dia até hoje. */
  mediaPorDia: number | null;
  /** Leads no fim da campanha: captados + verba restante ÷ CPL médio dos 3 últimos dias. */
  previsaoTotal: number | null;
  /** Previsão − meta total: positivo = vai passar da meta; negativo = vai ficar abaixo. */
  diferencaDaPrevisao: number | null;
}

/**
 * Quantos leads a campanha deve ter ao fim: o que já captou mais o que a verba restante ainda
 * compra, ao CPL médio dos 3 últimos dias com registro (até hoje). Sem leads nesses dias, vale o
 * CPL da campanha toda. `null` quando não há como estimar (sem verba restante ou sem CPL).
 */
export function previsaoDeLeads(
  dias: readonly DiaDaCampanha[],
  hoje: string,
  captados: number,
  restante: number | null,
  cplGeral: number | null,
): number | null {
  if (restante === null) return null;
  const ultimos = dias
    .filter((d) => d.day <= hoje && (d.spend > 0 || d.leads > 0))
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 3);
  const gasto = ultimos.reduce((s, d) => s + d.spend, 0);
  const leads = ultimos.reduce((s, d) => s + d.leads, 0);
  const cpl = leads > 0 && gasto > 0 ? gasto / leads : cplGeral;
  if (cpl === null || cpl <= 0) return restante <= 0 ? captados : null;
  return captados + Math.max(0, restante) / cpl;
}

export interface PaceDeGastos {
  metaDiaria: number | null;
  mediaAtual: number | null;
  /** O que se gasta por dia, em média, nos 2 últimos dias com gasto (até hoje). */
  atualUltimosDias: number | null;
  /** O que deveria ser gasto por dia daqui para a frente: valor restante ÷ dias restantes. */
  ideal: number | null;
  /** ideal − atual: positivo = gastar a mais por dia; negativo = gastar a menos. */
  ajusteDiario: number | null;
  /** meta − média: positivo = está gastando abaixo do previsto. */
  diferenca: number | null;
  novoOrcamentoDiario: number | null;
}

export type CodigoDeAlerta =
  | "sem_periodo"
  | "orcamento_estourado"
  | "aumentar_orcamento"
  | "testar_criativos"
  | "conexao_da_lp"
  | "verificar_lp"
  | "cpl_acima_da_meta"
  | "leads_atrasados"
  | "leads_fora_do_periodo"
  | "no_ritmo";

export interface Alerta {
  codigo: CodigoDeAlerta;
  nivel: "atencao" | "info" | "ok";
  /** Um valor para compor a frase (ex.: o novo orçamento diário). */
  valor?: number;
}

export interface ResumoDaCampanha {
  periodo: JanelaDoResumo | null;
  /** Hoje está dentro da janela: os ritmos contam só até ontem. */
  hojeAberto: boolean;
  investimentoBruto: number | null;
  investimentoLiquido: number | null;
  valorRestante: number | null;
  metas: MetasDaCampanha;
  pace: PaceDeGastos;
  funil: FunilDeTrafego;
  alertas: Alerta[];
}

// Os limites dos alertas. A planilha original não os trazia escritos; estes são os usuais de
// tráfego pago para captação de leads e podem virar campos da campanha depois.
export const LIMITES = {
  ctrMinimo: 1, // % — abaixo disso, o criativo não está chamando atenção
  connectionMinima: 70, // % — visitas ÷ cliques; abaixo disso, a LP está perdendo gente
  conversaoMinima: 10, // % — leads ÷ visitas
  impressoesMinimas: 1000,
  cliquesMinimos: 30,
  visitasMinimas: 30,
  leadsMinimos: 5,
  folgaDoOrcamento: 1.1, // 10% de tolerância
} as const;

export function resumoDaCampanha(
  c: CampanhaDeDemanda,
  dias: readonly DiaDaCampanha[],
  hoje: string,
): ResumoDaCampanha {
  const periodo = janelaDoResumo(c, hoje);
  // Campanha contínua: tudo recomeça todo mês — só os dias do mês corrente contam aqui.
  const diasDaJanela = periodo?.mensal
    ? dias.filter((d) => d.day >= periodo.de && d.day <= periodo.ate)
    : dias;
  const funil = funilDeTrafego(diasDaJanela);
  const bruto = periodo
    ? investimentoBrutoTotal(c, periodo.totais, periodo.diasDoMes ?? undefined)
    : null;
  const liquido = bruto === null ? null : investimentoLiquido(bruto, c.tax_pct);
  const restante = liquido === null ? null : liquido - funil.investido;

  // Hoje ainda está acontecendo: os ritmos (leads e gasto) só contam os dias já fechados, e hoje
  // entra como dia que ainda resta.
  const hojeAberto = !!periodo && hoje >= periodo.de && hoje <= periodo.ate;
  const deHoje = hojeAberto ? diasDaJanela.filter((d) => d.day === hoje) : [];
  const leadsFechados = funil.leads - deHoje.reduce((s, d) => s + d.leads, 0);
  const gastoFechado = funil.investido - deHoje.reduce((s, d) => s + d.spend, 0);
  const fechados = periodo ? periodo.passados - (hojeAberto ? 1 : 0) : 0;
  const aCumprir = periodo ? periodo.totais - fechados : 0;

  // A meta mensal de uma campanha que começou no meio do mês vale só pela fração dele.
  const metaDeLeads =
    c.goal_leads !== null
      ? Math.round(c.goal_leads * (periodo?.fracao ?? 1))
      : liquido !== null && c.goal_cpl
        ? Math.floor(liquido / c.goal_cpl)
        : null;
  const faltam = metaDeLeads === null ? null : Math.max(0, metaDeLeads - funil.leads);
  const metaDeCpl = c.goal_cpl ?? (liquido !== null && metaDeLeads ? liquido / metaDeLeads : null);
  const porDia = metaDeLeads !== null && periodo ? metaDeLeads / periodo.totais : null;
  const metaParaHoje = porDia !== null && fechados > 0 ? porDia * fechados : null;

  const metas: MetasDaCampanha = {
    metaDeLeads,
    captados: funil.leads,
    faltam,
    metaDeCpl,
    cplNecessario:
      faltam !== null && faltam > 0 && restante !== null && restante > 0 ? restante / faltam : null,
    porDia,
    metaParaHoje,
    adiantamento: metaParaHoje === null ? null : leadsFechados - metaParaHoje,
    novaMetaDiaria:
      metaDeLeads !== null && aCumprir > 0
        ? Math.max(0, metaDeLeads - leadsFechados) / aCumprir
        : null,
    mediaPorDia: fechados > 0 ? leadsFechados / fechados : null,
    previsaoTotal: null,
    diferencaDaPrevisao: null,
  };
  metas.previsaoTotal = previsaoDeLeads(dias, hoje, funil.leads, restante, funil.cpl);
  if (metas.previsaoTotal !== null && metaDeLeads !== null) {
    metas.diferencaDaPrevisao = metas.previsaoTotal - metaDeLeads;
  }

  // Os 2 últimos dias fechados em que houve registro: a "velocidade" de gasto de agora.
  const ultimos = dias
    .filter((d) => d.day < hoje)
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 2);
  const atualUltimosDias =
    ultimos.length > 0 ? ultimos.reduce((soma, d) => soma + d.spend, 0) / ultimos.length : null;
  const aGastar = liquido === null ? null : liquido - gastoFechado;
  const ideal = aGastar !== null && aCumprir > 0 && aGastar > 0 ? aGastar / aCumprir : null;

  const pace: PaceDeGastos = {
    metaDiaria: liquido !== null && periodo ? liquido / periodo.totais : null,
    mediaAtual: fechados > 0 ? gastoFechado / fechados : null,
    atualUltimosDias,
    ideal,
    ajusteDiario: ideal !== null && atualUltimosDias !== null ? ideal - atualUltimosDias : null,
    diferenca: null,
    novoOrcamentoDiario: ideal,
  };
  if (pace.metaDiaria !== null && pace.mediaAtual !== null) {
    pace.diferenca = pace.metaDiaria - pace.mediaAtual;
  }

  return {
    periodo,
    hojeAberto,
    investimentoBruto: bruto,
    investimentoLiquido: liquido,
    valorRestante: restante,
    metas,
    pace,
    funil,
    alertas: alertasDaCampanha(c, { periodo, restante, metas, pace, funil, dias }),
  };
}

function alertasDaCampanha(
  c: CampanhaDeDemanda,
  r: Pick<ResumoDaCampanha, "periodo" | "metas" | "pace" | "funil"> & {
    restante: number | null;
    dias: readonly DiaDaCampanha[];
  },
): Alerta[] {
  const { periodo, metas, pace, funil, restante } = r;
  const a: Alerta[] = [];
  const fora = leadsForaDoPeriodo(c, r.dias);
  if (fora) a.push({ codigo: "leads_fora_do_periodo", nivel: "info", valor: fora.total });
  if (c.channel !== "trafego_pago") return a;
  if (!periodo) {
    a.push({ codigo: "sem_periodo", nivel: "info" });
  }
  if (restante !== null && restante < 0)
    a.push({ codigo: "orcamento_estourado", nivel: "atencao" });
  if (
    funil.impressoes >= LIMITES.impressoesMinimas &&
    funil.ctr !== null &&
    funil.ctr < LIMITES.ctrMinimo
  ) {
    a.push({ codigo: "testar_criativos", nivel: "atencao" });
  }
  if (
    funil.cliques >= LIMITES.cliquesMinimos &&
    funil.connectionRate !== null &&
    funil.connectionRate < LIMITES.connectionMinima
  ) {
    a.push({ codigo: "conexao_da_lp", nivel: "atencao" });
  }
  if (
    funil.visitas >= LIMITES.visitasMinimas &&
    funil.conversaoDaLp !== null &&
    funil.conversaoDaLp < LIMITES.conversaoMinima
  ) {
    a.push({ codigo: "verificar_lp", nivel: "atencao" });
  }
  if (
    funil.leads >= LIMITES.leadsMinimos &&
    funil.cpl !== null &&
    metas.metaDeCpl !== null &&
    funil.cpl > metas.metaDeCpl * LIMITES.folgaDoOrcamento
  ) {
    a.push({ codigo: "cpl_acima_da_meta", nivel: "atencao" });
  }
  if (
    pace.novoOrcamentoDiario !== null &&
    pace.mediaAtual !== null &&
    pace.novoOrcamentoDiario > pace.mediaAtual * LIMITES.folgaDoOrcamento
  ) {
    a.push({ codigo: "aumentar_orcamento", nivel: "atencao", valor: pace.novoOrcamentoDiario });
  }
  if (metas.adiantamento !== null && metas.adiantamento < 0 && (metas.metaParaHoje ?? 0) >= 3) {
    a.push({ codigo: "leads_atrasados", nivel: "atencao", valor: Math.abs(metas.adiantamento) });
  }
  if (a.length === 0 && funil.impressoes > 0) a.push({ codigo: "no_ritmo", nivel: "ok" });
  return a;
}

// ---------------------------------------------------------------------------------------------
// Métricas por canal (os que não têm API: digitadas por dia)
// ---------------------------------------------------------------------------------------------

export interface MetricaDeCanal {
  chave: string;
  /** `moeda` formata em R$; o resto é contagem. */
  tipo: "contagem" | "moeda";
}

/** As colunas dos canais sem API, na ordem do funil de cada um. Os nomes ficam em `rotulos`. */
export const METRICAS_DO_CANAL: Record<
  Exclude<CanalDaCampanha, "trafego_pago">,
  MetricaDeCanal[]
> = {
  prospeccao: [
    { chave: "abordagens", tipo: "contagem" },
    { chave: "contatos", tipo: "contagem" },
    { chave: "decisor", tipo: "contagem" },
    { chave: "reunioes_agendadas", tipo: "contagem" },
    { chave: "reunioes_feitas", tipo: "contagem" },
    { chave: "vendas", tipo: "contagem" },
    { chave: "valor_total", tipo: "moeda" },
  ],
  social_media: [
    { chave: "publicacoes", tipo: "contagem" },
    { chave: "alcance", tipo: "contagem" },
    { chave: "engajamento", tipo: "contagem" },
    { chave: "visitas_ao_perfil", tipo: "contagem" },
    { chave: "cliques_no_link", tipo: "contagem" },
    { chave: "novos_seguidores", tipo: "contagem" },
    { chave: "vendas", tipo: "contagem" },
    { chave: "valor_total", tipo: "moeda" },
  ],
  indicacao: [
    { chave: "indicadores_ativos", tipo: "contagem" },
    { chave: "indicacoes", tipo: "contagem" },
    { chave: "qualificadas", tipo: "contagem" },
    { chave: "reunioes", tipo: "contagem" },
    { chave: "vendas", tipo: "contagem" },
    { chave: "valor_total", tipo: "moeda" },
    { chave: "recompensa_paga", tipo: "moeda" },
  ],
  aproveitamento_de_base: [
    { chave: "clientes_contatados", tipo: "contagem" },
    { chave: "respostas", tipo: "contagem" },
    { chave: "propostas", tipo: "contagem" },
    { chave: "vendas", tipo: "contagem" },
    { chave: "valor_total", tipo: "moeda" },
  ],
  parcerias: [
    { chave: "parceiros_ativos", tipo: "contagem" },
    { chave: "entregas", tipo: "contagem" },
    { chave: "alcance", tipo: "contagem" },
    { chave: "cliques", tipo: "contagem" },
    { chave: "vendas", tipo: "contagem" },
    { chave: "valor_total", tipo: "moeda" },
  ],
};

export function somaDoExtra(dias: readonly DiaDaCampanha[], chave: string): number {
  return dias.reduce((s, d) => s + (d.extras[chave] ?? 0), 0);
}

/** A planilha (CSV) do dia a dia: as colunas do modelo de cada canal. */
export function colunasDoDiaAdia(canal: CanalDaCampanha): string[] {
  if (canal === "trafego_pago") {
    return ["dia", "impressoes", "alcance", "cliques", "visitas_a_lp", "investido"];
  }
  return ["dia", "investido", ...METRICAS_DO_CANAL[canal].map((m) => m.chave)];
}

// ---------------------------------------------------------------------------------------------
// Sincronização com o Meta (C3)
// ---------------------------------------------------------------------------------------------

/**
 * O período a puxar do Meta: do início da campanha (ou 30 dias atrás, se não tem início) até
 * hoje — ou até o fim, se já passou. `null` = a campanha ainda não começou.
 */
export function janelaDaSync(
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date">,
  agora: Date = new Date(),
): { de: string; ate: string } | null {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const hoje = iso(agora);
  const de = c.start_date ?? iso(new Date(agora.getTime() - 30 * MS_DO_DIA));
  const ate = c.end_date && c.end_date < hoje ? c.end_date : hoje;
  return de > ate ? null : { de, ate };
}

// ---------------------------------------------------------------------------------------------
// Leads do CRM (a única fonte de leads das campanhas)
// ---------------------------------------------------------------------------------------------

/**
 * O período em que os leads do CRM contam: TODOS os da campanha, de qualquer data até hoje. Lead
 * que entrou antes do início ou depois do fim (acontece: o lead chega um dia depois que o anúncio
 * parou) soma no total da campanha; o dia a dia mostra esses dias e avisa que são de fora.
 */
export function janelaDosLeads(
  _c: Pick<CampanhaDeDemanda, "start_date" | "end_date">,
  agora: Date = new Date(),
): { de: string; ate: string } {
  // Um dia a mais no fim cobre o fuso: "hoje" na empresa pode já ser amanhã em UTC.
  return {
    de: "2000-01-01",
    ate: new Date(agora.getTime() + MS_DO_DIA).toISOString().slice(0, 10),
  };
}

/**
 * Troca os leads de cada dia pelos do CRM e acrescenta os dias em que só o CRM teve lead. O que
 * estava gravado em `leads` (digitado ou, antes, vindo do Meta) é descartado de propósito.
 */
export function diasComLeadsDoCrm(
  dias: readonly DiaDaCampanha[],
  leadsDoCrm: ReadonlyArray<{ day: string; leads: number }>,
): DiaDaCampanha[] {
  const conta = new Map(leadsDoCrm.map((l) => [l.day, l.leads]));
  const porDia = new Map<string, DiaDaCampanha>();
  for (const d of dias) porDia.set(d.day, { ...d, leads: conta.get(d.day) ?? 0 });
  for (const [day, leads] of conta) {
    if (!porDia.has(day)) {
      porDia.set(day, {
        day,
        impressions: 0,
        reach: 0,
        link_clicks: 0,
        lp_views: 0,
        leads,
        spend: 0,
        extras: {},
        source: "crm",
      });
    }
  }
  return [...porDia.values()].sort((a, b) => a.day.localeCompare(b.day));
}

// ---------------------------------------------------------------------------------------------
// As linhas do "Dia a dia": um dia por linha, de ponta a ponta
// ---------------------------------------------------------------------------------------------

export interface JanelaDoDiaADia {
  /** Os dias da janela, em ordem, cada um com os números do dia (zerados quando não há registro). */
  linhas: DiaDaCampanha[];
  de: string;
  ate: string;
  /** Janela mensal (campanha contínua ou sem início/fim): a tela mostra o navegador de mês. */
  mensal: boolean;
  /** O mês mostrado (`AAAA-MM`), quando mensal. */
  mes: string | null;
}

const MAXIMO_DE_LINHAS_DO_DIA_A_DIA = 400;

export const diaTemDados = (d: DiaDaCampanha) =>
  d.spend > 0 ||
  d.impressions > 0 ||
  d.reach > 0 ||
  d.link_clicks > 0 ||
  d.lp_views > 0 ||
  d.leads > 0 ||
  Object.values(d.extras).some((v) => v > 0);

/**
 * A tabela do dia a dia com TODOS os dias da campanha. Com início e fim (e sem ser contínua) são
 * os dias do início ao fim; contínua (ou sem datas) mostra o mês escolhido, e a pessoa navega
 * pelos meses para ver o histórico. `soComDados` esconde os dias sem nada (campanha que roda de
 * vez em quando).
 */
export function janelaDoDiaADia(
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">,
  dias: readonly DiaDaCampanha[],
  hoje: string,
  mesEscolhido: string | null,
  soComDados: boolean,
): JanelaDoDiaADia {
  const porDia = new Map(dias.map((d) => [d.day, d]));
  const comPeriodo = !c.continuous && c.start_date && c.end_date && c.end_date >= c.start_date;
  const mes = comPeriodo ? null : (mesEscolhido ?? hoje.slice(0, 7));

  let de: string;
  let ate: string;
  if (comPeriodo) {
    de = c.start_date!;
    ate = c.end_date!;
  } else {
    const [a, m] = mes!.split("-").map(Number) as [number, number];
    de = `${mes}-01`;
    const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
    ate = `${mes}-${String(ultimo).padStart(2, "0")}`;
  }

  const vazio = (day: string): DiaDaCampanha => ({
    day,
    impressions: 0,
    reach: 0,
    link_clicks: 0,
    lp_views: 0,
    leads: 0,
    spend: 0,
    extras: {},
    source: "manual",
  });
  const linhas: DiaDaCampanha[] = [];
  const total = Math.min(emDias(ate) - emDias(de) + 1, MAXIMO_DE_LINHAS_DO_DIA_A_DIA);
  for (let i = 0; i < total; i++) {
    const day = new Date((emDias(de) + i) * MS_DO_DIA).toISOString().slice(0, 10);
    const existente = porDia.get(day);
    if (soComDados && !(existente && diaTemDados(existente))) continue;
    linhas.push(existente ?? vazio(day));
  }
  return { linhas, de, ate, mensal: !comPeriodo, mes };
}

/**
 * As linhas do Dia a dia para um período QUALQUER (o Seletor de Período): um dia por linha,
 * do primeiro ao último, trazendo o que existe e zerando o resto. `soComDados` esconde os vazios.
 */
export function linhasDoPeriodo(
  dias: readonly DiaDaCampanha[],
  de: string,
  ate: string,
  soComDados: boolean,
): DiaDaCampanha[] {
  const porDia = new Map(dias.map((d) => [d.day, d]));
  const linhas: DiaDaCampanha[] = [];
  const total = Math.min(emDias(ate) - emDias(de) + 1, MAXIMO_DE_LINHAS_DO_DIA_A_DIA);
  for (let i = 0; i < total; i++) {
    const day = new Date((emDias(de) + i) * MS_DO_DIA).toISOString().slice(0, 10);
    const existente = porDia.get(day);
    if (soComDados && !(existente && diaTemDados(existente))) continue;
    linhas.push(
      existente ?? {
        day,
        impressions: 0,
        reach: 0,
        link_clicks: 0,
        lp_views: 0,
        leads: 0,
        spend: 0,
        extras: {},
        source: "manual",
      },
    );
  }
  return linhas;
}

/** `AAAA-MM` do mês anterior/seguinte. */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Os leads que entraram FORA do período da campanha (antes do início ou depois do fim). Só existe
 * para campanha com início e fim; contínua não tem "fora".
 */
export function leadsForaDoPeriodo(
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">,
  dias: readonly DiaDaCampanha[],
): { total: number; antes: number; depois: number } | null {
  if (c.continuous || !c.start_date || !c.end_date) return null;
  let antes = 0;
  let depois = 0;
  for (const d of dias) {
    if (d.leads <= 0) continue;
    if (d.day < c.start_date) antes += d.leads;
    else if (d.day > c.end_date) depois += d.leads;
  }
  return antes + depois > 0 ? { total: antes + depois, antes, depois } : null;
}

/**
 * O período que o dia a dia mostra por padrão: o da campanha, esticado até os dias de fora que
 * têm dados (lead que chegou depois do fim, gasto antes do início). Sem dados de fora, é o mesmo.
 */
export function periodoComDados(
  padrao: { de: string; ate: string },
  c: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">,
  dias: readonly DiaDaCampanha[],
): { de: string; ate: string } {
  if (c.continuous || !c.start_date || !c.end_date) return padrao;
  let de = padrao.de;
  let ate = padrao.ate;
  for (const d of dias) {
    if (!diaTemDados(d)) continue;
    if (d.day < de) de = d.day;
    if (d.day > ate) ate = d.day;
  }
  return { de, ate };
}
