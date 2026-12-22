/**
 * GET   /api/v1/marketing/conteudo/posts/[id] — um post com a legenda inteira (manager+).
 * PATCH /api/v1/marketing/conteudo/posts/[id] — liga a uma peça, ou desliga com `null` (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { responderLigacao } from "@/lib/conteudo/ligar-servidor";
import { COLUNAS_DO_POST, lerPost, ligacaoSchema } from "@/lib/conteudo/posts";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoConteudo,
  type AcessoAoConteudo,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

async function carregar(a: AcessoAoConteudo, id: string) {
  if (!z.string().uuid().safeParse(id).success) return { linha: null, erro: null };
  const { data, error } = await a.supabase
    .from("conteudo_posts")
    .select(`${COLUNAS_DO_POST}, legenda`)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .maybeSingle();
  return { linha: data as unknown as Record<string, unknown> | null, erro: error };
}
const naoTem = (a: AcessoAoConteudo) =>
  fail("not_found", a.t("Post não encontrado."), 404, { requestId: a.requestId });

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const { linha, erro } = await carregar(a, (await ctx.params).id);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar o post.");
  if (!linha) return naoTem(a);
  return ok(
    { post: lerPost(linha), legenda: String(linha.legenda ?? "") },
    { requestId: a.requestId },
  );
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = ligacaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { linha, erro } = await carregar(a, (await ctx.params).id);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar o post.");
  if (!linha) return naoTem(a);
  return responderLigacao(a, lerPost(linha), corpo.data.peca_id);
}
