/**
 * GET /p/<token>/arq/<arquivo> — uma imagem ou um anexo de uma página, para quem tem o LINK (sem
 * login). A empresa vem do link, e só sai o arquivo que alguma página mostrada por ele usa.
 * `?baixar=<nome>` força o download com o nome original.
 */
import { headers } from "next/headers";
import { type NextRequest } from "next/server";

import { NOME_DE_ARQUIVO_DE_NOTA } from "@/lib/anotacoes/midia/regras";
import { entregarArquivo } from "@/lib/anotacoes/midia/servidor";
import { acessoPermitido, linkMostraArquivo, resolverLink } from "@/lib/marketing/publico";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string; arquivo: string }> },
): Promise<Response> {
  const { token, arquivo } = await params;
  const ip = ipDoCliente(await headers()) ?? "local";
  if (!(await acessoPermitido(ip))) return new Response(null, { status: 429 });
  if (!NOME_DE_ARQUIVO_DE_NOTA.test(arquivo)) return new Response(null, { status: 404 });

  const link = await resolverLink(token);
  if (!link || !(await linkMostraArquivo(link, arquivo)))
    return new Response(null, { status: 404 });
  return entregarArquivo(link.organizationId, arquivo, req.nextUrl.searchParams.get("baixar"));
}
