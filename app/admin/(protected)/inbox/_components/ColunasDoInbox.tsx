"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useT } from "@/hooks/i18n/useT";
import { CaretLeft } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * A lista (360px) e a conversa, lado a lado no computador. No celular só cabe uma: a lista, ou a
 * conversa aberta com o "Voltar". Antes a lista ocupava a tela inteira e a conversa ficava fora dela.
 */
export function ColunasDoInbox({ lista, children }: { lista: ReactNode; children: ReactNode }) {
  const t = useT();
  const emConversa = (usePathname() ?? "") !== "/admin/inbox";
  return (
    <div className="flex h-full w-full overflow-hidden">
      <aside
        className={cn(
          "flex h-full w-full shrink-0 flex-col lg:w-[360px] lg:border-r lg:border-border",
          emConversa && "max-lg:hidden",
        )}
      >
        {lista}
      </aside>
      <div
        className={cn(
          "flex min-w-0 flex-1 overflow-hidden max-lg:flex-col",
          !emConversa && "max-lg:hidden",
        )}
      >
        <Link
          href="/admin/inbox"
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground lg:hidden"
        >
          <CaretLeft size={14} aria-hidden />
          {t("Voltar")}
        </Link>
        {children}
      </div>
    </div>
  );
}
