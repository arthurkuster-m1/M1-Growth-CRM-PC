"use client";

import { useState } from "react";

import { QuadroPorCliente } from "@/components/agencia/QuadroPorCliente";
import { cn } from "@/lib/utils";

import type { ContextoDaAgencia } from "./comum";
import { TarefasDaAgencia } from "./TarefasDaAgencia";

/**
 * Duas formas de trabalhar: a lista única da agência, e a tabela completa de UM cliente (com as propriedades, os
 * modelos, a linha do tempo e a edição em massa dele).
 */
export function TelaDeTarefas({
  contexto,
  clienteInicial,
}: {
  contexto: ContextoDaAgencia;
  clienteInicial?: string;
}) {
  const [modo, setModo] = useState<"agencia" | "cliente">("agencia");
  return (
    <>
      <div
        role="tablist"
        aria-label="Tarefas"
        className="flex gap-1 rounded-2xl border bg-card p-1.5 shadow-sm sm:w-fit"
      >
        {(
          [
            ["agencia", "Todos os clientes"],
            ["cliente", "Tabela de um cliente"],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={modo === id}
            onClick={() => setModo(id)}
            className={cn(
              "min-h-11 flex-1 rounded-xl px-4 text-sm font-medium transition-colors sm:flex-none",
              modo === id ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-secondary",
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {modo === "agencia" ? (
        <TarefasDaAgencia contexto={contexto} clienteInicial={clienteInicial} />
      ) : (
        <QuadroPorCliente
          clientes={contexto.clientes}
          inicial={clienteInicial}
          caminho="/app/tarefas"
          titulo="Tarefas"
        />
      )}
    </>
  );
}
