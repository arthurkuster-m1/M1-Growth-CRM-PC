import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * POST /api/v1/marketing/imagens — sobe UMA imagem (multipart `file`) para as páginas de
 * Marketing e devolve o NOME do arquivo (`<uuid>.<png|jpg>`), que o bloco guarda.
 *
 * Só a agência (manager+) envia. O caminho é gerado AQUI com a empresa da sessão — nunca
 * aceito do cliente — e o tipo sai dos BYTES, não do `Content-Type` que quem envia escolheu.
 * SVG é recusado (executa script quando aberto direto do endereço). Sem auditoria: é rascunho;
 * publicar, que é o que o cliente passa a ver, audita.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { receberImagem } from "@/lib/marketing/receber-imagem";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", {
    requestId,
    resource: "marketing_pages",
    allowPlatformAdmin: true,
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);

  return receberImagem(req, { orgId: authz.org.orgId, userId: authz.user.id, requestId, t });
}
