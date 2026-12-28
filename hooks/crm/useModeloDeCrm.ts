"use client";

import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import { MODELO_PADRAO, type ModeloDeCrm } from "@/lib/crm/modelo";

/**
 * O modelo de CRM da empresa ativa (completo ou simples) e o que a agência ligou nele. Fora do app
 * logado (a vitrine da agenda) não há empresa: vale o completo.
 */
export function useModeloDeCrm(): ModeloDeCrm {
  return useActiveOrgSeguro()?.crm_modelo ?? MODELO_PADRAO;
}
