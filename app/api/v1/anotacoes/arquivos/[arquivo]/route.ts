/**
 * GET /api/v1/anotacoes/arquivos/<nome> — um arquivo de uma página de anotação, para quem está
 * logado na empresa (a empresa vem da SESSÃO; o nome é validado pela forma, não há como sair da
 * pasta dela). Imagem conhecida aparece na tela; qualquer outro tipo só baixa. `?baixar=<nome>`
 * força o download com o nome original.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { NOME_DE_ARQUIVO_DE_NOTA, TIPO_DA_IMAGEM } from "@/lib/anotacoes/midia/regras";
import { BUCKET_DAS_NOTAS, caminhoDoArquivo } from "@/lib/anotacoes/midia/servidor";
import { requireRole } from "@/lib/auth/require-role";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ arquivo: string }> },
): Promise<Response> {
  const authz = await requireRole("viewer", {
    requestId: randomUUID(),
    resource: "notes_pages",
    allowPlatformAdmin: "leitura",
  });
  if (!authz.ok) return authz.response;

  const { arquivo } = await params;
  if (!NOME_DE_ARQUIVO_DE_NOTA.test(arquivo)) return new Response(null, { status: 404 });
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET_DAS_NOTAS)
    .download(caminhoDoArquivo(authz.org.orgId, arquivo));
  if (error || !data) {
    if (error) logger.warn("[anotacoes/arquivos] leitura falhou", { detalhe: error.message });
    return new Response(null, { status: 404 });
  }

  const extensao = arquivo.includes(".") ? arquivo.slice(arquivo.lastIndexOf(".") + 1) : "";
  const imagem = TIPO_DA_IMAGEM[extensao];
  const pedido = req.nextUrl.searchParams.get("baixar");
  const nome = (pedido || arquivo.slice(37)).replace(/[\r\n]/g, " ").slice(0, 200);
  return new Response(await data.arrayBuffer(), {
    headers: {
      "Content-Type": imagem ?? "application/octet-stream",
      ...(imagem && !pedido
        ? {}
        : { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}` }),
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
