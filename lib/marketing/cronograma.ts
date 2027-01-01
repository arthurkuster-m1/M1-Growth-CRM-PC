import { z } from "zod";

import { chaveDoDia, somarDias } from "@/lib/inicio/datas";
import { PERIODOS, type Periodo } from "@/lib/marketing/periodos";

/**
 * O CRONOGRAMA DO CLIENTE (migration 0591): as barras do cronograma geral e as tarefas da
 * semana. Aqui moram os tipos, a validação e as contas de semana — tudo puro, sem tela.
 */

/** O fuso de leitura das datas. O produto é brasileiro: a semana vira à meia-noite de Brasília. */
export const FUSO_DO_CRONOGRAMA = "America/Sao_Paulo";

export const STATUS_DO_ITEM = ["planejado", "andamento", "concluido"] as const;
export type StatusDoItem = (typeof STATUS_DO_ITEM)[number];

export const LADOS_DA_TAREFA = ["agencia", "cliente"] as const;
export type LadoDaTarefa = (typeof LADOS_DA_TAREFA)[number];

/** O cronograma não termina: o número da semana vai até 520 (10 anos). */
export const MAXIMO_DE_SEMANAS = 520;
/** Quantas semanas cabem na tela de uma vez. */
export const MAXIMO_DA_JANELA = 26;

export interface ItemDoCronograma {
  id: string;
  acao: string;
  semana_inicio: number;
  semana_fim: number;
  status: StatusDoItem;
  destaque: boolean;
  notas: string;
  /** A fase a que a ação pertence (ex.: "Estruturação"); vazio = sem fase. */
  fase: string;
  /** Concluída e tirada do gráfico (volta ao desarquivar). */
  arquivado: boolean;
  ordem: number;
  /** A ação do Guia de onde veio (0754); ausente ou nula = criada à mão. */
  guia_acao_id?: string | null;
  /** A tarefa desta ação em Tarefas: o título, a situação e as datas são os dela. */
  task_id?: string | null;
}

/** Como o valor da meta é lido e mostrado: R$, número (com unidade: leads, vendas…) ou %. */
export const TIPOS_DE_META = ["moeda", "numero", "percentual"] as const;
export type TipoDeMeta = (typeof TIPOS_DE_META)[number];

/** De onde sai o "onde estamos hoje": digitado ou lido do CRM e das campanhas. */
export const FONTES_DA_META = [
  "manual",
  "leads",
  "vendas",
  "faturamento",
  "a_receber",
  "investido",
  "cpl",
  "roas",
] as const;
export type FonteDaMeta = (typeof FONTES_DA_META)[number];

export const CALCULOS_DA_META = ["soma", "media_diaria"] as const;
export type CalculoDaMeta = (typeof CALCULOS_DA_META)[number];

export interface MetaDoCronograma {
  id: string;
  titulo: string;
  tipo: TipoDeMeta;
  /** Só para `numero`: "leads", "vendas", "clientes"… */
  unidade: string;
  valor_alvo: number | null;
  valor_atual: number | null;
  descricao: string;
  ordem: number;
  /** `manual` = digitado; senão o valor atual é calculado do CRM (ver `metas-automaticas`). */
  fonte: FonteDaMeta;
  /** O prazo da meta: um período nomeado ou `personalizado` (com as datas abaixo). */
  periodo: Periodo | "personalizado";
  /** Só com `periodo = personalizado`: as datas escolhidas (`YYYY-MM-DD`, inclusive). */
  periodo_de: string | null;
  periodo_ate: string | null;
  calculo: CalculoDaMeta;
  /** O número do Guia que dá o alvo (0754); ausente ou nulo = criada à mão. */
  guia_meta?: "faturamento" | "vendas" | "leads" | "investido" | "cpl" | null;
  /** O alvo foi trocado à mão: não segue mais o Guia. */
  alvo_manual?: boolean;
  /** Tirada da tela (as do Guia não se apagam, senão voltariam). */
  oculta?: boolean;
  /** O que o Guia diz hoje, quando ele tem esse número. */
  valor_do_guia?: number | null;
  /** Ainda não foi guardada no cronograma: o cliente não vê. */
  so_agencia?: boolean;
}

