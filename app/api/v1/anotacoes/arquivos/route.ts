/**
 * POST /api/v1/anotacoes/arquivos — sobe UM arquivo ou imagem (multipart `file`, até 25 MB) para as
 * páginas de anotação e devolve o NOME dele, que o bloco guarda. Só a agência (manager+) envia. Sem
 * auditoria: é conteúdo de página, salvo a cada pausa de digitação.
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
  const authz = await requireRole("manager", {
    requestId,
    resource: "notes_pages",
    allowPlatformAdmin: true,
  });
  if (!authz.ok) return authz.response;
  return receberArquivo(req, {
    requestId,
    userId: authz.user.id,
    orgId: authz.org.orgId,
    t: (texto) => traduzir(texto, authz.user.idioma),
  });
}
