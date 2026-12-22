import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { CanalDaPeca } from "@/lib/conteudo/pecas";
import {
  janelasDaLeitura,
  juntarNumeros,
  resultadosDosPosts,
  tituloDoPost,
  type FotosDoPost,
} from "@/lib/conteudo/posts";
import { logger } from "@/lib/logger";
import { leitorDa } from "@/lib/redes-sociais";
import {
  FalhaDaRede,
  type MotivoDaFalha,
  type PostDaRede,
  type RedeAutomatica,
} from "@/lib/redes-sociais/tipos";
import { decryptWebhookSecret } from "@/lib/webhooks/secrets";

type ErroDoBanco = { code?: string; message?: string } | null;
const DIA = 86_400_000;

export interface ContaParaLer {
  id: string;
  organization_id: string;
  rede: RedeAutomatica;
  externo_id: string;
  segredo_cifrado: string;
  ultima_leitura: string | null;
}
export const COLUNAS_DA_CONTA =
  "id, organization_id, rede, externo_id, segredo_cifrado, ultima_leitura";

/** Na primeira vez vem o último ano; depois, o que saiu nos últimos dias (com folga). */
const desdeQuando = (conta: ContaParaLer, agora: Date): Date =>
  new Date(agora.getTime() - (conta.ultima_leitura ? 10 : 365) * DIA);

async function guardarPosts(admin: SupabaseClient, conta: ContaParaLer, posts: PostDaRede[]) {
  const porCodigo = new Map(posts.map((p) => [p.codigo, p]));
  const linhas = [...porCodigo.values()].map((p) => ({
    organization_id: conta.organization_id,
    conta_id: conta.id,
    canal: conta.rede,
    codigo: p.codigo,
    externo_id: p.externo_id,
    url: p.url,
    titulo: tituloDoPost(p.legenda),
    legenda: p.legenda.slice(0, 5000),
    formato: p.formato,
    publicado_em: p.publicado_em,
  }));
  for (let i = 0; i < linhas.length; i += 200) {
    // Sem `peca_id` nem números: o post que já existia mantém a ligação e o que foi lido.
    const { error } = await admin
      .from("conteudo_posts")
      .upsert(linhas.slice(i, i + 200), { onConflict: "organization_id,canal,codigo" });
    if (error) throw new Error(error.message);
  }
}

interface PostParaLer {
  id: string;
  externo_id: string;
  publicado_em: string;
  peca_id: string | null;
  numeros: unknown;
  numeros_24h: unknown;
  numeros_7d: unknown;
}

/**
 * Quais posts ler agora. Os da última semana, a cada passagem (é a janela que se mede); até 90 dias,
 * uma vez por dia; os mais velhos, uma vez por semana. Os novos vão na frente.
 */
async function postsParaLer(
  admin: SupabaseClient,
  conta: ContaParaLer,
  agora: Date,
  limite: number,
): Promise<PostParaLer[]> {
  const antes = (ms: number) => new Date(agora.getTime() - ms).toISOString();
  const naoLidoDesde = (ms: number) => `lido_em.is.null,lido_em.lt.${antes(ms)}`;
  const faixas = [
    { de: antes(8 * DIA), ate: null, espera: naoLidoDesde(10 * 60_000) },
    { de: antes(90 * DIA), ate: antes(8 * DIA), espera: naoLidoDesde(23 * 3_600_000) },
    { de: null, ate: antes(90 * DIA), espera: naoLidoDesde(7 * DIA) },
  ];
  const saida: PostParaLer[] = [];
  for (const { de, ate, espera } of faixas) {
    if (saida.length >= limite) break;
    let q = admin
      .from("conteudo_posts")
      .select("id, externo_id, publicado_em, peca_id, numeros, numeros_24h, numeros_7d")
      .eq("organization_id", conta.organization_id)
      .eq("conta_id", conta.id)
      .not("externo_id", "is", null)
      .or(espera);
    if (de) q = q.gte("publicado_em", de);
    if (ate) q = q.lt("publicado_em", ate);
    const { data, error } = await q
      .order("lido_em", { ascending: true, nullsFirst: true })
      .order("publicado_em", { ascending: false })
      .limit(limite - saida.length);
    if (error) throw new Error(error.message);
    saida.push(...((data ?? []) as unknown as PostParaLer[]));
  }
  return saida;
}

