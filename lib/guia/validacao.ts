/**
 * AS CONVERSAS DE VALIDAÇÃO (resposta K39): o que cada pessoa disse da oferta, em rodadas, e o veredito.
 * Três regras: só conta como venda quem pagou; quem não tem o problema não entra na conta; mudou a oferta,
 * começa uma rodada nova. Funções PURAS.
 */
import { z } from "zod";

import { IDS_DAS_OBJECOES, rotuloDaObjecao, type TipoDeObjecao } from "@/lib/vendas/objecoes";
import { formatCentsBRL } from "@/lib/money";

export const RESPOSTAS_DA_OFERTA = [
  { id: "comprou", rotulo: "Comprou e pagou" },
  { id: "pensar", rotulo: "Quer pensar" },
  { id: "nao", rotulo: "Não quis" },
] as const;
export type RespostaDaOferta = (typeof RESPOSTAS_DA_OFERTA)[number]["id"];

export const REGRA_PADRAO = { conversas: 10, vendas: 3 } as const;
const MAXIMO_DE_CONVERSAS = 300;
const MAXIMO_DE_RODADAS = 30;

const texto = (max: number) => z.string().trim().max(max);

const conversaSchema = z.object({
  id: z.string().regex(/^c[1-9][0-9]{0,3}$/),
  rodada: z.number().int().min(1).max(MAXIMO_DE_RODADAS),
  /** YYYY-MM-DD */
  em: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Quem já está no CRM entra só com o primeiro nome: o resto mora no contato. */
  nome: texto(80).min(1),
  contatoId: z.string().uuid().optional(),
  temProblema: z.boolean(),
  /** O problema, com as palavras da pessoa. */
  frase: texto(600).optional(),
  resposta: z.enum(["comprou", "pensar", "nao"]).optional(),
  precoCents: z.number().int().min(0).max(100_000_000_000).optional(),
  objecao: z.enum(IDS_DAS_OBJECOES).optional(),
  /** A objeção com as palavras da pessoa. */
  objecaoFrase: texto(600).optional(),
});
export type ConversaDeValidacao = z.infer<typeof conversaSchema>;

const schema = z.object({
  conversas: z.array(conversaSchema).max(MAXIMO_DE_CONVERSAS),
  /** O que mudou na oferta em cada rodada, da segunda em diante. A posição 0 é a rodada 2. */
  mudancas: z
    .array(texto(300))
    .max(MAXIMO_DE_RODADAS - 1)
    .optional(),
  regra: z
    .object({
      conversas: z.number().int().min(1).max(100),
      vendas: z.number().int().min(1).max(100),
    })
    .refine((r) => r.vendas <= r.conversas)
    .optional(),
});
export type Validacao = z.infer<typeof schema>;

/** O que chegou de fora → limpo; `null` = não vale ou está vazio. */
export function limparValidacao(bruto: unknown): Validacao | null {
  const lido = schema.safeParse(bruto);
  if (!lido.success) return null;
  const { conversas, mudancas = [], regra } = lido.data;
  const rodadas = mudancas.length + 1;
  if (conversas.some((c) => c.rodada > rodadas)) return null;
  if (new Set(conversas.map((c) => c.id)).size !== conversas.length) return null;
  if (conversas.length === 0 && mudancas.length === 0 && !regra) return null;
  return {
    conversas: conversas.map(limparConversa),
    ...(mudancas.length ? { mudancas } : {}),
    ...(regra ? { regra } : {}),
  };
}

/** Quem não tem o problema não avalia a oferta; campo vazio não se guarda. */
function limparConversa(c: ConversaDeValidacao): ConversaDeValidacao {
  const { id, rodada, em, nome, contatoId, temProblema, frase } = c;
  return {
    id,
    rodada,
    em,
    nome,
    ...(contatoId ? { contatoId } : {}),
    temProblema,
    ...(frase ? { frase } : {}),
    ...(temProblema && c.resposta ? { resposta: c.resposta } : {}),
    ...(temProblema && c.precoCents !== undefined ? { precoCents: c.precoCents } : {}),
    ...(temProblema && c.objecao ? { objecao: c.objecao } : {}),
    ...(temProblema && c.objecaoFrase ? { objecaoFrase: c.objecaoFrase } : {}),
  };
}

