"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * As peças da conta da meta. Tudo tem a MESMA altura (rótulo de uma linha, campo de 48px, nota de uma
 * linha), para os campos ficarem na mesma linha em qualquer largura.
 */
export const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

export const CAMPO =
  "h-12 w-full min-w-0 rounded-xl border bg-background px-3 text-base font-semibold tabular-nums outline-none placeholder:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

export function Rotulado({
  id,
  nome,
  nota,
  children,
}: {
  /** O campo; sem ele, é um grupo de botões ou um número calculado. */
  id?: string;
  nome: string;
  nota: ReactNode;
  children: ReactNode;
}) {
  const classe = "truncate text-sm leading-5 font-medium";
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      {id ? (
        <label htmlFor={id} className={classe}>
          {nome}
        </label>
      ) : (
        <span className={classe}>{nome}</span>
      )}
      {children}
      <Nota>{nota}</Nota>
    </div>
  );
}

export function Nota({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("block min-h-5 truncate text-sm leading-5 text-muted-foreground", className)}
    >
      {children}
    </span>
  );
}

/** Um número que a conta calcula: mesma altura do campo, sem borda, para não parecer editável. */
export function Calculado({ children, forte = false }: { children: ReactNode; forte?: boolean }) {
  return (
    <output
      className={cn(
        "flex h-12 min-w-0 items-center truncate rounded-xl px-3 text-base font-semibold tabular-nums",
        forte ? "bg-accent-soft text-primary" : "bg-secondary",
      )}
    >
      {children}
    </output>
  );
}

export function DoisBotoes<T extends string>({
  nome,
  valor,
  opcoes,
  aoMudar,
}: {
  nome: string;
  valor: T;
  opcoes: readonly [readonly [T, string], readonly [T, string]];
  aoMudar: (v: T) => void;
}) {
  return (
    <span
      role="group"
      aria-label={nome}
      className="grid h-12 min-w-0 grid-cols-2 rounded-xl border bg-secondary p-px"
    >
      {opcoes.map(([id, texto]) => (
        <button
          key={id}
          type="button"
          aria-pressed={valor === id}
          onClick={() => aoMudar(id)}
          className={cn(
            "h-full min-w-0 truncate rounded-[calc(var(--radius-xl)-1px)] px-1.5 text-sm font-semibold",
            valor === id ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
          )}
        >
          {texto}
        </button>
      ))}
    </span>
  );
}

/** Número simples: enquanto se escreve, vale o texto da pessoa ("12,"). Vazio é `null`. */
export function CampoDeNumero({
  id,
  rotulo,
  valor,
  casas = 0,
  teto = 100_000_000,
  sufixo,
  vazio,
  aoMudar,
}: {
  id: string;
  /** Quando não há um `<label>` ligado ao campo. */
  rotulo?: string;
  valor: number | null;
  casas?: number;
  teto?: number;
  sufixo?: string;
  vazio?: string;
  aoMudar: (v: number | null) => void;
}) {
  const [escrito, setEscrito] = useState<string | null>(null);
  return (
    <span className="relative block min-w-0">
      <input
        id={id}
        aria-label={rotulo}
        inputMode={casas > 0 ? "decimal" : "numeric"}
        autoComplete="off"
        placeholder={vazio}
        value={escrito ?? (valor === null ? "" : numeroBR(valor, casas))}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => setEscrito(null)}
        onChange={(e) => {
          const limpo = e.target.value.replace(casas > 0 ? /[^\d,.]/g : /\D/g, "").slice(0, 9);
          setEscrito(limpo);
          const lido = Number(limpo.replace(",", "."));
          if (limpo === "") aoMudar(null);
          else if (Number.isFinite(lido)) aoMudar(Math.min(teto, lido));
        }}
        className={cn(CAMPO, sufixo && "pr-8")}
      />
      {sufixo ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-base text-muted-foreground"
        >
          {sufixo}
        </span>
      ) : null}
    </span>
  );
}
