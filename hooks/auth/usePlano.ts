"use client";

import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import { planoPermite } from "@/lib/plano/planos";

/**
 * O plano da empresa abre este caminho (página ou `/api/v1/...`)? Serve para a tela não pedir nem
 * oferecer o que o servidor recusaria; quem barra de verdade é o `proxy.ts` e o `requireRole`.
 */
export function usePlanoAbre(caminho: string): boolean {
  return planoPermite(useActiveOrgSeguro()?.plano ?? "completo", caminho);
}
