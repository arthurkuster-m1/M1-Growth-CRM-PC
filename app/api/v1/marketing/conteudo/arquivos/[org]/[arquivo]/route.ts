/**
 * GET /api/v1/marketing/conteudo/arquivos/<empresa>/<arquivo> — um arquivo do roteiro de uma peça. `?baixar=<nome>` força o
 * download com o nome original.
 * Quem pode ler: `recusaDeLeitura`.
 */
import { type NextRequest } from "next/server";

import { entregarArquivo } from "@/lib/anotacoes/midia/servidor";
import { recusaDeLeitura } from "@/lib/conteudo/leitura-de-arquivos";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ org: string; arquivo: string }> },
): Promise<Response> {
  const { org, arquivo } = await params;
  return (
    (await recusaDeLeitura(org)) ??
    entregarArquivo(org, arquivo, req.nextUrl.searchParams.get("baixar"))
  );
}
