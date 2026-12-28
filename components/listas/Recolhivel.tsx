"use client";

import type { ReactNode } from "react";

import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** Um bloco que abre e fecha pelo título. O conteúdo só é montado aberto. */
export function Recolhivel({
  titulo,
  texto,
  aberto,
  onAlternar,
  children,
  id,
}: {
  titulo: string;
  texto: string;
  aberto: boolean;
  onAlternar: () => void;
  children: ReactNode;
  id: string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <h2>
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={id}
          onClick={onAlternar}
          data-testid={`abrir-${id}`}
          className="flex min-h-16 w-full items-center gap-3 p-4 text-left hover:bg-secondary/60"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold tracking-tight">{titulo}</span>
            <span className="block text-sm text-muted-foreground">{texto}</span>
          </span>
          <CaretDown
            size={20}
            aria-hidden
            className={cn(
              "shrink-0 text-muted-foreground transition-transform",
              aberto && "rotate-180",
            )}
          />
        </button>
      </h2>
      {aberto && (
        <div id={id} className="border-t border-border">
          {children}
        </div>
      )}
    </section>
  );
}
