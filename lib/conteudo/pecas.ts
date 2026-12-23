/**
 * AS PEÇAS DE CONTEÚDO — o vocabulário, a validação e as passagens de status (migration 0722).
 *
 * A ideia e a peça são a MESMA linha: "virar peça" só muda o status de `ideia` para `rascunho`.
 * O texto fica travado enquanto o cliente analisa e depois de aprovado: para mudar, a peça volta a
 * rascunho e pede um novo ok. Cada envio sobe a `versao`, e a aprovação vale para uma versão só.
 */
import { z } from "zod";

import {
  documentoOuBlocosSchema,
  lerDocumento,
  semAnotacoes,
  type Documento,
} from "@/lib/anotacoes/documento";
import { etapasSchema } from "@/lib/conteudo/etapas";
import { NOME_DE_IMAGEM } from "@/lib/marketing/blocos";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";

export const STATUS_DA_PECA = [
  "ideia",
  "rascunho",
  "em_revisao",
  "ajuste_pedido",
  "aprovado",
  "programado",
  "no_ar",
  "pausado",
  "validado",
] as const;
export type StatusDaPeca = (typeof STATUS_DA_PECA)[number];

export const FORMATOS = [
  "video_curto",
  "video_longo",
  "carrossel",
  "imagem",
  "texto",
  "stories",
] as const;
export type FormatoDaPeca = (typeof FORMATOS)[number];

export const CANAIS = [
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "linkedin",
  "threads",
  "x",
  "pinterest",
  "blog",
  "email",
] as const;
export type CanalDaPeca = (typeof CANAIS)[number];

export const ORIGENS = ["radar", "gancho_vencedor", "cliente", "agencia"] as const;
export type OrigemDaPeca = (typeof ORIGENS)[number];

export const PRIORIDADES = ["alta", "media", "baixa"] as const;
export type PrioridadeDaPeca = (typeof PRIORIDADES)[number];

/** Como a peça vai ser feita: decide o que o arquivo pede para a IA. */
export const PRODUCOES = ["gravado", "animacao", "video_3d", "video_ia", "arte"] as const;
export type ProducaoDaPeca = (typeof PRODUCOES)[number];

interface Opcao<T extends string> {
  id: T;
  rotulo: string;
  cor: CorDaOpcao;
}

export const OPCOES_DE_STATUS: readonly Opcao<StatusDaPeca>[] = [
  { id: "ideia", rotulo: "Ideia", cor: "gray" },
  { id: "rascunho", rotulo: "Rascunho", cor: "brown" },
  { id: "em_revisao", rotulo: "Em revisão", cor: "yellow" },
  { id: "ajuste_pedido", rotulo: "Ajuste pedido", cor: "orange" },
  { id: "aprovado", rotulo: "Aprovado", cor: "blue" },
  { id: "programado", rotulo: "Programado", cor: "pink" },
  { id: "no_ar", rotulo: "No ar", cor: "green" },
  { id: "pausado", rotulo: "Pausado", cor: "red" },
  { id: "validado", rotulo: "Validado", cor: "purple" },
];
export const OPCOES_DE_FORMATO: readonly Opcao<FormatoDaPeca>[] = [
  { id: "video_curto", rotulo: "Vídeo curto", cor: "pink" },
  { id: "video_longo", rotulo: "Vídeo longo", cor: "purple" },
  { id: "carrossel", rotulo: "Carrossel", cor: "blue" },
  { id: "imagem", rotulo: "Imagem", cor: "green" },
  { id: "texto", rotulo: "Texto", cor: "gray" },
  { id: "stories", rotulo: "Stories", cor: "orange" },
];
export const OPCOES_DE_CANAL: readonly Opcao<CanalDaPeca>[] = [
  { id: "instagram", rotulo: "Instagram", cor: "pink" },
  { id: "facebook", rotulo: "Facebook", cor: "blue" },
  { id: "tiktok", rotulo: "TikTok", cor: "gray" },
  { id: "youtube", rotulo: "YouTube", cor: "red" },
  { id: "linkedin", rotulo: "LinkedIn", cor: "blue" },
  { id: "threads", rotulo: "Threads", cor: "gray" },
  { id: "x", rotulo: "X", cor: "gray" },
  { id: "pinterest", rotulo: "Pinterest", cor: "red" },
  { id: "blog", rotulo: "Blog ou site", cor: "green" },
  { id: "email", rotulo: "E-mail", cor: "yellow" },
];
export const OPCOES_DE_ORIGEM: readonly Opcao<OrigemDaPeca>[] = [
  { id: "radar", rotulo: "Radar", cor: "blue" },
  { id: "gancho_vencedor", rotulo: "Gancho que venceu", cor: "green" },
  { id: "cliente", rotulo: "Cliente", cor: "orange" },
  { id: "agencia", rotulo: "Agência", cor: "purple" },
];
export const OPCOES_DE_PRIORIDADE: readonly Opcao<PrioridadeDaPeca>[] = [
  { id: "alta", rotulo: "Alta", cor: "red" },
  { id: "media", rotulo: "Média", cor: "yellow" },
  { id: "baixa", rotulo: "Baixa", cor: "gray" },
];

