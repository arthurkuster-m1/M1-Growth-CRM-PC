"use client";

import { cn } from "@/lib/utils";

export interface ClienteDaAba {
  id: string;
  name: string;
  cor: string;
}

/**
 * A troca de cliente das telas da agência: um toque por cliente, cada um com a sua cor. `antes` e `depois` são as abas
 * que não são de um cliente (o resumo, "todos juntos"). A escolha vai para a URL, então recarregar volta ao mesmo lugar.
 */
export function AbasDeCliente({
  clientes,
  valor,
  aoEscolher,
  antes = [],
  depois = [],
}: {
  clientes: readonly ClienteDaAba[];
  valor: string;
  aoEscolher: (id: string) => void;
  antes?: ReadonlyArray<{ id: string; rotulo: string }>;
  depois?: ReadonlyArray<{ id: string; rotulo: string }>;
}) {
  const aba = (id: string, rotulo: string, cor?: string) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={id === valor}
      onClick={() => {
        aoEscolher(id);
        const url = new URL(window.location.href);
        url.searchParams.set("cliente", id);
        window.history.replaceState(null, "", url);
      }}
      className={cn(
        "inline-flex min-h-11 max-w-64 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors",
        id === valor ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-secondary",
      )}
    >
      {cor ? (
        <span
          aria-hidden
          style={{ backgroundColor: cor }}
          className={cn("size-2.5 shrink-0 rounded-full", id === valor && "ring-2 ring-white/70")}
        />
      ) : null}
      <span className="truncate">{rotulo}</span>
    </button>
  );
  return (
    <div
      role="tablist"
      aria-label="Cliente"
      className="flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm lg:flex-wrap"
    >
      {antes.map((a) => aba(a.id, a.rotulo))}
      {clientes.map((c) => aba(c.id, c.name, c.cor))}
      {depois.map((a) => aba(a.id, a.rotulo))}
    </div>
  );
}
