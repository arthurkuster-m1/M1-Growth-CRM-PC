/**
 * O PLANEJAMENTO DE CONTEÚDO (migration 0727): o que cada dia da semana pede, por período.
 *
 * Cada plano vale do seu `inicio` até a véspera do próximo. Mudar o plano cria outro a partir de hoje
 * (ou de um dia à frente): o que já passou continua com o plano que valia.
 *
 * Nada liga a peça à solicitação no banco. Quem atende é a peça que está NAQUELE DIA e no formato
 * pedido, então marcar a data na peça, no calendário ou na solicitação dá no mesmo.
 */
import { z } from "zod";

import {
  CANAIS,
  dia,
  FORMATOS,
  type FormatoDaPeca,
  type PecaResumida,
  type StatusDaPeca,
} from "@/lib/conteudo/pecas";
import { diaDaSemanaDaChave, somarDias } from "@/lib/inicio/datas";

/** 0 = domingo … 6 = sábado, a ordem das colunas do calendário. */
export const DIAS_DO_PLANO = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;
export const MAXIMO_NO_PLANO = 150;

const itemDoPlano = z
  .object({
    id: z.string().min(1).max(40),
    dia: z.number().int().min(0).max(6),
    /** `null` = qualquer formato atende. */
    formato: z.enum(FORMATOS).nullable(),
    linha_id: z.string().uuid().nullable(),
    canais: z.array(z.enum(CANAIS)).max(CANAIS.length),
  })
  .strict();
export type ItemDoPlano = z.infer<typeof itemDoPlano>;
const itensSchema = z.array(itemDoPlano).max(MAXIMO_NO_PLANO);

export const planoSchema = z
  .object({
    inicio: dia,
    nome: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .transform((v) => v || null),
    itens: itensSchema,
  })
  .strict();
export type EntradaDoPlano = z.input<typeof planoSchema>;

export interface PlanoDeConteudo {
  id: string;
  inicio: string;
  nome: string | null;
  itens: ItemDoPlano[];
}
export const COLUNAS_DO_PLANO = "id, inicio, nome, itens";

export function lerPlano(l: Record<string, unknown>): PlanoDeConteudo {
  const itens = itensSchema.safeParse(l.itens);
  return {
    id: String(l.id),
    inicio: String(l.inicio),
    nome: typeof l.nome === "string" && l.nome ? l.nome : null,
    itens: itens.success ? itens.data : [],
  };
}

export const porInicio = (planos: readonly PlanoDeConteudo[]): PlanoDeConteudo[] =>
  [...planos].sort((a, b) => a.inicio.localeCompare(b.inicio));

/** 0 = domingo. */
export const diaDoPlano = (data: string): number => (diaDaSemanaDaChave(data) + 1) % 7;
/** O domingo da semana de `data`. */
export const domingoDaSemana = (data: string): string => somarDias(data, -diaDoPlano(data));

/** O plano que vale no dia: o último que já tinha começado. */
export function planoDoDia(
  planos: readonly PlanoDeConteudo[],
  data: string,
): PlanoDeConteudo | undefined {
  return porInicio(planos).findLast((p) => p.inicio <= data);
}

export interface Solicitacao {
  item: ItemDoPlano;
  peca: PecaResumida | null;
}
export interface DiaPlanejado {
  solicitacoes: Solicitacao[];
  /** As peças do dia que nenhuma solicitação pediu. */
  extras: PecaResumida[];
}

/**
 * Casa as peças do dia com o que ele pede. Cada peça atende uma só. Da combinação mais exata para a
 * mais larga: a linha editorial é preferência, o formato é exigência.
 */
