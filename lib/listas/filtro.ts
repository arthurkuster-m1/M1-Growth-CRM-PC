/**
 * O FILTRO DE CLIENTES: a regra das listas automáticas e dos gatilhos «Cliente sumido» e «Clientes de uma lista».
 * Puro (roda no navegador e no servidor). Todos os critérios preenchidos precisam valer.
 */
import { z } from "zod";

import {
  grupoEmFrase,
  grupoSchema,
  novaRegra,
  passaNoGrupo,
  temRegra,
  type ChaveDoCampo,
  type Dados,
  type Regra,
} from "./regras";

export const MAX_DIAS = 3650;
const dias = z.number().int().min(1).max(MAX_DIAS).nullable().default(null);
const tags = z.array(z.string().trim().min(1).max(60)).max(20).default([]);

export const filtroSchema = z.strictObject({
  compra: z.enum(["qualquer", "ja_comprou", "nunca_comprou"]).default("qualquer"),
  /** Só quem comprou dentro deste prazo. */
  comprou_ate_dias: dias,
  /** Tira quem comprou dentro deste prazo. */
  sem_compra_ha_dias: dias,
  /** Sem mensagem dele, visita nem compra há pelo menos N dias. */
  sumido_ha_dias: dias,
  /** Parcela vencida há pelo menos N dias (1 = venceu ontem ou antes). */
  parcela_atrasada_ha_dias: dias,
  agendamento: z.enum(["qualquer", "sem_marcado", "com_marcado"]).default("qualquer"),
  com_alguma_tag: tags,
  sem_tags: tags,
  /** Só os leads desta campanha. */
  campanha_id: z.string().uuid().nullable().default(null),
  /** Em que pé a abordagem está (só vale com `campanha_id`). */
  abordagem: z.enum(["qualquer", "nao_abordado", "sem_resposta", "respondeu"]).default("qualquer"),
  /** As regras livres (`regras.ts`). Valem junto com os critérios acima. */
  regras: grupoSchema.optional(),
});
export type Filtro = z.infer<typeof filtroSchema>;

export const FILTRO_VAZIO: Filtro = filtroSchema.parse({});

/** Sem nenhum critério, o filtro pegaria a base inteira: ninguém pede isso sem querer. */
export function filtroEstaVazio(f: Filtro): boolean {
  return (
    f.compra === "qualquer" &&
    f.agendamento === "qualquer" &&
    !f.comprou_ate_dias &&
    !f.sem_compra_ha_dias &&
    !f.sumido_ha_dias &&
    !f.parcela_atrasada_ha_dias &&
    f.com_alguma_tag.length === 0 &&
    f.sem_tags.length === 0 &&
    !f.campanha_id &&
    !temRegra(f.regras)
  );
}

/** O que se sabe de cada cliente. Datas em ISO (`AAAA-MM-DD` ou com hora). */
export interface FatosDoCliente {
  id: string;
  tags: string[];
  criado_em: string;
  compras: number;
  ultima_compra: string | null;
  ultima_mensagem_dele: string | null;
  ultima_visita: string | null;
  tem_agendamento: boolean;
  /** Vencimento da parcela em aberto mais antiga já vencida. */
  atrasada_desde: string | null;
  nome?: string;
  telefone?: string | null;
  /** Só quando alguma regra pede (`dados.ts`). */
  dados?: Dados;
  /** As campanhas pedidas em que ele é lead (`comCampanhas`). */
  campanhas?: Record<string, { abordado: boolean; respondeu: boolean }>;
}

const DIA_MS = 86_400_000;

/** Dias inteiros entre a data e agora. */
const haDias = (data: string, agora: Date) =>
  Math.floor((agora.getTime() - Date.parse(data)) / DIA_MS);

/** A última vez que o cliente apareceu: mensagem dele, visita ou compra; sem nada, o cadastro. */
export function ultimoContato(c: FatosDoCliente): string {
  const datas = [c.ultima_mensagem_dele, c.ultima_visita, c.ultima_compra].filter(
    (d): d is string => !!d && !Number.isNaN(Date.parse(d)),
  );
  if (datas.length === 0) return c.criado_em;
  return datas.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
}

