"use client";

import { useState } from "react";

import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import type { Tecnica } from "@/lib/vendas/tecnicas";

/** As técnicas para consultar no meio da conversa: a fala primeiro, sem exercício. Uma aberta por vez. */
export function TecnicasRapidas({
  rotulo,
  tecnicas,
  aberta: inicial = null,
}: {
  rotulo: string;
  tecnicas: readonly Tecnica[];
  /** A que já vem aberta. */
  aberta?: string | null;
}) {
  const [aberta, setAberta] = useState<string | null>(inicial);
  if (tecnicas.length === 0) return null;
  return (
    <section className="grid gap-2" aria-label={rotulo}>
      <h3 className="text-base font-medium">{rotulo}</h3>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {tecnicas.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              aria-expanded={aberta === t.id}
              onClick={() => setAberta(aberta === t.id ? null : t.id)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
            >
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-base font-semibold break-words">{t.nome}</span>
                <span className="text-sm text-muted-foreground">{t.ideia}</span>
              </span>
              <CaretDown
                size={18}
                aria-hidden
                className={cn("shrink-0 text-muted-foreground", aberta === t.id && "rotate-180")}
              />
            </button>
            {aberta === t.id ? (
              <div className="grid gap-3 border-t bg-secondary/30 px-4 py-4">
                <p className="text-lg leading-relaxed font-semibold break-words">“{t.fale}”</p>
                <p className="text-base leading-relaxed break-words whitespace-pre-line">
                  {t.explicacao}
                </p>
                <p className="text-base leading-relaxed break-words">
                  <span className="text-muted-foreground">Quando não usar: </span>
                  {t.naoUse}
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