/** Lê uma conta: os posts novos e os números dos que estão na vez. Nunca lança: o motivo fica nela. */
export async function lerConta(
  admin: SupabaseClient,
  conta: ContaParaLer,
  limite: number,
): Promise<{ lidos: number; erro: MotivoDaFalha | null }> {
  const agora = new Date();
  let erro: MotivoDaFalha | null = null;
  let lidos = 0;
  let listou = false;
  try {
    const segredo = await decryptWebhookSecret(admin, conta.segredo_cifrado);
    if (!segredo) throw new Error("cifra_indisponivel");
    const leitor = leitorDa(conta.rede);
    await guardarPosts(
      admin,
      conta,
      await leitor.listar(segredo, conta.externo_id, desdeQuando(conta, agora)),
    );
    listou = true;
    const posts = await postsParaLer(admin, conta, agora, limite);
    const { lidos: numeros, falha } = await leitor.numeros(
      segredo,
      posts.map((p) => p.externo_id),
    );
    erro = falha;
    const pecas = new Set<string>();
    for (let i = 0; i < posts.length; i += 10) {
      await Promise.all(
        posts.slice(i, i + 10).map(async (p) => {
          const novos = numeros.get(p.externo_id);
          // A leitura parou antes de chegar nele: continua na vez.
          if (!novos && falha) return;
          const janelas = janelasDaLeitura(p.publicado_em, agora);
          const mudanca: Record<string, unknown> = { lido_em: agora.toISOString() };
          if (novos) {
            mudanca.numeros = juntarNumeros(p.numeros, novos);
            if (janelas["24h"]) mudanca.numeros_24h = juntarNumeros(p.numeros_24h, novos);
            if (janelas["7d"]) mudanca.numeros_7d = juntarNumeros(p.numeros_7d, novos);
          }
          const { error } = await admin
            .from("conteudo_posts")
            .update(mudanca)
            .eq("organization_id", conta.organization_id)
            .eq("id", p.id);
          if (error) throw new Error(error.message);
          if (novos) lidos += 1;
          if (novos && p.peca_id && janelas["7d"]) pecas.add(p.peca_id);
        }),
      );
    }
    await somarNasPecas(admin, conta.organization_id, [...pecas]);
  } catch (e) {
    erro = e instanceof FalhaDaRede ? e.motivo : "rede";
    logger.warn("[conteudo.posts] a leitura da conta falhou", {
      organization_id: conta.organization_id,
      rede: conta.rede,
      motivo: erro,
      error: e instanceof Error ? e.message : "desconhecido",
    });
  }
  await admin
    .from("conteudo_contas")
    // Sem a lista, a "última leitura" não anda: a próxima vez ainda traz o que faltou.
    .update({ erro, ...(listou ? { ultima_leitura: agora.toISOString() } : {}) })
    .eq("organization_id", conta.organization_id)
    .eq("id", conta.id);
  return { lidos, erro };
}

/** Os Resultados das peças saem dos posts ligados; o que foi digitado à mão nas outras redes fica. */
export async function somarNasPecas(
  admin: SupabaseClient,
  orgId: string,
  pecas: readonly string[],
): Promise<void> {
  for (let i = 0; i < pecas.length; i += 100) {
    const lote = pecas.slice(i, i + 100);
    const { data, error } = await admin
      .from("conteudo_posts")
      .select("peca_id, canal, numeros_24h, numeros_7d")
      .eq("organization_id", orgId)
      .in("peca_id", lote)
      .limit(1000);
    if (error) throw new Error(error.message);
    const linhas = resultadosDosPosts((data ?? []) as unknown as FotosDoPost[]);
    // Primeiro sai o que era automático: um post desligado leva os números dele.
    const { error: aoTirar } = await admin
      .from("conteudo_resultados")
      .delete()
      .eq("organization_id", orgId)
      .eq("automatico", true)
      .in("peca_id", lote);
    if (aoTirar) throw new Error(aoTirar.message);
    if (linhas.length === 0) continue;
    const { error: aoGravar } = await admin.from("conteudo_resultados").upsert(
      linhas.map((l) => ({ ...l, organization_id: orgId })),
      { onConflict: "peca_id,canal,janela" },
    );
    if (aoGravar) throw new Error(aoGravar.message);
  }
}

export interface PostParaLigar {
  id: string;
  canal: CanalDaPeca;
  publicado_em: string | null;
  peca_id: string | null;
}

/** Liga (ou desliga, com `null`) e refaz os Resultados das peças envolvidas. */
export async function ligarPost(
  admin: SupabaseClient,
  orgId: string,
  post: PostParaLigar,
  pecaId: string | null,
): Promise<ErroDoBanco> {
  const { error } = await admin
    .from("conteudo_posts")
    .update({ peca_id: pecaId })
    .eq("organization_id", orgId)
    .eq("id", post.id);
  if (error) return error;
  const pecas = [post.peca_id, pecaId].filter((p): p is string => p !== null);
  try {
    await somarNasPecas(admin, orgId, [...new Set(pecas)]);
  } catch (e) {
    return { message: e instanceof Error ? e.message : "somar" };
  }
  return null;
}
