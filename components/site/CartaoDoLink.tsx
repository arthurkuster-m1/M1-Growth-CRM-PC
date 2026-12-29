"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ArrowSquareOut, Copy, Globe } from "@/lib/ui/icons";

/** Uma página pública da empresa: está no ar? qual é o link? Serve ao agendamento e ao site. */
export function CartaoDoLink({
  titulo,
  texto,
  ativa,
  caminho,
  trocando,
  aoTrocar,
  children,
  ...resto
}: {
  titulo: string;
  texto: string;
  ativa: boolean;
  caminho: string;
  trocando?: boolean;
  /** Ausente = quem está vendo não pode ligar nem desligar. */
  aoTrocar?: (ativa: boolean) => void;
  children?: React.ReactNode;
  "data-testid"?: string;
}) {
  // O endereço do app só existe no navegador; no servidor sai só o caminho.
  const origem = React.useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const link = `${origem}${caminho}`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não consegui copiar. Segure o dedo no link para copiar.");
    }
  };

  return (
    <section {...resto} className="grid gap-4 rounded-3xl border border-border bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Globe size={22} weight="bold" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            <p className="text-sm text-muted-foreground">{texto}</p>
          </div>
        </div>
        {aoTrocar ? (
          <Button
            type="button"
            variant={ativa ? "outline" : "default"}
            className="h-11 shrink-0 rounded-full px-5"
            disabled={trocando}
            onClick={() => aoTrocar(!ativa)}
          >
            {ativa ? "Tirar do ar" : "Colocar no ar"}
          </Button>
        ) : null}
      </div>
      {children}
      {ativa ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2.5 text-base break-all select-all">
            {link}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="h-11 gap-2 rounded-full px-5"
              onClick={() => void copiar()}
            >
              <Copy size={16} aria-hidden />
              Copiar link
            </Button>
            <Button asChild variant="outline" className="h-11 gap-2 rounded-full px-5">
              <a href={caminho} target="_blank" rel="noopener">
                <ArrowSquareOut size={16} aria-hidden />
                Abrir
              </a>
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
