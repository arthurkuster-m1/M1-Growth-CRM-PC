import type { FormatoDaPeca } from "@/lib/conteudo/pecas";

/** As redes que o CRM lê sozinho, pelas APIs oficiais. As outras aceitam só o link. */
export const REDES_AUTOMATICAS = ["instagram", "youtube"] as const;
export type RedeAutomatica = (typeof REDES_AUTOMATICAS)[number];

export interface ContaDaRede {
  id: string;
  nome: string;
}

/** Os números de hoje de um post. `null` = a rede não informa (não é zero). */
export interface NumerosDoPost {
  visualizacoes: number | null;
  alcance: number | null;
  curtidas: number | null;
  comentarios: number | null;
  compartilhamentos: number | null;
  salvamentos: number | null;
}

export interface PostDaRede {
  externo_id: string;
  /** O que identifica o post no endereço dele: é por aqui que o link colado acha o post. */
  codigo: string;
  url: string;
  legenda: string;
  formato: FormatoDaPeca | null;
  publicado_em: string;
}

/**
 * `chave`: vencida ou inválida · `permissao`: a chave vale, mas não alcança isto · `limite`: a rede
 * pediu para esperar · `rede`: não respondeu direito.
 */
export type MotivoDaFalha = "chave" | "permissao" | "limite" | "rede";

export class FalhaDaRede extends Error {
  constructor(
    readonly motivo: MotivoDaFalha,
    detalhe = "",
  ) {
    super(detalhe || motivo);
    this.name = "FalhaDaRede";
  }
}

/** O que cada rede sabe fazer. O segredo vai sempre no cabeçalho, nunca no endereço. */
export interface LeitorDaRede {
  /** As contas que a chave alcança; `busca` é o canal, quando a rede não lista sozinha. */
  contas(segredo: string, busca: string): Promise<ContaDaRede[]>;
  /** Os posts publicados desde aquele dia, do mais novo ao mais antigo. */
  listar(segredo: string, contaId: string, desde: Date): Promise<PostDaRede[]>;
  /** Lê o que der; uma falha no meio volta em `falha`, junto com o que já tinha sido lido. */
  numeros(
    segredo: string,
    ids: readonly string[],
  ): Promise<{ lidos: Map<string, NumerosDoPost>; falha: MotivoDaFalha | null }>;
}

export const numeroOuNada = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
};

/** GET com prazo. Corpo que não é JSON vira `{}`: quem chama decide pelo status. */
export async function pedirJson(
  url: string,
  cabecalhos: Record<string, string>,
): Promise<{ status: number; corpo: Record<string, unknown> }> {
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      headers: cabecalhos,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new FalhaDaRede("rede");
  }
  const corpo = (await resposta.json().catch(() => ({}))) as Record<string, unknown> | null;
  return { status: resposta.status, corpo: corpo ?? {} };
}
