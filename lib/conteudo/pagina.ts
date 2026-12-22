import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { HEADER_EMBUTIDO } from "@/lib/agencia/cliente-da-aba";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";

/** Quem abre a página é da agência (gerente ou acima)? As rotas reconferem; aqui é só a porta. */
export async function gereOConteudo(): Promise<boolean> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  return roleAtLeast(org.role, "manager") || (user.is_platform_admin && !user.support);
}

/**
 * Telas internas da agência: o cliente é levado para a Aprovação. No quadro do Modo agência a empresa
 * é outra que a da sessão, e quem confere o acesso são as rotas de dados.
 */
export async function exigirGestaoDoConteudo(): Promise<void> {
  if ((await headers()).get(HEADER_EMBUTIDO) === "1") {
    await requireAuth();
    return;
  }
  if (!(await gereOConteudo())) redirect("/app/conteudo/aprovacao");
}