/** A sigla de cada formato no ID. Sem formato definido ainda: CT, de conteúdo. */
const SIGLAS: Record<FormatoDaPeca, string> = {
  video_curto: "VC",
  video_longo: "VL",
  carrossel: "CR",
  imagem: "IM",
  texto: "TX",
  stories: "ST",
};
/**
 * O ID que a pessoa lê: "VC-0014". O número é o menor livre na empresa (o de uma peça excluída
 * volta a ser usado); a sigla acompanha o formato. Por isso "14" sozinho já acha a peça.
 */
export const codigoDaPeca = (p: { numero: number; formato: FormatoDaPeca | null }): string =>
  `${p.formato ? SIGLAS[p.formato] : "CT"}-${String(p.numero).padStart(4, "0")}`;

export function opcaoDe<T extends string>(
  opcoes: readonly Opcao<T>[],
  id: string | null | undefined,
): Opcao<T> | undefined {
  return opcoes.find((o) => o.id === id);
}

/** O que o cliente enxerga direto na peça. "Ajuste pedido" ele vê pela cópia do que foi enviado. */
export const VISIVEIS_AO_CLIENTE: readonly StatusDaPeca[] = [
  "em_revisao",
  "aprovado",
  "programado",
  "no_ar",
  "pausado",
  "validado",
];

/** Só nestes o conteúdo (título, formato, redes, texto e criativos) pode mudar. */
export const COM_TEXTO_ABERTO: readonly StatusDaPeca[] = ["ideia", "rascunho", "ajuste_pedido"];
export const textoAberto = (status: StatusDaPeca): boolean => COM_TEXTO_ABERTO.includes(status);

export const CAMPOS_TRAVADOS = [
  "titulo",
  "formato",
  "canais",
  "blocos",
  "legenda",
  "criativos",
] as const;

// ── Passagens de status ─────────────────────────────────────────────────────────────────────────

export interface Passagem {
  de: readonly StatusDaPeca[];
  para: StatusDaPeca;
  /** O cliente (qualquer pessoa da empresa) também pode; as demais são da agência. */
  doCliente?: boolean;
}

export const PASSAGENS = {
  virar_peca: { de: ["ideia"], para: "rascunho" },
  voltar_para_ideia: { de: ["rascunho"], para: "ideia" },
  enviar: { de: ["rascunho", "ajuste_pedido"], para: "em_revisao" },
  voltar_para_rascunho: {
    de: ["em_revisao", "ajuste_pedido", "aprovado", "programado", "pausado"],
    para: "rascunho",
  },
  aprovar: { de: ["em_revisao"], para: "aprovado", doCliente: true },
  pedir_ajuste: { de: ["em_revisao"], para: "ajuste_pedido", doCliente: true },
  // Programado: já está agendado na própria rede, esperando a hora de sair.
  programar: { de: ["aprovado"], para: "programado" },
  desprogramar: { de: ["programado"], para: "aprovado" },
  por_no_ar: { de: ["aprovado", "programado", "pausado"], para: "no_ar" },
  tirar_do_ar: { de: ["no_ar"], para: "aprovado" },
  pausar: { de: ["no_ar", "validado"], para: "pausado" },
  validar: { de: ["no_ar"], para: "validado" },
} as const satisfies Record<string, Passagem>;
export type AcaoDaPeca = keyof typeof PASSAGENS;
export const ACOES_DA_PECA = Object.keys(PASSAGENS) as [AcaoDaPeca, ...AcaoDaPeca[]];

export const passagem = (acao: AcaoDaPeca): Passagem => PASSAGENS[acao];
export const podePassar = (acao: AcaoDaPeca, de: StatusDaPeca): boolean =>
  passagem(acao).de.includes(de);

