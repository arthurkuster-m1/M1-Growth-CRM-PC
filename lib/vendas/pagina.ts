import "server-only";

import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";

/** A porta das telas de Vendas: vendedor em diante. As rotas reconferem. */
export async function exigirVendedor(): Promise<{ gerente: boolean }> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  const agencia = user.is_platform_admin && !user.support;
  if (!agencia && !roleAtLeast(org.role, "agent")) redirect("/403");
  return { gerente: agencia || roleAtLeast(org.role, "manager") };
}
