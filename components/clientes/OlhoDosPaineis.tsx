"use client";

import { Eye, EyeSlash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O botão do olho: mostra ou esconde os números e os funis do topo do CRM. */
export function OlhoDosPaineis({
  visiveis,
  aoAlternar,
  className,
}: {
  visiveis: boolean;
  aoAlternar: () => void;
  className?: string;
}) {
  const rotulo = visiveis ? "Esconder números e funis" : "Mostrar números e funis";
  return (
    <button
      type="button"
      aria-label={rotulo}
      aria-pressed={!visiveis}
      title={rotulo}
      onClick={aoAlternar}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-secondary max-sm:size-11",
        visiveis ? "bg-card" : "border-primary bg-primary/10 text-primary",
        className,
      )}
    >
      {visiveis ? <Eye size={16} aria-hidden /> : <EyeSlash size={16} aria-hidden />}
    </button>
  );
}