export const VAZIA: Validacao = { conversas: [] };
export const validacaoDasRespostas = (
  r: Readonly<Record<string, { valor?: unknown } | undefined>>,
): Validacao => limparValidacao(r.K39?.valor) ?? VAZIA;

// ─── mudar ────────────────────────────────────────────────────────────────────────────────────

export const rodadaAtual = (v: Validacao): number => (v.mudancas?.length ?? 0) + 1;

/** Guarda a conversa nova (sem `id`) na rodada em curso, ou troca a que já existe. */
export function comConversa(
  v: Validacao,
  c: Omit<ConversaDeValidacao, "id" | "rodada"> & { id?: string },
): Validacao {
  const antiga = v.conversas.find((x) => x.id === c.id);
  if (antiga)
    return {
      ...v,
      conversas: v.conversas.map((x) =>
        x === antiga ? { ...c, id: antiga.id, rodada: antiga.rodada } : x,
      ),
    };
  const n = Math.max(0, ...v.conversas.map((x) => Number(x.id.slice(1)))) + 1;
  return { ...v, conversas: [...v.conversas, { ...c, id: `c${n}`, rodada: rodadaAtual(v) }] };
}
export const semConversa = (v: Validacao, id: string): Validacao => ({
  ...v,
  conversas: v.conversas.filter((c) => c.id !== id),
});
export const comRodadaNova = (v: Validacao, mudou: string): Validacao => ({
  ...v,
  mudancas: [...(v.mudancas ?? []), mudou.trim()],
});

// ─── ler ──────────────────────────────────────────────────────────────────────────────────────

export interface ResumoDaRodada {
  rodada: number;
  /** O que mudou na oferta antes desta rodada. */
  mudou: string | null;
  /** Só quem tem o problema e ouviu a oferta. */
  contam: number;
  semProblema: number;
  compraram: number;
  pensando: number;
  /** As objeções de quem não comprou, da mais comum para a menos. */
  objecoes: Array<{ tipo: TipoDeObjecao; vezes: number }>;
}

export function resumoDaRodada(v: Validacao, rodada = rodadaAtual(v)): ResumoDaRodada {
  const daRodada = v.conversas.filter((c) => c.rodada === rodada);
  const contam = daRodada.filter((c) => c.temProblema && c.resposta);
  const vezes = new Map<TipoDeObjecao, number>();
  for (const c of contam)
    if (c.objecao && c.resposta !== "comprou")
      vezes.set(c.objecao, (vezes.get(c.objecao) ?? 0) + 1);
  return {
    rodada,
    mudou: v.mudancas?.[rodada - 2] || null,
    contam: contam.length,
    semProblema: daRodada.filter((c) => !c.temProblema).length,
    compraram: contam.filter((c) => c.resposta === "comprou").length,
    pensando: contam.filter((c) => c.resposta === "pensar").length,
    objecoes: [...vezes].map(([tipo, n]) => ({ tipo, vezes: n })).sort((a, b) => b.vezes - a.vezes),
  };
}
export const resumoDasRodadas = (v: Validacao): ResumoDaRodada[] =>
  Array.from({ length: rodadaAtual(v) }, (_, i) => resumoDaRodada(v, i + 1));

/** A objeção que mais aparece; `null` quando nenhuma se repete ou há empate no topo. */
export function objecaoQueSeRepete(r: ResumoDaRodada): TipoDeObjecao | null {
  const [a, b] = r.objecoes;
  return a && a.vezes >= 2 && a.vezes !== b?.vezes ? a.tipo : null;
}

export interface Veredito {
  tipo: "andamento" | "aprovada" | "ajustar" | "voltar";
  titulo: string;
  texto: string;
}