export type DadosDaMeta = Pick<
  MetaDoCronograma,
  | "titulo"
  | "tipo"
  | "unidade"
  | "valor_alvo"
  | "valor_atual"
  | "descricao"
  | "fonte"
  | "periodo"
  | "periodo_de"
  | "periodo_ate"
  | "calculo"
>;

export const COLUNAS_DA_META =
  "id, titulo, tipo, unidade, valor_alvo, valor_atual, descricao, ordem, source, period, period_from, period_to, aggregation";
/** As mesmas, mais a ligação com o Guia (precisa da migration 0754). */
export const COLUNAS_DA_META_COM_GUIA = `${COLUNAS_DA_META}, guia_meta, alvo_manual, oculta`;

const comoNumero = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A linha do banco (numeric chega como texto em alguns caminhos) como `MetaDoCronograma`. */
export function metaDaLinha(linha: Record<string, unknown>): MetaDoCronograma {
  return {
    id: String(linha.id),
    titulo: String(linha.titulo ?? ""),
    tipo: (TIPOS_DE_META as readonly string[]).includes(String(linha.tipo))
      ? (linha.tipo as TipoDeMeta)
      : "numero",
    unidade: String(linha.unidade ?? ""),
    valor_alvo: comoNumero(linha.valor_alvo),
    valor_atual: comoNumero(linha.valor_atual),
    descricao: String(linha.descricao ?? ""),
    ordem: Number(linha.ordem),
    fonte: (FONTES_DA_META as readonly string[]).includes(String(linha.source))
      ? (linha.source as FonteDaMeta)
      : "manual",
    periodo:
      linha.period === "personalizado"
        ? "personalizado"
        : (PERIODOS as readonly string[]).includes(String(linha.period))
          ? (linha.period as Periodo)
          : "mes",
    periodo_de: typeof linha.period_from === "string" ? linha.period_from.slice(0, 10) : null,
    periodo_ate: typeof linha.period_to === "string" ? linha.period_to.slice(0, 10) : null,
    calculo: linha.aggregation === "media_diaria" ? "media_diaria" : "soma",
    guia_meta: (linha.guia_meta as MetaDoCronograma["guia_meta"]) ?? null,
    alvo_manual: linha.alvo_manual === true,
    oculta: linha.oculta === true,
  };
}

/** Os campos da meta como colunas do banco (`fonte`→`source`, `periodo`→`period`, `calculo`→`aggregation`). */
export function colunasDaMeta(d: Record<string, unknown>): Record<string, unknown> {
  const { fonte, periodo, periodo_de, periodo_ate, calculo, ...resto } = d;
  return {
    ...resto,
    ...(fonte !== undefined ? { source: fonte } : {}),
    ...(periodo !== undefined ? { period: periodo } : {}),
    ...(periodo_de !== undefined ? { period_from: periodo_de } : {}),
    ...(periodo_ate !== undefined ? { period_to: periodo_ate } : {}),
    ...(calculo !== undefined ? { aggregation: calculo } : {}),
  };
}

export interface ConfigDoCronograma {
  total_semanas: number;
  /** O domingo da semana 1 (`YYYY-MM-DD`). Nula = sem datas, só "S1, S2…". */
  data_inicio: string | null;
  subtitulo_geral: string;
  subtitulo_semana: string;
}

export const CONFIG_PADRAO: ConfigDoCronograma = {
  total_semanas: 8,
  data_inicio: null,
  subtitulo_geral: "",
  subtitulo_semana: "",
};

export const COLUNAS_DO_ITEM =
  "id, acao, semana_inicio, semana_fim, status, destaque, notas, fase, arquivado, ordem";
/** As mesmas, mais a ligação com o Guia e com a tarefa (precisa da migration 0754). */
export const COLUNAS_DO_ITEM_COM_GUIA = `${COLUNAS_DO_ITEM}, guia_acao_id, task_id`;

/** A linha do banco (ordem é numeric) como `ItemDoCronograma`. */
export function itemDaLinha(linha: Record<string, unknown>): ItemDoCronograma {
  return { ...(linha as unknown as ItemDoCronograma), ordem: Number(linha.ordem) };
}
export const COLUNAS_DA_CONFIG = "total_semanas, data_inicio, subtitulo_geral, subtitulo_semana";

