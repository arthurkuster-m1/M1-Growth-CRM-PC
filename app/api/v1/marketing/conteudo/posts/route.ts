/**
 * GET  /api/v1/marketing/conteudo/posts?dias=90 (ou ?peca=<id>) — os posts reais (manager+).
 * POST /api/v1/marketing/conteudo/posts — liga uma peça a um post pelo link (manager+). O post pode
 *     já ter sido lido da conta, ter acabado de sair (lê a conta na hora) ou não ser de uma conta
 *     conectada: aí fica só o link, sem números.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok } from "@/lib/api/wrappers";
import {
  COLUNAS_DO_POST,
  ehAutomatica,
  lerLinkDoPost,
  lerPost,
  linkDoPostSchema,
  type PostDoConteudo,
} from "@/lib/conteudo/posts";
import { responderLigacao } from "@/lib/conteudo/ligar-servidor";
import {
  COLUNAS_DA_CONTA,
  lerConta,
  type ContaParaLer,
  type PostParaLigar,
} from "@/lib/conteudo/posts-servidor";
import { autorizarConteudo, dadosInvalidos, erroDoConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const PAGINA = 1000;
const MAXIMO_DE_PAGINAS = 10;
const RECENTE_MS = 60_000;

export async function GET(req: NextRequest): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const { searchParams } = new URL(req.url);
  const peca = searchParams.get("peca");
  if (peca && !z.string().uuid().safeParse(peca).success) return dadosInvalidos(a);
  const dias = Math.min(Math.max(Number(searchParams.get("dias")) || 90, 1), 3650);
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  const posts: PostDoConteudo[] = [];
  for (let i = 0; i < MAXIMO_DE_PAGINAS; i++) {
    let q = a.supabase
      .from("conteudo_posts")
      .select(COLUNAS_DO_POST)
      .eq("organization_id", a.orgId);
    // O link guardado sem conta não tem data: aparece em qualquer período.
    q = peca ? q.eq("peca_id", peca) : q.or(`publicado_em.gte.${desde},publicado_em.is.null`);
    const { data, error } = await q
      .order("publicado_em", { ascending: false, nullsFirst: true })
      .order("id")
      .range(i * PAGINA, (i + 1) * PAGINA - 1);
    if (error) return erroDoConteudo(a, error, "Erro ao carregar os posts.");
    posts.push(...(data ?? []).map((l) => lerPost(l as unknown as Record<string, unknown>)));
    if ((data ?? []).length < PAGINA) break;
  }
  return ok({ posts }, { requestId: a.requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = linkDoPostSchema.safeParse(await req.json().catch(() => null));
  const link = corpo.success ? lerLinkDoPost(corpo.data.url) : null;
  if (!corpo.success || !link) {
    return dadosInvalidos(a, "Este não parece o link de um post. Abra o post e copie o link dele.");
  }
  if (corpo.data.canal && link.canal === "blog") link.canal = corpo.data.canal;
  const admin = createAdminClient();
  const achar = () =>
    admin
      .from("conteudo_posts")
      .select("id, canal, publicado_em, peca_id")
      .eq("organization_id", a.orgId)
      .eq("canal", link.canal)
      .eq("codigo", link.codigo)
      .maybeSingle();

  let { data: post, error } = await achar();
  if (error) return erroDoConteudo(a, error, "Erro ao ligar o post.");
  if (!post && ehAutomatica(link.canal)) {
    // Pode ter acabado de sair: lê a conta agora, em vez de esperar a próxima hora.
    const { data: contas } = await admin
      .from("conteudo_contas")
      .select(COLUNAS_DA_CONTA)
      .eq("organization_id", a.orgId)
      .eq("rede", link.canal)
      .limit(5);
    for (const conta of (contas ?? []) as unknown as ContaParaLer[]) {
      const ultima = conta.ultima_leitura ? new Date(conta.ultima_leitura).getTime() : 0;
      if (Date.now() - ultima > RECENTE_MS) await lerConta(admin, conta, 10);
    }
    if ((contas ?? []).length > 0) ({ data: post, error } = await achar());
  }
  if (!post && !error) {
    ({ data: post, error } = await admin
      .from("conteudo_posts")
      .insert({
        organization_id: a.orgId,
        canal: link.canal,
        codigo: link.codigo,
        url: link.url,
      })
      .select("id, canal, publicado_em, peca_id")
      .single());
  }
  if (error || !post) return erroDoConteudo(a, error, "Erro ao ligar o post.");
  return responderLigacao(a, post as PostParaLigar, corpo.data.peca_id);
}
