import "server-only";

import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK, type AuthUser } from "@/lib/auth/types";
import type { Plano } from "@/lib/plano/planos";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createClient } from "@/lib/supabase/server";

/** A pessoa é da agência (gerente ou acima, ou da plataforma) na empresa ativa? */
export async function ehDaAgencia(): Promise<boolean> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) return false;
  return (user.is_platform_admin && !user.support) || ROLE_RANK[org.role] >= ROLE_RANK.manager;
}

/**
 * Quem monta as landing pages da empresa. No Completo, gerente ou acima. No Essencial o dono do negócio
 * costuma ser o administrador da empresa dele e só vê a prévia: monta quem é da plataforma (também em
 * acompanhamento, quando ele permite editar).
 */
export function podeMontarOSite(
  user: Pick<AuthUser, "is_platform_admin" | "platform_admin_scope" | "support">,
  plano: Plano,
): boolean {
  if (plano !== "essencial") return true;
  if (user.support) return user.support.access_mode === "full";
  return user.is_platform_admin && user.platform_admin_scope !== "support_readonly";
}

/** A pessoa monta as landing pages da empresa ativa? */
export async function montaOSite(): Promise<boolean> {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org || !(await ehDaAgencia())) return false;
  return podeMontarOSite(user, await planoDaOrganizacao(await createClient(), org.orgId));
}

/** A tela interna: quem não é da agência volta para o app. */
export async function exigirAgencia(): Promise<void> {
  if (!(await ehDaAgencia())) redirect("/app");
}
