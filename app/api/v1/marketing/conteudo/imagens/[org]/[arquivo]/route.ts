/**
 * GET /api/v1/marketing/conteudo/imagens/<empresa>/<arquivo> — a imagem de uma peça.
 * Quem pode ler: `recusaDeLeitura`.
 */
import { type NextRequest } from "next/server";

import { recusaDeLeitura } from "@/lib/conteudo/leitura-de-arquivos";
import { entregarImagem } from "@/lib/marketing/entregar-imagem";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; arquivo: string }> },
): Promise<Response> {
  const { org, arquivo } = await params;
  return (await recusaDeLeitura(org)) ?? entregarImagem(org, arquivo, "private");
}
