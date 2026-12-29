"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CARTAO } from "./dados";

/** O topo de cada aba: o que é, em uma frase, e o botão de adicionar. */
export function Topo({
  texto,
  botao,
  aoClicar,
}: {
  /** Sem texto, só o botão (no guia, a explicação já está em cima). */
  texto?: string;
  botao: string;
  aoClicar: () => void;
}) {
  if (!texto)
    return (
      <Button type="button" className="h-11 gap-2 rounded-full px-5 sm:w-fit" onClick={aoClicar}>
        <Plus size={16} weight="bold" aria-hidden />
        {botao}
      </Button>
    );
  return (
    <div
      className={cn(CARTAO, "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between")}
    >
      <p className="text-sm text-muted-foreground">{texto}</p>
      <Button type="button" className="h-11 shrink-0 gap-2 rounded-full px-5" onClick={aoClicar}>
        <Plus size={16} weight="bold" aria-hidden />
        {botao}
      </Button>
    </div>
  );
}

/** Carregando, erro ou lista vazia, sempre dentro de um cartão. */
export function Estado({
  carregando,
  erro,
  aoTentar,
  vazio,
  children,
}: {
  carregando: boolean;
  erro: boolean;
  aoTentar: () => void;
  vazio: string | null;
  children: React.ReactNode;
}) {
  if (carregando) return <p className={cn(CARTAO, "text-sm text-muted-foreground")}>Carregando…</p>;
  if (erro)
    return (
      <div role="alert" className={cn(CARTAO, "flex flex-wrap items-center gap-3 text-sm")}>
        Não foi possível carregar.
        <Button type="button" variant="outline" className="h-11 rounded-full" onClick={aoTentar}>
          Tentar de novo
        </Button>
      </div>
    );
  if (vazio) return <p className={cn(CARTAO, "text-sm text-muted-foreground")}>{vazio}</p>;
  return <>{children}</>;
}

/** Botões de escolher um ou vários (duração, profissionais, dias). */
export function Pilula({
  ligada,
  aoClicar,
  children,
}: {
  ligada: boolean;
  aoClicar: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ligada}
      onClick={aoClicar}
      className={cn(
        "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
        ligada
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

export function Rotulo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{titulo}</span>
      {children}
    </div>
  );
}