const chaveDeData = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const itemSchema = z
  .object({
    acao: z.string().trim().min(1).max(200),
    semana_inicio: z.number().int().min(1).max(MAXIMO_DE_SEMANAS),
    semana_fim: z.number().int().min(1).max(MAXIMO_DE_SEMANAS),
    status: z.enum(STATUS_DO_ITEM).default("planejado"),
    destaque: z.boolean().default(false),
    notas: z.string().trim().max(500).default(""),
    fase: z.string().trim().max(80).default(""),
    arquivado: z.boolean().default(false),
    /** Só ao desfazer um apagar: a linha volta ligada à mesma ação e à mesma tarefa. */
    guia_acao_id: z
      .string()
      .regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/)
      .nullable()
      .optional(),
    task_id: z.string().uuid().nullable().optional(),
  })
  .refine((v) => v.semana_fim >= v.semana_inicio, { message: "O fim vem depois do início." });

export const edicaoDeItemSchema = z
  .object({
    acao: z.string().trim().min(1).max(200),
    semana_inicio: z.number().int().min(1).max(MAXIMO_DE_SEMANAS),
    semana_fim: z.number().int().min(1).max(MAXIMO_DE_SEMANAS),
    status: z.enum(STATUS_DO_ITEM),
    destaque: z.boolean(),
    notas: z.string().trim().max(500),
    fase: z.string().trim().max(80),
    arquivado: z.boolean(),
    /** A posição entre as ações (reordenar sem apagar e recriar). */
    ordem: z.number().finite().min(-1e9).max(1e9),
  })
  .partial();

const valorDeMeta = z.number().finite().min(-1e12).max(1e12).nullable();

export const metaSchema = z.object({
  titulo: z.string().trim().min(1).max(120),
  tipo: z.enum(TIPOS_DE_META).default("numero"),
  unidade: z.string().trim().max(20).default(""),
  valor_alvo: valorDeMeta.default(null),
  valor_atual: valorDeMeta.default(null),
  descricao: z.string().trim().max(200).default(""),
  fonte: z.enum(FONTES_DA_META).default("manual"),
  periodo: z.enum([...PERIODOS, "personalizado"] as const).default("mes"),
  periodo_de: chaveDeData.nullable().default(null),
  periodo_ate: chaveDeData.nullable().default(null),
  calculo: z.enum(CALCULOS_DA_META).default("soma"),
});

// Sem `.default()`: no Zod 4 o `.partial()` reaplica o padrão de campo ausente, e editar só o
// alvo zeraria o tipo e a unidade. Na edição, ausente = não mexe.
export const edicaoDeMetaSchema = z
  .object({
    titulo: z.string().trim().min(1).max(120),
    tipo: z.enum(TIPOS_DE_META),
    unidade: z.string().trim().max(20),
    valor_alvo: valorDeMeta,
    valor_atual: valorDeMeta,
    descricao: z.string().trim().max(200),
    fonte: z.enum(FONTES_DA_META),
    periodo: z.enum([...PERIODOS, "personalizado"] as const),
    periodo_de: chaveDeData.nullable(),
    periodo_ate: chaveDeData.nullable(),
    calculo: z.enum(CALCULOS_DA_META),
    /** `false` = voltar ao valor do Guia. */
    alvo_manual: z.boolean(),
    oculta: z.boolean(),
  })
  .partial();

export const configSchema = z.object({
  total_semanas: z.number().int().min(1).max(MAXIMO_DA_JANELA),
  data_inicio: chaveDeData.nullable(),
  subtitulo_geral: z.string().trim().max(200),
  subtitulo_semana: z.string().trim().max(200),
});