/** A agência também pode pôr a peça em qualquer etapa, direto na lista de status. */
export const trocaDeStatusSchema = z.object({ para: z.enum(STATUS_DA_PECA) }).strict();

// ── Validação ───────────────────────────────────────────────────────────────────────────────────

export const linkSeguro = z
  .string()
  .trim()
  .max(1000)
  .refine((u) => {
    try {
      return new URL(u).protocol === "https:";
    } catch {
      return false;
    }
  }, "O link precisa começar com https://");

export const criativoSchema = z.discriminatedUnion("tipo", [
  z.object({
    id: z.string().min(1).max(40),
    tipo: z.literal("imagem"),
    arquivo: z.string().regex(NOME_DE_IMAGEM),
  }),
  z.object({ id: z.string().min(1).max(40), tipo: z.literal("video"), url: linkSeguro }),
]);
export type CriativoDaPeca = z.infer<typeof criativoSchema>;
export const MAXIMO_DE_CRIATIVOS = 20;

export const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => {
    const data = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === d;
  });

/** Guarda o texto como foi escrito; só espaços em branco é o mesmo que vazio. */
const textoOuNada = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .transform((v) => (v?.trim() ? v : null));

const campos = {
  titulo: z.string().trim().min(1).max(255),
  formato: z.enum(FORMATOS).nullable(),
  canais: z.array(z.enum(CANAIS)).max(CANAIS.length),
  linha_editorial: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .transform((v) => v || null),
  origem: z.enum(ORIGENS).nullable(),
  prioridade: z.enum(PRIORIDADES).nullable(),
  data_prevista: dia.nullable(),
  /** A hora de postar (0733), "HH:MM" no fuso da empresa. */
  hora_prevista: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  /** O documento do editor de anotações. Os blocos do formato antigo também entram, convertidos. */
  blocos: documentoOuBlocosSchema,
  legenda: textoOuNada(10_000),
  criativos: z.array(criativoSchema).max(MAXIMO_DE_CRIATIVOS),
  producao: z.enum(PRODUCOES).nullable(),
  /** O recado para a IA. Interno: não aparece para o cliente. */
  instrucoes: textoOuNada(20_000),
  /** O gancho do banco que a peça usa. Interno: não aparece para o cliente. */
  gancho_id: z.string().uuid().nullable(),
  /** As marcas de "pronto/feito" (0730). Internas: não aparecem para o cliente. */
  etapas: etapasSchema,
  legenda_limite: z.number().int().min(1).max(10_000).nullable(),
};

export const novaPecaSchema = z
  .object(campos)
  .partial()
  .extend({ titulo: campos.titulo, status: z.enum(["ideia", "rascunho"]).default("ideia") })
  .strict();

/** Várias ideias de uma vez, já lidas do texto colado (`importar-ideias.ts`). */
export const MAXIMO_DE_IDEIAS = 300;
export const importacaoDeIdeiasSchema = z
  .object({
    ideias: z
      .array(
        z
          .object(campos)
          .pick({
            titulo: true,
            formato: true,
            canais: true,
            linha_editorial: true,
            origem: true,
            prioridade: true,
            data_prevista: true,
            blocos: true,
            legenda: true,
          })
          .strict(),
      )
      .min(1)
      .max(MAXIMO_DE_IDEIAS),
  })
  .strict();
export type IdeiaImportada = z.input<typeof importacaoDeIdeiasSchema>["ideias"][number];

export const edicaoDaPecaSchema = z
  .object({ ...campos, position: z.number().finite() })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0);
export type EdicaoDaPeca = z.input<typeof edicaoDaPecaSchema>;

export const mudancaDeStatusSchema = z
  .object({
    acao: z.enum(ACOES_DA_PECA),
    /** O que a pessoa tinha na tela: aprovar ou pedir ajuste vale só para esta versão. */
    versao: z.number().int().nonnegative().optional(),
    comentario: z.string().trim().max(4000).optional(),
  })
  .strict()
  .refine((o) => o.acao !== "pedir_ajuste" || Boolean(o.comentario), {
    message: "Escreva o que precisa mudar.",
  })
  .refine((o) => !passagem(o.acao).doCliente || o.versao !== undefined);

// ── Do banco para a tela ────────────────────────────────────────────────────────────────────────

