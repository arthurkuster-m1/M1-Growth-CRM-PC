"use client";

import { useState } from "react";

import type { ClienteDaAba } from "@/components/agencia/AbasDeCliente";
import { QuadroPorCliente } from "@/components/agencia/QuadroPorCliente";
import { cn } from "@/lib/utils";

const TELAS = [
  { id: "calendario", rotulo: "Calendário" },
  { id: "conteudos", rotulo: "Conteúdos" },
  { id: "aprovacao", rotulo: "Aprovação" },
  { id: "ideias", rotulo: "Banco de ideias" },
  { id: "playbook", rotulo: "Playbook" },
  { id: "resultados", rotulo: "Resultados" },
] as const;

/** A Produção de conteúdo de qualquer cliente: escolhe a tela e o cliente, sem recarregar a página. */
export function ConteudoDaAgencia({
  clientes,
  inicial,
  telaInicial,
}: {
  clientes: readonly ClienteDaAba[];
  inicial?: string;
  telaInicial?: string;
}) {
  const [tela, setTela] = useState(TELAS.find((x) => x.id === telaInicial) ?? TELAS[0]);
  return (
    <>
      <div
        role="tablist"
        aria-label="Telas de conteúdo"
        className="flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm"
      >
        {TELAS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={x.id === tela.id}
            onClick={() => {
              setTela(x);
              const url = new URL(window.location.href);
              url.searchParams.set("tela", x.id);
              window.history.replaceState(null, "", url);
            }}
            className={cn(
              "min-h-11 shrink-0 rounded-xl px-4 text-sm font-medium transition-colors",
              x.id === tela.id
                ? "bg-secondary font-semibold"
                : "text-muted-foreground hover:bg-secondary/60",
            )}
          >
            {x.rotulo}
          </button>
        ))}
      </div>
      <QuadroPorCliente
        clientes={clientes}
        inicial={inicial}
        caminho={`/app/conteudo/${tela.id}`}
        titulo={tela.rotulo}
      />
    </>
  );
}
