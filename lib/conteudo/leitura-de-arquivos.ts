import "server-only";

import { randomUUID } from "node:crypto";

import { clientesDaAgencia } from "@/lib/agencia/acesso";
import { requireRole } from "@/lib/auth/require-role";

/**
 * Quem pode LER um arquivo de peça. A empresa vai no caminho porque uma `<img>` não carrega o header
 * do Modo agência. Ela nunca vale sozinha: só passa a empresa da sessão ou um cliente que a pessoa
 * atende no Modo agência. Devolve a recusa, ou `null` quando pode.
 */
export async function recusaDeLeitura(org: string): Promise<Response | null> {
  const authz = await requireRole("viewer", {
    requestId: randomUUID(),
    resource: "conteudo_pecas",
    allowPlatformAdmin: "leitura",
  });
  if (!authz.ok) return authz.response;
  const deOutroCliente = async () =>
    !authz.user.support && (await clientesDaAgencia(authz.user)).some((c) => c.id === org);
  if (org !== authz.org.orgId && !(await deOutroCliente()))
    return new Response(null, { status: 404 });
  return null;
}
