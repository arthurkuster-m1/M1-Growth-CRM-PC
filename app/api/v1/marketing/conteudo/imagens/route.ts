/**
 * POST /api/v1/marketing/conteudo/imagens — sobe UMA imagem (multipart `file`) de uma peça e devolve
 * o nome do arquivo. Igual à das páginas de Marketing, mas guarda na empresa do Modo agência (o
 * cliente que está sendo editado, reconferido), e não na da sessão. Só a agência (manager+).
 */
import { type NextRequest } from "next/server";

import { autorizarConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { receberImagem } from "@/lib/marketing/receber-imagem";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  return receberImagem(req, a);
}