export function passaNoFiltro(c: FatosDoCliente, f: Filtro, agora: Date): boolean {
  if (f.campanha_id) {
    const na = c.campanhas?.[f.campanha_id];
    if (!na) return false;
    if (f.abordagem === "nao_abordado" && na.abordado) return false;
    if (f.abordagem === "sem_resposta" && (!na.abordado || na.respondeu)) return false;
    if (f.abordagem === "respondeu" && !na.respondeu) return false;
  }
  if (f.compra === "ja_comprou" && c.compras < 1) return false;
  if (f.compra === "nunca_comprou" && c.compras > 0) return false;
  if (f.comprou_ate_dias) {
    if (!c.ultima_compra || haDias(c.ultima_compra, agora) > f.comprou_ate_dias) return false;
  }
  if (f.sem_compra_ha_dias) {
    if (c.ultima_compra && haDias(c.ultima_compra, agora) < f.sem_compra_ha_dias) return false;
  }
  if (f.sumido_ha_dias && haDias(ultimoContato(c), agora) < f.sumido_ha_dias) return false;
  if (f.parcela_atrasada_ha_dias) {
    if (!c.atrasada_desde || haDias(c.atrasada_desde, agora) < f.parcela_atrasada_ha_dias) {
      return false;
    }
  }
  if (f.agendamento === "sem_marcado" && c.tem_agendamento) return false;
  if (f.agendamento === "com_marcado" && !c.tem_agendamento) return false;
  if (f.com_alguma_tag.length > 0 || f.sem_tags.length > 0) {
    const tem = new Set(c.tags.map((t) => t.toLowerCase()));
    if (f.com_alguma_tag.length && !f.com_alguma_tag.some((t) => tem.has(t.toLowerCase()))) {
      return false;
    }
    if (f.sem_tags.some((t) => tem.has(t.toLowerCase()))) return false;
  }
  return passaNoGrupo(c, f.regras, agora);
}

const plural = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** O filtro em uma linha que se lê. */
export function filtroEmFrase(f: Filtro): string {
  const partes = [
    f.campanha_id ? "leads de uma campanha" : null,
    f.campanha_id && f.abordagem === "nao_abordado" ? "ainda não abordados" : null,
    f.campanha_id && f.abordagem === "sem_resposta" ? "abordados sem resposta" : null,
    f.campanha_id && f.abordagem === "respondeu" ? "que responderam" : null,
    f.compra === "ja_comprou" ? "já comprou" : null,
    f.compra === "nunca_comprou" ? "nunca comprou" : null,
    f.comprou_ate_dias ? `comprou nos últimos ${plural(f.comprou_ate_dias)}` : null,
    f.sem_compra_ha_dias ? `sem compra nos últimos ${plural(f.sem_compra_ha_dias)}` : null,
    f.sumido_ha_dias ? `sumido há ${plural(f.sumido_ha_dias)}` : null,
    f.parcela_atrasada_ha_dias
      ? `parcela atrasada há ${plural(f.parcela_atrasada_ha_dias)} ou mais`
      : null,
    f.agendamento === "sem_marcado" ? "sem horário marcado" : null,
    f.agendamento === "com_marcado" ? "com horário marcado" : null,
    f.com_alguma_tag.length ? `com a tag ${f.com_alguma_tag.join(" ou ")}` : null,
    f.sem_tags.length ? `sem a tag ${f.sem_tags.join(", ")}` : null,
    grupoEmFrase(f.regras) || null,
  ].filter(Boolean);
  return partes.join(" · ");
}

/**
 * Os critérios antigos viram regras, para a tela editar tudo num lugar só. Campanha e situação da
 * abordagem continuam como estão (os disparos das campanhas dependem delas). `manterSumido`: o
 * gatilho «Cliente sumido» pergunta esse tempo à parte.
 */