/** A peça nas listas (sem o texto, que pode ser grande). */
export interface PecaResumida {
  id: string;
  /** O número do ID, dado pelo banco. A tela mostra `codigoDaPeca`. */
  numero: number;
  titulo: string;
  status: StatusDaPeca;
  formato: FormatoDaPeca | null;
  canais: CanalDaPeca[];
  linha_editorial: string | null;
  /** `null` também para o cliente, que não recebe os campos internos. */
  origem: OrigemDaPeca | null;
  prioridade: PrioridadeDaPeca | null;
  data_prevista: string | null;
  versao: number;
  enviado_em: string | null;
  aprovado_em: string | null;
  aprovado_pela_agencia: boolean;
  position: number;
}
export interface Peca extends PecaResumida {
  /** O roteiro, com as anotações no meio (que o cliente não recebe). */
  blocos: Documento;
  legenda: string | null;
  criativos: CriativoDaPeca[];
  /** `null` também para o cliente. */
  producao: ProducaoDaPeca | null;
  instrucoes: string | null;
}
export interface RegistroDaPeca {
  id: string;
  tipo: "envio" | "aprovacao" | "ajuste";
  versao: number;
  comentario: string | null;
  pela_agencia: boolean;
  autor_nome: string;
  created_at: string;
}

export const COLUNAS_RESUMIDAS =
  "id, numero, titulo, status, formato, canais, linha_editorial, origem, prioridade, data_prevista, versao, enviado_em, aprovado_em, aprovado_pela_agencia, position";
export const COLUNAS_DA_PECA = `${COLUNAS_RESUMIDAS}, blocos, legenda, criativos, producao, instrucoes`;

const texto = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const umDe = <T extends string>(lista: readonly T[], v: unknown): T | null =>
  lista.includes(v as T) ? (v as T) : null;

export function resumoDaLinha(l: Record<string, unknown>): PecaResumida {
  return {
    id: String(l.id),
    numero: Number(l.numero ?? 0),
    titulo: String(l.titulo ?? ""),
    status: umDe(STATUS_DA_PECA, l.status) ?? "rascunho",
    formato: umDe(FORMATOS, l.formato),
    canais: Array.isArray(l.canais)
      ? CANAIS.filter((c) => (l.canais as unknown[]).includes(c))
      : [],
    linha_editorial: texto(l.linha_editorial),
    origem: umDe(ORIGENS, l.origem),
    prioridade: umDe(PRIORIDADES, l.prioridade),
    data_prevista: texto(l.data_prevista),
    versao: Number(l.versao ?? 0),
    enviado_em: texto(l.enviado_em),
    aprovado_em: texto(l.aprovado_em),
    aprovado_pela_agencia: l.aprovado_pela_agencia === true,
    position: Number(l.position ?? 0),
  };
}

export function lerCriativos(bruto: unknown): CriativoDaPeca[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.flatMap((c) => {
    const r = criativoSchema.safeParse(c);
    return r.success ? [r.data] : [];
  });
}

export function pecaDaLinha(l: Record<string, unknown>): Peca {
  return {
    ...resumoDaLinha(l),
    blocos: lerDocumento(l.blocos),
    legenda: texto(l.legenda),
    criativos: lerCriativos(l.criativos),
    producao: umDe(PRODUCOES, l.producao),
    instrucoes: texto(l.instrucoes),
  };
}

/** O que o cliente recebe no envio: guardado no histórico, não muda mais. */
export function copiaParaOCliente(p: Peca) {
  return {
    titulo: p.titulo,
    formato: p.formato,
    canais: p.canais,
    linha_editorial: p.linha_editorial,
    blocos: semAnotacoes(p.blocos),
    legenda: p.legenda,
    criativos: p.criativos,
  };
}

/** A peça em ajuste, como o cliente a vê: a cópia do que foi enviado, nunca o texto em mudança. */
export function comACopia(
  linha: Record<string, unknown>,
  copia: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...linha,
    titulo: copia.titulo,
    formato: copia.formato,
    canais: copia.canais,
    linha_editorial: copia.linha_editorial,
    blocos: copia.blocos,
    legenda: copia.legenda,
    criativos: copia.criativos,
  };
}

/** Origem e prioridade são da organização interna da agência: não vão para o cliente. */
export const semCamposInternos = <T extends PecaResumida>(p: T): T => ({
  ...p,
  origem: null,
  prioridade: null,
});

/** A peça inteira como o cliente a recebe: sem as anotações nem o recado para a IA. */
export const pecaParaOCliente = (p: Peca): Peca => ({
  ...semCamposInternos(p),
  blocos: semAnotacoes(p.blocos),
  producao: null,
  instrucoes: null,
});
