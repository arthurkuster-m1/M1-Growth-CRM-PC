"use client";

import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { MODELO_PADRAO, type ModeloDeCrm } from "@/lib/crm/modelo";

/** O modelo de CRM da empresa ativa (completo ou simples) e o que a agência ligou nele. */
export function useModeloDeCrm(): ModeloDeCrm {
  return useActiveOrg()?.crm_modelo ?? MODELO_PADRAO;
}
