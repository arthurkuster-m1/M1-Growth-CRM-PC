import "server-only";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import type { StatusDaPeca } from "@/lib/conteudo/pecas";
import { COLUNAS_DO_POST, lerPost } from "@/lib/conteudo/posts";
import { ligarPost, type PostParaLigar } from "@/lib/conteudo/posts-servidor";
import {
  carregarPeca,
  erroDoConteudo,
  pecaNaoEncontrada,
  type AcessoAoConteudo,
} from "@/lib/conteudo/servidor";
import { dataIsoNoFuso, fusoDaOrganizacao } from "@/lib/propostas/data-no-fuso";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_AR: readonly StatusDaPeca[] = ["no_ar", "pausado", "validado"];

/**
 * Liga o post à peça (ou desliga, com `null`) e responde. Peça com post real está no ar: a etapa, a
 * rede e a data que faltarem são preenchidas pelo que o post diz.
 */
export async function responderLigacao(
  a: AcessoAoConteudo,
  post: PostParaLigar,
  pecaId: string | null,
): Promise<Response> {
  if (post.peca_id && pecaId && post.peca_id !== pecaId) {
    return fail(
      "state_conflict",
      a.t("Este post já está ligado a outra peça. Desligue de lá primeiro."),
      409,
      { requestId: a.requestId },
    );
  }
  const admin = createAdminClient();
  if (pecaId) {
    const { peca, erro } = await carregarPeca(a, pecaId);
    if (erro) return erroDoConteudo(a, erro, "Erro ao carregar a peça.");
    if (!peca) return pecaNaoEncontrada(a);
    const mudanca: Record<string, unknown> = {};
    if (!NO_AR.includes(peca.status)) mudanca.status = "no_ar";
    if (!peca.canais.includes(post.canal)) mudanca.canais = [...peca.canais, post.canal];
    if (!peca.data_prevista && post.publicado_em) {
      const fuso = await fusoDaOrganizacao(a.supabase, a.orgId);
      mudanca.data_prevista = dataIsoNoFuso(new Date(post.publicado_em), fuso);
    }
    if (Object.keys(mudanca).length > 0) {
      const { error } = await admin
        .from("conteudo_pecas")
        .update(mudanca)
        .eq("organization_id", a.orgId)
        .eq("id", pecaId);
      if (error) return erroDoConteudo(a, error, "Erro ao salvar a peça.");
    }
  }
  const erro = await ligarPost(admin, a.orgId, post, pecaId);
  if (erro) return erroDoConteudo(a, erro, "Erro ao ligar o post.");
  await audit({
    action: pecaId ? "conteudo_post.linked" : "conteudo_post.unlinked",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_posts",
    resourceId: post.id,
    metadata: { peca_id: pecaId ?? post.peca_id, canal: post.canal },
    requestId: a.requestId,
    bypassedRls: true,
  });
  const { data } = await admin
    .from("conteudo_posts")
    .select(COLUNAS_DO_POST)
    .eq("organization_id", a.orgId)
    .eq("id", post.id)
    .maybeSingle();
  return ok(
    { post: data ? lerPost(data as unknown as Record<string, unknown>) : null },
    { requestId: a.requestId },
  );
}
