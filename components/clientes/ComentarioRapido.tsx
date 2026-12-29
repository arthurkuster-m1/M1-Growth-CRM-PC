"use client";

import { ChatCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * O COMENTÁRIO DE UMA LINHA do lead ("como está este lead?"), sempre à vista no alto da ficha e do
 * Modo prospecção. Enter grava; o texto antigo com mais linhas aparece inteiro, sem perder nada.
 */
export function ComentarioRapido({
  valor,
  aoMudar,
  aoSair,
  desabilitado = false,
  className,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  aoSair?: () => void;
  desabilitado?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("relative block min-w-0", className)}>
      <span className="sr-only">Comentário rápido</span>
      <ChatCircle
        size={18}
        aria-hidden
        className="pointer-events-none absolute top-3 left-3 text-muted-foreground"
      />
      <textarea
        rows={1}
        maxLength={2000}
        value={valor}
        disabled={desabilitado}
        onChange={(e) => aoMudar(e.target.value)}
        onBlur={aoSair}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        aria-label="Comentário rápido"
        placeholder="Comentário: como está este lead?"
        className="block field-sizing-content max-h-32 min-h-11 w-full resize-none rounded-xl border bg-card py-2.5 pr-3 pl-10 text-base outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 disabled:opacity-60 sm:text-sm"
      />
    </label>
  );
}
