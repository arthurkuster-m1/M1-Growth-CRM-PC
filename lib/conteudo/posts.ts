/**
 * OS POSTS REAIS (migration 0731): o que saiu na rede, com os números de lá, ligado à peça que o
 * originou. Regras puras: ler o link colado, guardar as fotos de 24 h e de 7 dias e somar por peça.
 */
import { z } from "zod";

import {
  CANAIS,
  FORMATOS,
  linkSeguro,
  type CanalDaPeca,
  type FormatoDaPeca,
} from "@/lib/conteudo/pecas";
import type { JanelaDoResultado, ResultadoDaPeca } from "@/lib/conteudo/resultados";
import {
  numeroOuNada,
  REDES_AUTOMATICAS,
  type MotivoDaFalha,
  type NumerosDoPost,
  type RedeAutomatica,
} from "@/lib/redes-sociais/tipos";

export const ehAutomatica = (canal: string): canal is RedeAutomatica =>
  (REDES_AUTOMATICAS as readonly string[]).includes(canal);

export const contaSchema = z
  .object({
    rede: z.enum(REDES_AUTOMATICAS),
    segredo: z.string().trim().min(10).max(2000),
    /** O canal, no YouTube: @nome ou o link. */
    busca: z.string().trim().max(300).default(""),
    /** Sem ela, a resposta é a lista de contas para escolher. */
    conta_id: z.string().trim().min(1).max(64).optional(),
  })
  .strict();
export type EntradaDaConta = z.input<typeof contaSchema>;

export const linkDoPostSchema = z
  // O endereço de um e-mail parece o de um site: só quem colou sabe qual dos dois é.
  .object({ url: linkSeguro, peca_id: z.string().uuid(), canal: z.literal("email").optional() })
  .strict();
export const ligacaoSchema = z.object({ peca_id: z.string().uuid().nullable() }).strict();

export interface ContaConectada {
  id: string;
  rede: RedeAutomatica;
  nome: string;
  ultima_leitura: string | null;
  erro: MotivoDaFalha | null;
}

export interface PostDoConteudo {
  id: string;
  canal: CanalDaPeca;
  url: string;
  titulo: string;
  formato: FormatoDaPeca | null;
  publicado_em: string | null;
  peca_id: string | null;
  /** Vem de uma conta conectada: os números chegam sozinhos. */
  automatico: boolean;
  numeros: NumerosDoPost;
  lido_em: string | null;
}
export const COLUNAS_DO_POST =
  "id, canal, url, titulo, formato, publicado_em, peca_id, conta_id, numeros, lido_em";

const SEM_NUMEROS: NumerosDoPost = {
  visualizacoes: null,
  alcance: null,
  curtidas: null,
  comentarios: null,
  compartilhamentos: null,
  salvamentos: null,
};
export function lerNumeros(bruto: unknown): NumerosDoPost {
  const n = (bruto ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(SEM_NUMEROS).map((k) => [k, numeroOuNada(n[k])]),
  ) as unknown as NumerosDoPost;
}

export function lerPost(l: Record<string, unknown>): PostDoConteudo {
  return {
    id: String(l.id),
    canal: CANAIS.find((c) => c === l.canal) ?? "instagram",
    url: String(l.url),
    titulo: String(l.titulo ?? ""),
    formato: FORMATOS.find((f) => f === l.formato) ?? null,
    publicado_em: (l.publicado_em as string | null) ?? null,
    peca_id: (l.peca_id as string | null) ?? null,
    automatico: Boolean(l.conta_id),
    numeros: lerNumeros(l.numeros),
    lido_em: (l.lido_em as string | null) ?? null,
  };
}

/** A primeira linha escrita da legenda, para reconhecer o post na lista. */
export const tituloDoPost = (legenda: string): string =>
  (legenda.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 200);

const HOSTS: ReadonlyArray<readonly [CanalDaPeca, RegExp]> = [
  ["instagram", /(^|\.)instagram\.com$/],
  ["youtube", /(^|\.)(youtube\.com|youtu\.be)$/],
  ["facebook", /(^|\.)(facebook\.com|fb\.watch)$/],
  ["tiktok", /(^|\.)tiktok\.com$/],
  ["linkedin", /(^|\.)linkedin\.com$/],
  ["threads", /(^|\.)threads\.(net|com)$/],
  ["x", /(^|\.)(x|twitter)\.com$/],
  ["pinterest", /(^|\.)pinterest\.[a-z.]+$/],
];

