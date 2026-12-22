/**
 * GET /api/v1/marketing/conteudo/imagens/<empresa>/<arquivo> — a imagem de uma peça.
 *
 * A empresa vai no caminho porque uma `<img>` não carrega o header do Modo agência. Ela nunca vale
 * sozinha: só passa a empresa da sessão ou um cliente que a pessoa atende no
 * Modo agência.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { clientesDaAgencia } from "@/lib/agencia/acesso";
import { requireRole } from "@/lib/auth/require-role";
import { entregarImagem } from "@/lib/marketing/entregar-imagem";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; arquivo: string }> },
): Promise<Response> {
  const authz = await requireRole("viewer", {
    requestId: randomUUID(),
    resource: "conteudo_pecas",
    allowPlatformAdmin: "leitura",
  });
  if (!authz.ok) return authz.response;
  const { org, arquivo } = await params;
  const deOutroCliente = async () =>
    !authz.user.support && (await clientesDaAgencia(authz.user)).some((c) => c.id === org);
  if (org !== authz.org.orgId && !(await deOutroCliente()))
    return new Response(null, { status: 404 });
  return entregarImagem(org, arquivo, "private");
}
