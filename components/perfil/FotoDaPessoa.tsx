"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

/** As iniciais da pessoa: a 1ª letra das duas primeiras palavras do nome (ou do e-mail). */
export function iniciaisDaPessoa(nome: string | null, email: string): string {
  const base = nome?.trim() ? nome.trim() : email;
  const letras = base
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => [...p][0] ?? "");
  return (letras.join("") || "?").toUpperCase();
}

const TAMANHOS = {
  md: "h-10 w-10 text-sm",
  xl: "h-28 w-28 text-3xl",
} as const;

/** A foto redonda da pessoa, ou as iniciais enquanto não há foto (ou se ela não carregar). */
export function FotoDaPessoa({
  nome,
  email,
  fotoUrl,
  tamanho = "md",
  className,
}: {
  nome: string | null;
  email: string;
  fotoUrl?: string | null;
  tamanho?: keyof typeof TAMANHOS;
  className?: string;
}) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const mostra = Boolean(fotoUrl) && falhou !== fotoUrl;
  return (
    <span
      data-foto-da-pessoa=""
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/15 font-semibold text-primary select-none",
        TAMANHOS[tamanho],
        className,
      )}
    >
      {mostra ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fotoUrl ?? undefined}
          alt={nome ?? email}
          onError={() => setFalhou(fotoUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden>{iniciaisDaPessoa(nome, email)}</span>
      )}
    </span>
  );
}