export function casarODia(
  itens: readonly ItemDoPlano[],
  pecas: readonly PecaResumida[],
  nomeDaLinha: (id: string) => string | undefined = () => undefined,
): DiaPlanejado {
  const livres = [...pecas];
  const escolhida = new Map<string, PecaResumida>();
  const mesmaLinha = (i: ItemDoPlano, p: PecaResumida) =>
    i.linha_id !== null &&
    p.linha_editorial !== null &&
    nomeDaLinha(i.linha_id) === p.linha_editorial;
  const mesmoFormato = (i: ItemDoPlano, p: PecaResumida) =>
    i.formato !== null && i.formato === p.formato;
  const rodadas: Array<(i: ItemDoPlano, p: PecaResumida) => boolean> = [
    (i, p) => mesmoFormato(i, p) && mesmaLinha(i, p),
    (i, p) => mesmoFormato(i, p) && i.linha_id === null,
    mesmoFormato,
    (i, p) => i.formato === null && mesmaLinha(i, p),
    (i) => i.formato === null,
  ];
  for (const serve of rodadas) {
    for (const item of itens) {
      if (escolhida.has(item.id)) continue;
      const n = livres.findIndex((p) => serve(item, p));
      if (n >= 0) escolhida.set(item.id, livres.splice(n, 1)[0]!);
    }
  }
  return {
    solicitacoes: itens.map((item) => ({ item, peca: escolhida.get(item.id) ?? null })),
    extras: livres,
  };
}

export type PecasPorDia = ReadonlyMap<string, readonly PecaResumida[]>;
/** As peças de cada dia. Ideia ainda não é peça: não atende nada. */
export function agruparPorDia(pecas: readonly PecaResumida[]): Map<string, PecaResumida[]> {
  const mapa = new Map<string, PecaResumida[]>();
  for (const p of pecas) {
    if (!p.data_prevista || p.status === "ideia") continue;
    const doDia = mapa.get(p.data_prevista);
    if (doDia) doDia.push(p);
    else mapa.set(p.data_prevista, [p]);
  }
  return mapa;
}

export function diaPlanejado(
  planos: readonly PlanoDeConteudo[],
  porDia: PecasPorDia,
  data: string,
  nomeDaLinha?: (id: string) => string | undefined,
): DiaPlanejado {
  const itens = planoDoDia(planos, data)?.itens.filter((i) => i.dia === diaDoPlano(data)) ?? [];
  return casarODia(itens, porDia.get(data) ?? [], nomeDaLinha);
}

const PUBLICADAS: readonly StatusDaPeca[] = ["no_ar", "pausado", "validado"];

export interface Periodo {
  plano: PlanoDeConteudo;
  /** O último dia dele; `null` = sem fim marcado. */
  fim: string | null;
  porSemana: number;
  /** Do começo até hoje (ou até o fim, se já acabou). */
  pedidas: number;
  atendidas: number;
  publicadas: number;
  /** As peças com data dentro do período, para comparar os números. */
  pecas: PecaResumida[];
}

/** Os períodos, do mais novo para o mais antigo, com quanto de cada plano foi cumprido. */
export function periodosDoPlano(
  planos: readonly PlanoDeConteudo[],
  porDia: PecasPorDia,
  hoje: string,
): Periodo[] {
  const ordem = porInicio(planos);
  return ordem
    .map((plano, i) => {
      const proximo = ordem[i + 1];
      const fim = proximo ? somarDias(proximo.inicio, -1) : null;
      const p: Periodo = {
        plano,
        fim,
        porSemana: plano.itens.length,
        pedidas: 0,
        atendidas: 0,
        publicadas: 0,
        pecas: [],
      };
      const ate = fim !== null && fim < hoje ? fim : hoje;
      for (let d = plano.inicio; d <= ate; d = somarDias(d, 1)) {
        p.pecas.push(...(porDia.get(d) ?? []));
        for (const s of diaPlanejado([plano], porDia, d).solicitacoes) {
          p.pedidas += 1;
          if (s.peca) p.atendidas += 1;
          if (s.peca && PUBLICADAS.includes(s.peca.status)) p.publicadas += 1;
        }
      }
      return p;
    })
    .reverse();
}

/** Os próximos dias que ainda pedem uma peça deste formato. */
export function diasQuePedem(
  planos: readonly PlanoDeConteudo[],
  porDia: PecasPorDia,
  formato: FormatoDaPeca | null,
  aPartirDe: string,
  quantos = 4,
): string[] {
  const dias: string[] = [];
  for (let n = 0; n < 42 && dias.length < quantos; n++) {
    const d = somarDias(aPartirDe, n);
    const falta = diaPlanejado(planos, porDia, d).solicitacoes.some(
      (s) => !s.peca && (s.item.formato === null || s.item.formato === formato),
    );
    if (falta) dias.push(d);
  }
  return dias;
}
