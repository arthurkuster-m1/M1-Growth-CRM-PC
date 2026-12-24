import "server-only";

import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";

/** A pessoa é da agência (gerente ou acima, ou da plataforma) na empresa ativa? */
export async function ehDaAgencia(): Promise<boolean> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) return false;
  return (user.is_platform_admin && !user.support) || ROLE_RANK[org.role] >= ROLE_RANK.manager;
}

/** A tela interna: quem não é da agência volta para o app. */
export async function exigirAgencia(): Promise<void> {
  if (!(await ehDaAgencia())) redirect("/app");
}
