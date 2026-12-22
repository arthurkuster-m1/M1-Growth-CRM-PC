/**
 * POST /api/v1/marketing/conteudo/arquivos — sobe UM arquivo ou imagem (multipart `file`, até 25 MB)
 * para o roteiro de uma peça e devolve o nome dele. Guarda na empresa do Modo agência (o cliente que
 * está sendo editado, reconferido), e não na da sessão. Só a agência (manager+).
 */
import { type NextRequest } from "next/server";

import { receberArquivo } from "@/lib/anotacoes/midia/servidor";
import { autorizarConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  return receberArquivo(req, a);
}
