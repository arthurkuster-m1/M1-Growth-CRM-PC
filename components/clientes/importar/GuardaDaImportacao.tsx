"use client";

import type { ReactNode } from "react";

import { LinkVoltar } from "@/components/ui/LinkVoltar";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";

/** A importação que a agência desligou para esta empresa: o endereço antigo explica, não quebra. */
export function GuardaDaImportacao({ children }: { children: ReactNode }) {
  const { recursos } = useModeloDeCrm();
  if (recursos.importar) return <>{children}</>;
  return (
    <div className="p-0 sm:p-6">
      <div className="grid gap-3 rounded-2xl border bg-card p-6 text-sm">
        <LinkVoltar href="/app/clientes">Clientes</LinkVoltar>
        <p>A importação de planilha não está ligada para esta empresa.</p>
      </div>
    </div>
  );
}
