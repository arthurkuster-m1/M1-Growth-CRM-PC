import { z } from "zod";

import { documentoSchema, lerDocumento, type Documento } from "@/lib/anotacoes/documento";
import { IDS_DOS_ESTILOS, type IdDoEstilo } from "@/lib/marketing/estilos-de-lp";
import { agendaDaPaginaSchema } from "@/lib/marketing/agenda-da-pagina";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";

/**
 * A CENTRAL DE LANDING PAGES (migration 0740): a ficha única de cada página da empresa, com ou sem
 * campanha. O LINK é a identidade: a LP cadastrada numa campanha com o mesmo link é esta mesma
 * página (quem liga as duas é o banco). Só a agência (gerente ou acima) lê e escreve.
 *
 * ⚠️ A FORMA de `STATUS_DA_PAGINA` é requisito de instrumento (extrator do vocabulário banco×TS).
 */
export const STATUS_DA_PAGINA = ["ideia", "construcao", "no_ar", "pausada", "encerrada"] as const;
export type StatusDaPagina = (typeof STATUS_DA_PAGINA)[number];

export const OPCOES_DE_STATUS_DA_PAGINA: { id: StatusDaPagina; rotulo: string; cor: CorDaOpcao }[] =
  [
    { id: "ideia", rotulo: "Ideia", cor: "purple" },
    { id: "construcao", rotulo: "Em construção", cor: "yellow" },
    { id: "no_ar", rotulo: "No ar", cor: "green" },
    { id: "pausada", rotulo: "Pausada", cor: "orange" },
    { id: "encerrada", rotulo: "Encerrada", cor: "gray" },
  ];

export const TIPOS_DE_SECAO = [
  "topo",
  "dor",
  "beneficios",
  "como_funciona",
  "prova",
  "oferta",
  "sobre",
  "perguntas",
  "formulario",
  "rodape",
  "capa",
  "pergunta",
  "contato",
  "agenda",
  "mensagem",
  "final",
  "livre",
] as const;
export type TipoDeSecao = (typeof TIPOS_DE_SECAO)[number];

export const DISPOSICOES = ["centro", "imagem_direita", "imagem_esquerda", "cartoes"] as const;
export type Disposicao = (typeof DISPOSICOES)[number];

/** Telas de um passo só (quiz, conversa, agenda): têm campos próprios e não têm disposição. */
export const TIPOS_DE_PASSO: readonly TipoDeSecao[] = [
  "capa",
  "pergunta",
  "contato",
  "agenda",
  "mensagem",
  "final",
];

/** O que a pessoa escreveu é o texto final ou só a ideia, para a IA escrever? */
export const MODOS_DO_TEXTO = ["exato", "ideia"] as const;
export type ModoDoTexto = (typeof MODOS_DO_TEXTO)[number];
export const TIPOS_DE_RESPOSTA = [
  "texto",
  "whatsapp",
  "email",
  "numero",
  "escolha",
  "varias",
] as const;
export type TipoDeResposta = (typeof TIPOS_DE_RESPOSTA)[number];
export const LIMITE_DE_OPCOES = 20;

const secaoSchema = z.object({
  id: z.string().min(1).max(64),
  tipo: z.enum(TIPOS_DE_SECAO),
  titulo: z.string().max(300),
  /** O que está escrito na seção. */
  texto: z.string().max(10_000),
  /** Como ela é: imagens, cores, movimento, referências. */
  visual: z.string().max(4_000),
  disposicao: z.enum(DISPOSICOES),
  modo: z.enum(MODOS_DO_TEXTO).optional(),
  /** O texto do botão. */
  botao: z.string().max(200).optional(),
  /** Só na capa: a linha que diz para quem é. */
  para_quem: z.string().max(600).optional(),
  /** Só na pergunta e na mensagem. */
  resposta: z.enum(TIPOS_DE_RESPOSTA).optional(),
  /** `fora`: quem escolhe esta opção não se encaixa no perfil. */
  opcoes: z
    .array(z.object({ texto: z.string().max(300), fora: z.boolean().optional() }))
    .max(LIMITE_DE_OPCOES)
    .optional(),
});
export type SecaoDaPagina = z.infer<typeof secaoSchema>;