/** O domingo da semana que contém `chave` (a semana do cronograma começa no domingo). */
export function domingoDe(chave: string): string {
  const diaDaSemana = new Date(`${chave}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return somarDias(chave, -diaDaSemana);
}

/**
 * Em que semana do cronograma cai uma DATA (>= 1; antes do início conta como a 1). `null` sem
 * data de início — quem chama decide se a data escolhida vira o início.
 */
export function semanaDaData(
  config: Pick<ConfigDoCronograma, "data_inicio">,
  data: string,
): number | null {
  if (!config.data_inicio) return null;
  const base = domingoDe(config.data_inicio);
  const dias = Math.round(
    (Date.parse(`${domingoDe(data)}T12:00:00Z`) - Date.parse(`${base}T12:00:00Z`)) / 86_400_000,
  );
  return Math.min(MAXIMO_DE_SEMANAS, Math.max(1, Math.floor(dias / 7) + 1));
}

/** O domingo de hoje (no fuso do cronograma). */
export function domingoDeHoje(agora: Date = new Date()): string {
  return domingoDe(chaveDoDia(agora, FUSO_DO_CRONOGRAMA));
}

/** Que semana do cronograma (1…) é a que começa em `domingo`? `null` antes do início. */
export function numeroDaSemana(
  config: Pick<ConfigDoCronograma, "data_inicio">,
  domingo: string,
): number | null {
  if (!config.data_inicio) return null;
  const dias = Math.round(
    (Date.parse(`${domingo}T12:00:00Z`) -
      Date.parse(`${domingoDe(config.data_inicio)}T12:00:00Z`)) /
      86_400_000,
  );
  const n = Math.floor(dias / 7) + 1;
  return n >= 1 && n <= MAXIMO_DE_SEMANAS ? n : null;
}

/** O domingo da semana `n` (1…). */
export function domingoDaSemana(data_inicio: string, n: number): string {
  return somarDias(domingoDe(data_inicio), (n - 1) * 7);
}

/** A primeira semana da janela da tela: a de hoje com uma de folga para trás. */
export function inicioDaJanela(semanaAtual: number | null, total: number): number {
  const maximo = Math.max(1, MAXIMO_DE_SEMANAS - total + 1);
  return Math.min(maximo, Math.max(1, (semanaAtual ?? 1) - 1));
}

/** "27/10" a partir de `YYYY-MM-DD`. */
export function diaMes(chave: string): string {
  const [, m, d] = chave.split("-");
  return `${d}/${m}`;
}

/** "27/10 – 02/11" da semana que começa em `domingo`. */
export function periodoDaSemana(domingo: string): string {
  return `${diaMes(domingo)} – ${diaMes(somarDias(domingo, 6))}`;
}

export interface TarefaDoCronograma {
  id: string;
  title: string;
  status: "pending" | "in_progress" | "done" | "cancelled";
  due_date: string | null;
  prazo_original: string | null;
  adiamentos: number;
  lado: LadoDaTarefa;
  /** A ação do cronograma geral a que a tarefa pertence (migration 0693); `null` = solta. */
  item_id?: string | null;
}

export const COLUNAS_DA_TAREFA_NO_CRONOGRAMA =
  "id, title, status, due_date, prazo_original, adiamentos, cronograma_lado";
/** As mesmas, mais a ligação com a ação (precisa da migration 0693). */
export const COLUNAS_DA_TAREFA_COM_ACAO = `${COLUNAS_DA_TAREFA_NO_CRONOGRAMA}, cronograma_item_id`;

export function tarefaDoCronograma(linha: {
  id: string;
  title: string;
  status: TarefaDoCronograma["status"];
  due_date: string | null;
  prazo_original: string | null;
  adiamentos: number | null;
  cronograma_lado: string | null;
  cronograma_item_id?: string | null;
}): TarefaDoCronograma {
  return {
    id: linha.id,
    title: linha.title,
    status: linha.status,
    due_date: linha.due_date,
    prazo_original: linha.prazo_original,
    adiamentos: linha.adiamentos ?? 0,
    lado: linha.cronograma_lado === "cliente" ? "cliente" : "agencia",
    item_id: linha.cronograma_item_id ?? null,
  };
}

/** Situação para a tela do cliente: o que ele precisa entender de relance. */
export type SituacaoDaTarefa = "feita" | "andamento" | "a_fazer" | "atrasada" | "cancelada";

export function situacaoDaTarefa(
  t: Pick<TarefaDoCronograma, "status" | "due_date">,
  agora = new Date(),
): SituacaoDaTarefa {
  if (t.status === "done") return "feita";
  if (t.status === "cancelled") return "cancelada";
  if (t.due_date) {
    const dia = chaveDoDia(new Date(t.due_date), FUSO_DO_CRONOGRAMA);
    if (dia < chaveDoDia(agora, FUSO_DO_CRONOGRAMA)) return "atrasada";
  }
  return t.status === "in_progress" ? "andamento" : "a_fazer";
}

/**
 * As tarefas DA semana que começa em `domingo`: só as que vencem dentro dela (domingo a sábado),
 * concluídas ou não. A atrasada aparece na semana do prazo dela, marcada como atrasada — não
 * viaja para as semanas seguintes. O cancelado some.
 */
export function tarefasDaSemana(
  todas: readonly TarefaDoCronograma[],
  domingo: string,
): TarefaDoCronograma[] {
  const sabado = somarDias(domingo, 6);
  return todas.filter((t) => {
    if (t.status === "cancelled" || !t.due_date) return false;
    const dia = chaveDoDia(new Date(t.due_date), FUSO_DO_CRONOGRAMA);
    return dia >= domingo && dia <= sabado;
  });
}

export const motivoSchema = z.string().trim().min(1).max(500);

export const novaTarefaSchema = z.object({
  /** Incluir uma tarefa que já existe na base… */
  id: z.string().uuid().optional(),
  /** …ou criar uma nova. */
  title: z.string().trim().min(1).max(255).optional(),
  due_date: z.string().datetime({ offset: true }).nullable().optional(),
  /** Início da tarefa (barra da linha do tempo); só vale ao incluir uma tarefa existente. */
  start_date: z.string().datetime({ offset: true }).nullable().optional(),
  lado: z.enum(LADOS_DA_TAREFA).default("agencia"),
  /** A ação do cronograma a que a tarefa pertence. */
  item_id: z.string().uuid().nullable().optional(),
});

export const edicaoDeTarefaSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  /** Liga a tarefa a uma ação do cronograma (`null` solta). */
  item_id: z.string().uuid().nullable().optional(),
  lado: z.enum(LADOS_DA_TAREFA).nullable().optional(),
  due_date: z.string().datetime({ offset: true }).nullable().optional(),
  status: z.enum(["pending", "in_progress", "done", "cancelled"]).optional(),
  motivo: z.string().trim().max(500).optional(),
});

export const fechamentoSchema = z.object({
  inicio: chaveDeData,
  decisoes: z
    .array(
      z.object({
        task_id: z.string().uuid(),
        acao: z.enum(["concluir", "adiar", "manter", "cancelar"]),
        novo_prazo: z.string().datetime({ offset: true }).nullable().optional(),
        motivo: z.string().trim().max(500).optional(),
      }),
    )
    .max(200),
});

/** Progresso 0–100 da meta; `null` se falta o alvo ou ele não é positivo. */
export function progressoDaMeta(
  m: Pick<MetaDoCronograma, "valor_alvo" | "valor_atual">,
): number | null {
  if (m.valor_alvo === null || m.valor_alvo <= 0) return null;
  const atual = m.valor_atual ?? 0;
  return Math.max(0, Math.min(100, Math.round((atual / m.valor_alvo) * 100)));
}

/**
 * Meta em que MENOR é melhor (CPL, custo por lead): passar do alvo é ruim, não "mais de 100%".
 * Vale para a fonte CPL e para a meta manual cujo título fala em CPL / custo por lead.
 */
export function menorEhMelhor(m: Pick<MetaDoCronograma, "fonte" | "titulo">): boolean {
  return m.fonte === "cpl" || /\bcpl\b|custo por (lead|clique|venda|aquisi)/i.test(m.titulo);
}

/**
 * A cor (sólida) da barra de progresso de uma meta: vermelha abaixo de 40%, amarela de 40% a
 * menos de 70% e verde de 70% para cima. Uma cor só na barra inteira.
 */
export function corDaBarraDaMeta(progresso: number): "vermelha" | "amarela" | "verde" {
  if (progresso < 40) return "vermelha";
  if (progresso < 70) return "amarela";
  return "verde";
}

export interface LeituraDaMeta {
  /** Quanto da barra enche (0–100). */
  barra: number;
  /** Quanto o atual está acima (+) ou abaixo (−) do alvo, em %; `null` = sem atual. */
  variacao: number | null;
  /** Dentro da meta? `null` = ainda sem dado. */
  bom: boolean | null;
  /** Só quando menor é melhor e está acima: quanto o valor precisa cair, em %, para bater a meta. */
  reduzir: number | null;
  menorEMelhor: boolean;
}

/**
 * Como a meta é LIDA na tela. Maior é melhor (leads, vendas, faturamento): a barra é atual ÷ alvo.
 * Menor é melhor (CPL): alvo R$ 10 e CPL R$ 5 = −50% (cabe na meta, barra cheia); CPL R$ 20 = +100%
 * (estourou; precisa cair 50% para bater a meta, e a barra mostra o alvo ÷ atual).
 */
export function leituraDaMeta(
  m: Pick<MetaDoCronograma, "valor_alvo" | "valor_atual" | "fonte" | "titulo">,
): LeituraDaMeta | null {
  if (m.valor_alvo === null || m.valor_alvo <= 0) return null;
  if (!menorEhMelhor(m)) {
    const p = progressoDaMeta(m) ?? 0;
    return {
      barra: p,
      variacao: null,
      bom: m.valor_atual === null ? null : p >= 100,
      reduzir: null,
      menorEMelhor: false,
    };
  }
  const atual = m.valor_atual;
  if (atual === null || atual <= 0) {
    return { barra: 0, variacao: null, bom: null, reduzir: null, menorEMelhor: true };
  }
  const variacao = Math.round(((atual - m.valor_alvo) / m.valor_alvo) * 100);
  const dentro = atual <= m.valor_alvo;
  return {
    barra: Math.min(100, Math.round((m.valor_alvo / atual) * 100)),
    variacao,
    bom: dentro,
    reduzir: dentro ? 0 : Math.round((1 - m.valor_alvo / atual) * 100),
    menorEMelhor: true,
  };
}

/** O valor já no formato do tipo: R$ 15.000,00 · 1.200 leads · 35%. */
export function formatarValorDaMeta(
  valor: number | null,
  tipo: TipoDeMeta,
  unidade: string,
  tag: string,
): string {
  if (valor === null) return "—";
  if (tipo === "moeda") {
    return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(valor);
  }
  if (tipo === "percentual") {
    return `${new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(valor)}%`;
  }
  const n = new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(valor);
  return unidade.trim() ? `${n} ${unidade.trim()}` : n;
}

/** Lê o que a pessoa digitou ("15.000,50", "R$ 1.500", "35,5%") como número. */
export function numeroDoTexto(texto: string): number | null {
  const m = texto.match(/-?\d[\d.,]*/);
  if (!m) return null;
  let s = m[0];
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** As fases, na ordem em que aparecem, com a faixa de semanas e a situação (feita/ativa/futura). */
export interface FaseDoCronograma {
  nome: string;
  inicio: number;
  fim: number;
  situacao: "feita" | "ativa" | "futura";
}

export function fasesDoCronograma(
  itens: readonly ItemDoCronograma[],
  semanaAtual: number | null,
): FaseDoCronograma[] {
  const mapa = new Map<string, ItemDoCronograma[]>();
  for (const i of itens) {
    if (i.arquivado) continue;
    const nome = i.fase.trim();
    if (!nome) continue;
    mapa.set(nome, [...(mapa.get(nome) ?? []), i]);
  }
  return [...mapa.entries()].map(([nome, lista]) => {
    const inicio = Math.min(...lista.map((i) => i.semana_inicio));
    const fim = Math.max(...lista.map((i) => i.semana_fim));
    const todasFeitas = lista.every((i) => i.status === "concluido");
    const algumaAndando = lista.some((i) => i.status === "andamento");
    const naJanela = semanaAtual !== null && semanaAtual >= inicio && semanaAtual <= fim;
    const situacao: FaseDoCronograma["situacao"] = todasFeitas
      ? "feita"
      : algumaAndando || naJanela
        ? "ativa"
        : "futura";
    return { nome, inicio, fim, situacao };
  });
}