/** O link colado → a rede e o que identifica o post nela. `null` quando não é o link de um post. */
export function lerLinkDoPost(
  bruto: string,
): { canal: CanalDaPeca; codigo: string; url: string } | null {
  let u: URL;
  try {
    u = new URL(bruto.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const canal = HOSTS.find(([, host]) => host.test(u.hostname.toLowerCase()))?.[0];
  if (canal === "instagram") {
    const [, tipo, codigo] = /\/(p|reels?|tv)\/([\w-]+)/.exec(u.pathname) ?? [];
    if (!codigo) return null;
    const pasta = tipo === "p" || tipo === "tv" ? tipo : "reel";
    return { canal, codigo, url: `https://www.instagram.com/${pasta}/${codigo}/` };
  }
  if (canal === "youtube") {
    const codigo = u.hostname.endsWith("youtu.be")
      ? u.pathname.slice(1).split("/")[0]
      : (u.searchParams.get("v") ?? /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1]);
    if (!codigo || !/^[\w-]{11}$/.test(codigo)) return null;
    return { canal, codigo, url: `https://www.youtube.com/watch?v=${codigo}` };
  }
  const caminho = u.pathname.replace(/\/+$/, "");
  if (!caminho) return null;
  // No Facebook o post pode estar só nos parâmetros; nas outras eles são rastreio.
  const identifica = ["story_fbid", "fbid", "v", "id"].filter((k) => u.searchParams.has(k));
  const resto =
    canal === "facebook" && identifica.length > 0
      ? `?${identifica.map((k) => `${k}=${encodeURIComponent(u.searchParams.get(k)!)}`).join("&")}`
      : "";
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const codigo = `${host}${caminho}${resto}`.slice(0, 500);
  return { canal: canal ?? "blog", codigo, url: `${u.origin}${caminho}${resto}` };
}

const HORA = 3_600_000;
/**
 * A leitura de agora ainda conta para "24 horas" e para "7 dias"? A rotina passa de hora em hora:
 * uma hora de folga garante a leitura que fecha a janela. Passou disso, a foto fica como está.
 */
export function janelasDaLeitura(
  publicadoEm: string,
  agora: Date,
): Record<JanelaDoResultado, boolean> {
  const idade = agora.getTime() - new Date(publicadoEm).getTime();
  return { "24h": idade <= 25 * HORA, "7d": idade <= 7 * 24 * HORA + HORA };
}

/** Número que a rede deixou de mandar não apaga o que já se sabia. */
export function juntarNumeros(antes: unknown, agora: NumerosDoPost): NumerosDoPost {
  const velhos = lerNumeros(antes);
  return Object.fromEntries(
    Object.entries(velhos).map(([k, velho]) => [k, agora[k as keyof NumerosDoPost] ?? velho]),
  ) as unknown as NumerosDoPost;
}

export interface FotosDoPost {
  peca_id: string;
  canal: CanalDaPeca;
  numeros_24h: unknown;
  numeros_7d: unknown;
}

/** Os resultados das peças a partir dos posts: a soma, por rede e janela, do que já foi lido. */
export function resultadosDosPosts(posts: readonly FotosDoPost[]): ResultadoDaPeca[] {
  const soma = new Map<string, ResultadoDaPeca>();
  for (const p of posts) {
    for (const [janela, foto] of [
      ["24h", p.numeros_24h],
      ["7d", p.numeros_7d],
    ] as const) {
      if (!foto) continue;
      const n = lerNumeros(foto);
      const chave = `${p.peca_id}|${p.canal}|${janela}`;
      const r = soma.get(chave) ?? {
        peca_id: p.peca_id,
        canal: p.canal,
        janela,
        automatico: true,
        visualizacoes: 0,
        alcance: 0,
        curtidas: 0,
        comentarios: 0,
        compartilhamentos: 0,
        salvamentos: 0,
      };
      for (const k of Object.keys(n) as (keyof NumerosDoPost)[]) r[k] += n[k] ?? 0;
      soma.set(chave, r);
    }
  }
  return [...soma.values()];
}

// ── A lista de posts ────────────────────────────────────────────────────────────────────────────

export const interacoesDoPost = ({ numeros: n }: Pick<PostDoConteudo, "numeros">): number =>
  (n.curtidas ?? 0) + (n.comentarios ?? 0) + (n.compartilhamentos ?? 0) + (n.salvamentos ?? 0);

/** Interações ÷ alcance; onde a rede não dá o alcance, ÷ visualizações. */
export function engajamentoDoPost(p: Pick<PostDoConteudo, "numeros">): number | null {
  const base = p.numeros.alcance || p.numeros.visualizacoes || 0;
  return base > 0 ? interacoesDoPost(p) / base : null;
}

export const ORDENS_DOS_POSTS = [
  { id: "recentes", rotulo: "Mais recentes" },
  { id: "vistos", rotulo: "Mais vistos" },
  { id: "engajamento", rotulo: "Maior engajamento" },
  { id: "curtidos", rotulo: "Mais curtidos" },
  { id: "comentados", rotulo: "Mais comentados" },
] as const;
export type OrdemDosPosts = (typeof ORDENS_DOS_POSTS)[number]["id"];

const VALOR: Record<Exclude<OrdemDosPosts, "recentes">, (p: PostDoConteudo) => number | null> = {
  vistos: (p) => p.numeros.visualizacoes ?? p.numeros.alcance,
  engajamento: engajamentoDoPost,
  curtidos: (p) => p.numeros.curtidas,
  comentados: (p) => p.numeros.comentarios,
};
/** Sem número vai para o fim; empate, o mais novo primeiro. */
export function ordenarPosts(
  posts: readonly PostDoConteudo[],
  ordem: OrdemDosPosts,
): PostDoConteudo[] {
  const novo = (a: PostDoConteudo, b: PostDoConteudo) =>
    (b.publicado_em ?? "").localeCompare(a.publicado_em ?? "");
  if (ordem === "recentes") return [...posts].sort(novo);
  const valor = VALOR[ordem];
  return [...posts].sort((a, b) => (valor(b) ?? -1) - (valor(a) ?? -1) || novo(a, b));
}