export function paraRegras(f: Filtro, manterSumido = false): Filtro {
  const r = (campo: ChaveDoCampo, op: string, resto: Partial<Regra> = {}): Regra => ({
    ...novaRegra(campo),
    op,
    ...resto,
  });
  const antigas: Regra[] = [];
  if (f.compra === "ja_comprou") antigas.push(r("compras_qtd", "pelo_menos", { numero: 1 }));
  if (f.compra === "nunca_comprou") antigas.push(r("compras_qtd", "igual", { numero: 0 }));
  if (f.comprou_ate_dias) {
    antigas.push(r("ultima_compra", "ha_menos", { dias: f.comprou_ate_dias }));
  }
  if (f.sem_compra_ha_dias) {
    antigas.push(r("compras_qtd", "igual", { numero: 0, dias: f.sem_compra_ha_dias }));
  }
  if (f.sumido_ha_dias && !manterSumido) {
    antigas.push(r("sem_sinal", "ha_mais", { dias: f.sumido_ha_dias }));
  }
  if (f.parcela_atrasada_ha_dias) {
    antigas.push(r("parcela_atrasada", "ha_mais", { dias: f.parcela_atrasada_ha_dias }));
  }
  if (f.agendamento === "sem_marcado") antigas.push(r("horario_marcado", "nenhum"));
  if (f.agendamento === "com_marcado") antigas.push(r("horario_marcado", "algum"));
  if (f.com_alguma_tag.length) antigas.push(r("tag", "um_de", { valores: f.com_alguma_tag }));
  if (f.sem_tags.length) antigas.push(r("tag", "nenhum_de", { valores: f.sem_tags }));
  if (antigas.length === 0) return f;

  const atuais = f.regras;
  // Regras em «qualquer uma» viram um grupo, para continuar valendo junto com as antigas.
  const depois =
    !atuais || atuais.itens.length === 0
      ? []
      : atuais.juncao === "todas"
        ? atuais.itens
        : [{ juncao: "qualquer" as const, itens: atuais.itens.filter((i) => "campo" in i) }];
  return {
    ...FILTRO_VAZIO,
    campanha_id: f.campanha_id,
    abordagem: f.abordagem,
    sumido_ha_dias: manterSumido ? f.sumido_ha_dias : null,
    regras: { juncao: "todas", itens: [...antigas, ...depois] },
  };
}

// ─── os dois gatilhos ────────────────────────────────────────────────────────

export const GATILHO_SUMIDO = "contact.inactive";
export const GATILHO_DA_LISTA = "contact.in_list";

/** O que o gatilho guarda em `params.config`. */
export const gatilhoDeClientesSchema = z.object({
  /** Só em `contact.in_list`: a lista. Vazio = vale o filtro daqui. */
  lista_id: z.string().uuid().nullable().default(null),
  filtro: filtroSchema.default(FILTRO_VAZIO),
  /** 0 = uma vez só (no «sumido», uma vez a cada vez que ele some de novo). */
  repetir_dias: z.number().int().min(0).max(MAX_DIAS).default(0),
  /** Quantas pessoas começar por dia, espalhadas das 9h às 18h. Vazio = sem este limite. */
  por_dia: z.number().int().min(1).max(1000).nullable().default(null),
});
export type GatilhoDeClientes = z.infer<typeof gatilhoDeClientesSchema>;

export function lerGatilhoDeClientes(evento: string, bruto: unknown): GatilhoDeClientes | null {
  const lido = gatilhoDeClientesSchema.safeParse(bruto ?? {});
  if (!lido.success) return null;
  const g = lido.data;
  if (evento === GATILHO_SUMIDO) return g.filtro.sumido_ha_dias ? g : null;
  return g.lista_id || !filtroEstaVazio(g.filtro) ? g : null;
}

export interface Disparo {
  ancora: string;
  em: string;
}

/**
 * Este cliente começa a automação agora? Nunca começou: sim. «Sumido» que apareceu e sumiu de novo: sim (a âncora,
 * o último contato, mudou). Fora isso, só se pediu para repetir e o prazo passou.
 */
export function deveDisparar(
  anterior: Disparo | undefined,
  ancora: string,
  repetirDias: number,
  agora: Date,
): boolean {
  if (!anterior) return true;
  if (ancora && anterior.ancora !== ancora) return true;
  return repetirDias > 0 && haDias(anterior.em, agora) >= repetirDias;
}

export const HORAS_DE_ENVIO = { de: 9, ate: 18 };

/** Quantas começar NESTA hora para cumprir o limite do dia sem despejar tudo de manhã. */
export function cotaDaHora(porDia: number, jaHoje: number, horaLocal: number): number {
  if (horaLocal < HORAS_DE_ENVIO.de || horaLocal >= HORAS_DE_ENVIO.ate) return 0;
  const porHora = Math.ceil(porDia / (HORAS_DE_ENVIO.ate - HORAS_DE_ENVIO.de));
  return Math.max(0, Math.min(porHora, porDia - jaHoje));
}
