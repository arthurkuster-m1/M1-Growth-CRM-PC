/** O que o servidor lê e grava da área de Vendas. Server-only; a empresa vem sempre da sessão. */
import { randomUUID } from "node:crypto";

import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { validacaoDasRespostas } from "@/lib/guia/validacao";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { lerPublicado, ofertaDoDocumento } from "@/lib/marketing/blocos-no-documento";
import { lerChaveDePagina } from "@/lib/marketing/modulos";
import { createAdminClient } from "@/lib/supabase/admin";

import type { LinhaDoBanco, ObjecaoOuvida, OfertaComObjecoes } from "./banco";

type Db = ReturnType<typeof createAdminClient>;

/** Vendedor em diante; escrita recusa o suporte em modo leitura. */
export async function portaDeVendas(escreve: boolean) {
  const requestId = randomUUID();
  if (escreve) {
    const negado = await requireSupportWrite();
    if (negado) return { ok: false as const, response: negado };
  }
  const authz = await requireRole("agent", {
    requestId,
    resource: "vendas_objecoes",
    allowPlatformAdmin: escreve ? true : "leitura",
  });
  if (!authz.ok) return { ok: false as const, response: authz.response };
  return {
    ok: true as const,
    requestId,
    org: authz.org.orgId,
    userId: authz.user.id,
    gerente: authz.user.is_platform_admin || roleAtLeast(authz.org.role, "manager"),
    db: createAdminClient(),
  };
}

/** A tabela ainda não existe: a atualização 0748 não foi aplicada. */
export const faltaOBanco = (e: { code?: string; message?: string } | null): boolean =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /schema cache/i.test(e.message ?? ""));

export const semOBanco = (requestId: string) =>
  fail(
    "vendas_sem_migration",
    "Para guardar, falta aplicar a atualização do banco (0748). Até lá dá para consultar e treinar.",
    503,
    { requestId },
  );

export function falhaDeVendas(e: unknown, requestId: string) {
  logger.error("[vendas] falhou", {
    requestId,
    error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e),
  });
  return fail("internal_error", "Não foi possível agora. Tente de novo.", 500, { requestId });
}

const COLUNAS =
  "chave, tipo, objecao, significado, resposta, pergunta, evitar, oferta, aprovada, oculta";

export async function lerLinhas(
  db: Db,
  org: string,
): Promise<{ linhas: LinhaDoBanco[]; semBanco: boolean }> {
  const r = await db
    .from("vendas_objecoes")
    .select(COLUNAS)
    .eq("organization_id", org)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (faltaOBanco(r.error)) return { linhas: [], semBanco: true };
  if (r.error) throw new Error(r.error.message);
  return { linhas: (r.data ?? []) as unknown as LinhaDoBanco[], semBanco: false };
}

/** As ofertas PUBLICADAS e as objeções escritas nelas. */
export async function lerOfertas(db: Db, org: string): Promise<OfertaComObjecoes[]> {
  const r = await db
    .from("marketing_pages")
    .select("module_key, title, published_blocks")
    .eq("organization_id", org)
    .like("module_key", "produtos-e-ofertas%")
    .not("published_blocks", "is", null)
    .order("title")
    .limit(300);
  if (r.error) throw new Error(r.error.message);
  const linhas = (r.data ?? []) as {
    module_key: string;
    title: string;
    published_blocks: unknown;
  }[];
  return linhas.flatMap((l) => {
    if (lerChaveDePagina(l.module_key)?.tipo !== "oferta") return [];
    const oferta = ofertaDoDocumento(lerPublicado(l.published_blocks));
    return [{ chave: l.module_key, titulo: l.title, objecoes: oferta?.objecoes ?? [] }];
  });
}

/** As objeções ouvidas nas conversas de validação do Guia: só o tipo e a frase, sem quem falou. */
export async function lerOuvidas(db: Db, org: string): Promise<ObjecaoOuvida[]> {
  const r = await db
    .from("guia_onboarding")
    .select("respostas")
    .eq("organization_id", org)
    .maybeSingle();
  if (r.error) return [];
  return validacaoDasRespostas((r.data?.respostas ?? {}) as Record<string, { valor?: unknown }>)
    .conversas.filter((c) => c.objecaoFrase)
    .map((c) => ({ id: c.id, tipo: c.objecao ?? "outra", frase: c.objecaoFrase! }));
}