export const ETAPAS_DO_PROMPT = [
  "estrategia",
  "design",
  "textos",
  "front_end",
  "back_end",
  "outro",
] as const;
export type EtapaDoPrompt = (typeof ETAPAS_DO_PROMPT)[number];

const promptSchema = z.object({
  id: z.string().min(1).max(64),
  tipo: z.enum(["prompt", "codigo"]),
  etapa: z.enum(ETAPAS_DO_PROMPT),
  titulo: z.string().max(200),
  texto: z.string().max(100_000),
});
export type PromptDaPagina = z.infer<typeof promptSchema>;

/** O que conferir antes de pôr a página no ar. Os ids ficam gravados: não renomear. */
export const CONFERENCIA_DA_PAGINA = [
  { id: "celular", rotulo: "Abre bem no celular" },
  { id: "rapida", rotulo: "Carrega rápido (testada no PageSpeed)" },
  { id: "botoes", rotulo: "Todos os botões e links funcionam" },
  { id: "lead_teste", rotulo: "Um lead de teste chegou no CRM com nome e telefone" },
  { id: "rastreio", rotulo: "Pixel e Google contam a visita e o cadastro" },
  { id: "utms", rotulo: "A origem do anúncio (UTM) chega junto com o lead" },
  { id: "obrigado", rotulo: "A página ou mensagem de obrigado aparece" },
  { id: "privacidade", rotulo: "Tem política de privacidade" },
  { id: "dominio", rotulo: "Está no domínio do cliente, com cadeado" },
] as const;

/** O estilo da página (`estilos-de-lp.ts`); vazio = ninguém escolheu ainda. */
const estiloSchema = z.enum(["", ...IDS_DOS_ESTILOS]);
export type EstiloDaPagina = IdDoEstilo | "";

const tecnicoSchema = z.object({
  // Um id que esta versão não conhece vira "sem estilo", sem derrubar o resto da ficha.
  estilo: estiloSchema.default("").catch(""),
  detalhes_do_estilo: z.string().max(4000).default(""),
  repositorio: z.string().trim().max(1000).default(""),
  projeto: z.string().trim().max(300).default(""),
  destino_dos_leads: z.string().trim().max(1000).default(""),
  conferido: z.array(z.string().max(40)).max(40).default([]),
  /** Os horários que a página mostra (`agenda-da-pagina.ts`). */
  agenda: agendaDaPaginaSchema.optional().catch(undefined),
});
export type TecnicoDaPagina = z.infer<typeof tecnicoSchema>;

export interface PaginaResumida {
  id: string;
  name: string;
  code: string;
  url: string;
  status: StatusDaPagina;
  estilo: EstiloDaPagina;
  position: number;
  created_at: string;
}
export interface PaginaCompleta extends PaginaResumida {
  objetivo: string;
  estrutura: SecaoDaPagina[];
  anotacoes: Documento;
  prompts: PromptDaPagina[];
  tecnico: TecnicoDaPagina;
}

export const COLUNAS_RESUMIDAS_DA_PAGINA =
  "id, name, code, url, status, position, created_at, estilo:tecnico->>estilo" as const;
export const COLUNAS_DA_PAGINA =
  `${COLUNAS_RESUMIDAS_DA_PAGINA}, objetivo, estrutura, anotacoes, prompts, tecnico` as const;

const link = z
  .string()
  .trim()
  .max(1000)
  .refine((u) => u === "" || /^https?:\/\/[^\s]+$/i.test(u), { message: "Use um link http(s)." });

const camposSchema = z.object({
  name: z.string().trim().min(1).max(160),
  code: z.string().trim().max(40),
  url: link,
  status: z.enum(STATUS_DA_PAGINA),
  position: z.number().finite(),
  objetivo: z.string().max(4000),
  estrutura: z.array(secaoSchema).max(60),
  anotacoes: documentoSchema,
  prompts: z.array(promptSchema).max(100),
  tecnico: tecnicoSchema,
});

