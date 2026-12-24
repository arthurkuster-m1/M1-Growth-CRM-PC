import "server-only";

import { randomUUID } from "node:crypto";

import { clientesDaAgencia, type ClienteDaAgencia } from "@/lib/agencia/acesso";
import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import type { AuthUser } from "@/lib/auth/types";

/**
 * A porta das rotas que falam de VÁRIOS clientes ao mesmo tempo. Devolve os clientes que a pessoa administra; o que a
 * rota lê ou grava é sempre recortado por esta lista, nunca por um id que veio do navegador sem passar por `cliente()`.
 */
export async function autorizarAgencia(): Promise<
  | { ok: false; response: Response }
  | {
      ok: true;
      requestId: string;
      user: AuthUser;
      clientes: ClienteDaAgencia[];
      ids: string[];
      cliente: (id: unknown) => ClienteDaAgencia | null;
    }
> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "agencia" });
  if (!authz.ok) return authz;
  const clientes = authz.user.support ? [] : await clientesDaAgencia(authz.user);
  if (clientes.length === 0) {
    return {
      ok: false,
      response: fail("forbidden", "Você não administra nenhum cliente.", 403, { requestId }),
    };
  }
  return {
    ok: true,
    requestId,
    user: authz.user,
    clientes,
    ids: clientes.map((c) => c.id),
    cliente: (id) => clientes.find((c) => c.id === id) ?? null,
  };
}

export const semAcessoAoCliente = (requestId: string) =>
  fail("forbidden", "Você não tem acesso a este cliente.", 403, { requestId });
