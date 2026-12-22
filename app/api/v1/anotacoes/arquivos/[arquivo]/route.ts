/**
 * GET /api/v1/anotacoes/arquivos/<nome> — um arquivo de uma página de anotação ou de um compromisso,
 * para quem está logado na empresa (a empresa vem da SESSÃO; o nome é validado pela forma, não há
 * como sair da pasta dela). Imagem conhecida aparece na tela; qualquer outro tipo só baixa.
 * `?baixar=<nome>` força o download com o nome original.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { entregarArquivo } from "@/lib/anotacoes/midia/servidor";
import { requireRole } from "@/lib/auth/require-role";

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
  return entregarArquivo(authz.org.orgId, arquivo, req.nextUrl.searchParams.get("baixar"));
}