export function vereditoDaRodada(v: Validacao): Veredito {
  const regra = v.regra ?? REGRA_PADRAO;
  const r = resumoDaRodada(v);
  if (r.compraram >= regra.vendas)
    return {
      tipo: "aprovada",
      titulo: "Oferta aprovada",
      texto: `${pessoas(r.compraram)} de ${r.contam} ${r.compraram === 1 ? "comprou" : "compraram"}. Já dá para levar esta oferta aos anúncios.`,
    };
  if (r.contam < regra.conversas) {
    const faltam = regra.conversas - r.contam;
    return {
      tipo: "andamento",
      titulo: faltam === 1 ? "Falta 1 conversa" : `Faltam ${faltam} conversas`,
      texto: `Com ${regra.conversas} conversas, ou ${regra.vendas} ${regra.vendas === 1 ? "venda" : "vendas"} antes disso, sai o veredito da oferta.`,
    };
  }
  if (r.compraram === 0)
    return {
      tipo: "voltar",
      titulo: "Ninguém comprou",
      texto:
        "Volte aos estudos antes de falar com mais gente: o problema, o público ou a promessa não está certo. Mude a oferta e abra uma rodada nova.",
    };
  const repete = objecaoQueSeRepete(r);
  return {
    tipo: "ajustar",
    titulo: "A oferta precisa de um ajuste",
    texto: `${pessoas(r.compraram)} de ${r.contam} ${r.compraram === 1 ? "comprou" : "compraram"}. ${
      repete
        ? `A objeção que mais se repetiu foi "${rotuloDaObjecao(repete).toLowerCase()}": mude só isso`
        : "Releia as objeções, escolha uma coisa só para mudar"
    } e abra uma rodada nova.`,
  };
}
const pessoas = (n: number) => (n === 1 ? "1 pessoa" : `${n} pessoas`);

// ─── o dossiê ─────────────────────────────────────────────────────────────────────────────────

/** A frase pode trazer telefone ou e-mail: o dossiê não leva dado pessoal. */
const semDadoPessoal = (t: string) =>
  t
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[e-mail]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[telefone]")
    .replace(/\s+/g, " ")
    .trim();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A frase sem o nome de quem falou nem contato. */
const fraseLimpa = (c: ConversaDeValidacao, frase: string) =>
  semDadoPessoal(frase).replace(
    new RegExp(
      `(?<!\\p{L})(${
        c.nome
          .split(/\s+/)
          .filter((p) => p.length > 2)
          .map(escapar)
          .join("|") || "(?!)"
      })(?!\\p{L})`,
      "giu",
    ),
    "[nome]",
  );

/** O que as conversas ensinaram, sem o nome de ninguém; `null` quando ainda não houve conversa. */
export function validacaoEmMarkdown(v: Validacao, maximoDeFrases: number): string | null {
  if (v.conversas.length === 0) return null;
  const recentes = [...v.conversas].reverse();
  const frases = recentes.filter((c) => c.temProblema && c.frase).slice(0, maximoDeFrases);
  const objecoes = recentes.filter((c) => c.objecao).slice(0, maximoDeFrases);
  const precos = v.conversas.flatMap((c) => (c.precoCents ? [c.precoCents] : []));
  const veredito = vereditoDaRodada(v);
  return [
    "### Conversas de validação (o que as pessoas disseram da oferta)",
    ...resumoDasRodadas(v).map(
      (r) =>
        `- **Rodada ${r.rodada}${r.mudou ? ` (mudou: ${semDadoPessoal(r.mudou)})` : ""}:** ${r.contam} ouviram a oferta e têm o problema, ${r.compraram} compraram, ${r.pensando} querem pensar${r.semProblema ? `; ${r.semProblema} não tinham o problema` : ""}.`,
    ),
    `- **Situação:** ${veredito.titulo}. ${veredito.texto}`,
    ...(precos.length
      ? [
          `- **Preço oferecido:** ${[...new Set([Math.min(...precos), Math.max(...precos)])].map((p) => formatCentsBRL(p)).join(" a ")}.`,
        ]
      : []),
    ...(frases.length
      ? [
          "",
          "O problema, nas palavras deles (use estas palavras nos textos):",
          ...frases.map((c) => `- "${fraseLimpa(c, c.frase!)}"`),
        ]
      : []),
    ...(objecoes.length
      ? [
          "",
          "As objeções:",
          ...objecoes.map(
            (c) =>
              `- ${rotuloDaObjecao(c.objecao!)}${c.objecaoFrase ? `: "${fraseLimpa(c, c.objecaoFrase)}"` : ""}${c.resposta === "comprou" ? " (e comprou mesmo assim)" : ""}`,
          ),
        ]
      : []),
  ].join("\n");
}
