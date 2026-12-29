"use client";

import { useAuthOpcional } from "@/hooks/auth/AuthProvider";
import { roleAtLeast } from "@/lib/auth/types";
import { planoPermite } from "@/lib/plano/planos";

/** Quem chega às Finanças: gerente ou acima (ou a plataforma), com a área aberta no plano. */
export function usePodeVerFinancas(): boolean {
  const auth = useAuthOpcional();
  if (!auth?.activeOrg) return false;
  const { user, activeOrg } = auth;
  return (
    planoPermite(activeOrg.plano ?? "completo", "/app/financas") &&
    ((user.is_platform_admin && !user.support) || roleAtLeast(activeOrg.role, "manager"))
  );
}
