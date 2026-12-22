/**
 * POST /api/v1/agenda/arquivos — sobe UM arquivo ou imagem para a página de um compromisso (ou o
 * modelo dela) e devolve o NOME dele. Vai para o mesmo lugar dos arquivos das Anotações e é lido pela
 * mesma rota; a diferença é quem envia: aqui quem atende (agent+) também anota.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { receberArquivo } from "@/lib/anotacoes/midia/servidor";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", {
    requestId,
    resource: "agenda",
  });
  if (!authz.ok) return authz.response;
  return receberArquivo(req, {
    requestId,
    userId: authz.user.id,
    orgId: authz.org.orgId,
    t: (texto) => traduzir(texto, authz.user.idioma),
  });
}
