import "server-only";

import { randomUUID } from "node:crypto";

import { clienteDaRequisicao, ehRecusa } from "@/lib/agencia/cliente-da-requisicao";
import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { lerConfig, type ConfigDoConteudo } from "@/lib/conteudo/config";
import {
  COLUNAS_DA_PECA,
  comACopia,
  linhasDoPlaybook,
  pecaDaLinha,
  semCamposInternos,
  VISIVEIS_AO_CLIENTE,
  type Peca,
} from "@/lib/conteudo/pecas";
import { faltaMigration } from "@/lib/financas/servidor";
import { traduzir } from "@/lib/i18n/dicionario";
import { lerBlocos } from "@/lib/marketing/blocos";
import { MODULO_DO_PLAYBOOK } from "@/lib/marketing/modulos";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * A porta das rotas de Conteúdo: papel mínimo, a empresa da sessão (ou o cliente do Modo agência,
 * reconferido) e o banco com a RLS de quem chama. `podeEditar` = gerente ou acima, a agência.
 */
export async function autorizarConteudo(papel: "viewer" | "manager", escrita: boolean) {
  const requestId = randomUUID();
  const authz = await requireRole(papel, {
    requestId,
    resource: "conteudo_pecas",
    allowPlatformAdmin: escrita ? true : "leitura",
  });
  if (!authz.ok) return { ok: false as const, response: authz.response };
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const outro = await clienteDaRequisicao(authz.user, authz.org.orgId, escrita, t, requestId);
  if (outro && ehRecusa(outro)) return { ok: false as const, response: outro.response };
  return {
    ok: true as const,
    requestId,
    t,
    userId: authz.user.id,
    autor: (authz.user.full_name ?? "").slice(0, 200),
    orgId: outro ? outro.orgId : authz.org.orgId,
    podeEditar: outro
      ? outro.podeEditar
      : roleAtLeast(authz.org.role, "manager") ||
        (authz.user.is_platform_admin && !authz.user.support),
    supabase: outro ? outro.supabase : await createClient(),
  };
}
export type AcessoAoConteudo = Extract<Awaited<ReturnType<typeof autorizarConteudo>>, { ok: true }>;

export const pecaNaoEncontrada = (a: AcessoAoConteudo) =>
  fail("not_found", a.t("Peça não encontrada."), 404, { requestId: a.requestId });

export const dadosInvalidos = (a: AcessoAoConteudo, mensagem = "Dados inválidos.") =>
  fail("validation_failed", a.t(mensagem), 422, { requestId: a.requestId });

/** Erro do banco → o que dizer. Sem a migration 0722, a tela avisa em vez de só falhar. */
export function erroDoConteudo(
  a: AcessoAoConteudo,
  erro: { code?: string; message?: string } | null,
  mensagem: string,
) {
  if (faltaMigration(erro)) {
    return fail(
      "conteudo_sem_migration",
      a.t("O banco ainda não recebeu a atualização do Conteúdo (migration 0722)."),
      503,
      { requestId: a.requestId },
    );
  }
  return fail("internal_error", a.t(mensagem), 500, { requestId: a.requestId });
}

/**
 * As peças em "ajuste pedido" como o CLIENTE as vê: a cópia do último envio. A linha real está
 * fechada para ele na RLS, então a leitura é do servidor, sempre presa à empresa já conferida.
 */
export async function pecasEmAjusteParaOCliente(
  orgId: string,
  id?: string,
): Promise<{ pecas: Peca[]; erro: { code?: string; message?: string } | null }> {
  const admin = createAdminClient();
  let consulta = admin
    .from("conteudo_pecas")
    .select("id, status, data_prevista, versao, enviado_em, position")
    .eq("organization_id", orgId)
    .eq("status", "ajuste_pedido");
  if (id) consulta = consulta.eq("id", id);
  const { data, error } = await consulta.limit(200);
  if (error) return { pecas: [], erro: error };
  const linhas = (data ?? []) as Array<Record<string, unknown>>;
  if (linhas.length === 0) return { pecas: [], erro: null };
  const { data: envios, error: erroDosEnvios } = await admin
    .from("conteudo_pecas_historico")
    .select("peca_id, versao, copia")
    .eq("organization_id", orgId)
    .eq("tipo", "envio")
    .in(
      "peca_id",
      linhas.map((l) => String(l.id)),
    )
    .order("versao", { ascending: false })
    .limit(1000);
  if (erroDosEnvios) return { pecas: [], erro: erroDosEnvios };
  const pecas = linhas.flatMap((l) => {
    const envio = (envios ?? []).find((e) => e.peca_id === l.id && e.versao === l.versao);
    // Sem a cópia não se mostra nada: melhor faltar um cartão do que vazar o texto em mudança.
    if (!envio?.copia) return [];
    return [semCamposInternos(pecaDaLinha(comACopia(l, envio.copia as Record<string, unknown>)))];
  });
  return { pecas, erro: null };
}

/** Uma peça, do jeito que quem pede pode vê-la; `null` quando não existe (ou não é para ele). */
export async function carregarPeca(
  a: AcessoAoConteudo,
  id: string,
): Promise<{ peca: Peca | null; erro: { code?: string; message?: string } | null }> {
  let consulta = a.supabase
    .from("conteudo_pecas")
    .select(COLUNAS_DA_PECA)
    .eq("organization_id", a.orgId)
    .eq("id", id);
  if (!a.podeEditar) consulta = consulta.in("status", [...VISIVEIS_AO_CLIENTE]);
  const { data, error } = await consulta.maybeSingle();
  if (error) return { peca: null, erro: error };
  if (data) {
    const peca = pecaDaLinha(data as unknown as Record<string, unknown>);
    return { peca: a.podeEditar ? peca : semCamposInternos(peca), erro: null };
  }
  if (a.podeEditar) return { peca: null, erro: null };
  const { pecas, erro } = await pecasEmAjusteParaOCliente(a.orgId, id);
  return { peca: pecas[0] ?? null, erro };
}

export async function carregarConfig(a: AcessoAoConteudo): Promise<{
  config: ConfigDoConteudo;
  erro: { code?: string; message?: string } | null;
}> {
  const { data, error } = await a.supabase
    .from("conteudo_config")
    .select("canais, linhas")
    .eq("organization_id", a.orgId)
    .maybeSingle();
  return { config: lerConfig(data), erro: error };
}

/** As linhas editoriais escritas no Playbook (o rascunho da agência ou, sem ele, o publicado). */
export async function linhasEscritasNoPlaybook(a: AcessoAoConteudo): Promise<string[]> {
  const { data: pagina } = await a.supabase
    .from("marketing_pages")
    .select("id, published_blocks")
    .eq("organization_id", a.orgId)
    .eq("module_key", MODULO_DO_PLAYBOOK.chave)
    .maybeSingle();
  if (!pagina) return [];
  const { data: rascunho } = await a.supabase
    .from("marketing_page_drafts")
    .select("blocks")
    .eq("organization_id", a.orgId)
    .eq("page_id", pagina.id)
    .maybeSingle();
  return linhasDoPlaybook(lerBlocos(rascunho?.blocks ?? pagina.published_blocks));
}
