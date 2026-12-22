/**
 * GET /api/v1/financas/produtos  os produtos da loja com a categoria de receita de cada um
 * PUT /api/v1/financas/produtos  liga (ou desliga, com category_id null) um produto a uma categoria
 * Piso `manager`; a empresa é a da sessão, nunca do corpo. Ao gravar, o banco atualiza as entradas
 * das vendas daquele produto (migration 0721).
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { autorizarFinancas, lerCorpo, respostaDeErroDoBanco } from "@/lib/financas/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const ligacaoSchema = z.object({
  product_id: z.string().uuid("Produto inválido."),
  category_id: z.string().uuid("Categoria inválida.").nullable(),
});

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const [produtos, ligacoes] = await Promise.all([
    supabase
      .from("marketing_pages")
      .select("id, title")
      .eq("organization_id", orgId)
      .like("module_key", "produtos-e-ofertas--%")
      .order("title"),
    supabase
      .from("fin_product_category")
      .select("product_id, category_id")
      .eq("organization_id", orgId),
  ]);
  const erro = produtos.error ?? ligacoes.error;
  if (erro) return respostaDeErroDoBanco(erro, requestId, "produtos.ler");
  const categoriaDe = new Map(
    (ligacoes.data ?? []).map((l) => [l.product_id as string, l.category_id as string]),
  );
  return ok(
    (produtos.data ?? []).map((p) => ({
      product_id: p.id as string,
      nome: (p.title as string) || "Produto",
      category_id: categoriaDe.get(p.id as string) ?? null,
    })),
    { requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const corpo = await lerCorpo(req, ligacaoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const { product_id, category_id } = corpo.dados;
  const { error } = category_id
    ? await supabase
        .from("fin_product_category")
        .upsert(
          { organization_id: orgId, product_id, category_id },
          { onConflict: "organization_id,product_id" },
        )
    : await supabase
        .from("fin_product_category")
        .delete()
        .eq("organization_id", orgId)
        .eq("product_id", product_id);
  if (error) return respostaDeErroDoBanco(error, requestId, "produtos.ligar");
  await audit({
    action: "financas.categoria_do_produto_alterada",
    resourceType: "fin_product_category",
    resourceId: product_id,
    requestId,
  });
  return ok({ product_id, category_id }, { requestId });
}
