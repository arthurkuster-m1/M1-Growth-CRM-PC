"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useTrilhaDoGuia } from "@/hooks/guia/useTrilhaDoGuia";
import { roleAtLeast } from "@/lib/auth/types";
import { CAMINHO_DA_FASE0, rotaLiberadaNaTrava, travaAtiva } from "@/lib/guia/trava";

/**
 * A trava da Fase 0 (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): com a empresa marcada como "exigida" e as
 * perguntas obrigatórias ainda sem resposta, quem administra é levado à Fase 0. Só gerente ou acima
 * (quem pode responder); os demais seguem usando o app. Não esconde o menu nem nega nada: leva à
 * Fase 0 e, enquanto leva, cobre a tela para o conteúdo não piscar.
 */
export function TravaDaFase0() {
  const org = useActiveOrgSeguro();
  const pathname = usePathname();
  const router = useRouter();
  // O Guia é do plano Completo: no Essencial não há Fase 0 para responder.
  const noPlano = usePlanoAbre("/app/guia");
  const podeResponder = noPlano && !!org && roleAtLeast(org.role, "manager");
  const q = useTrilhaDoGuia({ ativo: podeResponder });
  const trava = podeResponder && travaAtiva(q.data);
  const fechada = trava && !rotaLiberadaNaTrava(pathname ?? "");

  useEffect(() => {
    if (fechada) router.replace(CAMINHO_DA_FASE0);
  }, [fechada, router]);

  if (!fechada) return null;
  return (
    <div
      role="status"
      className="fixed inset-0 z-50 grid place-items-center bg-background text-sm text-muted-foreground"
    >
      Abrindo as perguntas iniciais…
    </div>
  );
}