export const novaPaginaSchema = camposSchema
  .pick({ name: true, code: true, url: true, status: true })
  .extend({ estilo: estiloSchema, campanha_id: z.string().uuid() })
  .partial()
  .required({ name: true });
export const edicaoDaPaginaSchema = camposSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nada para alterar." });
export type NovaPagina = z.infer<typeof novaPaginaSchema>;
export type EdicaoDaPagina = z.infer<typeof edicaoDaPaginaSchema>;

/** "site.com/a" vira "https://site.com/a": é assim que as pessoas colam o link. */
export function linkComProtocolo(texto: string): string {
  const u = texto.trim();
  return u === "" || /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

const listaDe = <T>(schema: z.ZodType<T>, valor: unknown): T[] =>
  (Array.isArray(valor) ? valor : []).flatMap((x) => {
    const r = schema.safeParse(x);
    return r.success ? [r.data] : [];
  });

export function resumoDaPagina(l: Record<string, unknown>): PaginaResumida {
  return {
    id: String(l.id),
    name: String(l.name ?? ""),
    code: String(l.code ?? ""),
    url: String(l.url ?? ""),
    status: l.status as StatusDaPagina,
    estilo: estiloSchema.catch("").parse(l.estilo ?? ""),
    position: Number(l.position) || 0,
    created_at: String(l.created_at ?? ""),
  };
}

export function paginaDaLinha(l: Record<string, unknown>): PaginaCompleta {
  const tecnico = tecnicoSchema.safeParse(l.tecnico ?? {});
  return {
    ...resumoDaPagina(l),
    objetivo: String(l.objetivo ?? ""),
    estrutura: listaDe(secaoSchema, l.estrutura),
    anotacoes: lerDocumento(l.anotacoes),
    prompts: listaDe(promptSchema, l.prompts),
    tecnico: tecnico.success ? tecnico.data : tecnicoSchema.parse({}),
  };
}

/** O webhook da página: por onde os leads dela entram no CRM. */
export interface EntradaDaPagina {
  url: string;
  ativa: boolean;
  /** Todo lead da página conta nesta campanha; `null` = reconhecida pelo anúncio e pelo link. */
  campanha_id: string | null;
  funil_id: string;
  etapa_id: string;
  /** Onde o lead nasce quando não vem de uma campanha com funil próprio. */
  funil: string | null;
  etapa: string | null;
  recebidos: number;
  ultimo: string | null;
}

/** Os números de uma página (total ou de uma campanha). `null` = não há número para mostrar. */
export interface ResultadoDaPagina {
  leads: number;
  mql: number;
  desqualificados: number;
  vendas: number;
  recebido: number;
  investido: number | null;
  impressoes: number | null;
  cliques: number | null;
  visitas: number | null;
}
export const SEM_RESULTADO: ResultadoDaPagina = {
  leads: 0,
  mql: 0,
  desqualificados: 0,
  vendas: 0,
  recebido: 0,
  investido: null,
  impressoes: null,
  cliques: null,
  visitas: null,
};

export function resultadoDaLinha(l: Record<string, unknown>): ResultadoDaPagina {
  const n = (v: unknown) => Number(v) || 0;
  const talvez = (v: unknown) => (v === null || v === undefined ? null : n(v));
  return {
    leads: n(l.leads),
    mql: n(l.mql),
    desqualificados: n(l.desqualificados),
    vendas: n(l.vendas),
    recebido: n(l.recebido_cents) / 100,
    investido: talvez(l.investido),
    impressoes: talvez(l.impressoes),
    cliques: talvez(l.cliques),
    visitas: talvez(l.visitas),
  };
}

/** De cada 100 visitas, quantas viraram lead. */
export const conversaoDaPagina = (r: ResultadoDaPagina): number | null =>
  r.visitas ? (r.leads / r.visitas) * 100 : null;
/** Quanto custou cada lead do CRM. */
export const custoPorLead = (r: ResultadoDaPagina): number | null =>
  r.investido && r.leads > 0 ? r.investido / r.leads : null;

/** Uma campanha que usa a página. */
export interface UsoDaPagina {
  campanha_id: string;
  campanha: string;
  resultado: ResultadoDaPagina;
}
