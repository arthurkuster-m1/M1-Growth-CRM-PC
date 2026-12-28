"use client";

import type { ReactNode } from "react";

import { NumeroQueCabe } from "@/components/ui/NumeroQueCabe";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { mascararTelefone } from "@/lib/contacts/mascara-de-telefone";
import { moedaDoNumero } from "@/lib/marketing/produtos-csv";
import { cn } from "@/lib/utils";

/** As peças pequenas do CRM simples: número do topo, botão de escolha e textos de dinheiro e data. */

export const reais = (centavos: number) => moedaDoNumero(centavos / 100);

/** `2026-12-28` → `28/12/2026`. */
export const dataBr = (dia: string) => dia.slice(0, 10).split("-").reverse().join("/");

/** O telefone como se lê no Brasil, "(11) 98888-0001"; de fora do país fica com o "+". */
export const telefoneNaTela = (telefone: string) =>
  /^\+55\d{10,11}$/.test(telefone)
    ? mascararTelefone(telefone.slice(3))
    : phoneForDisplay(telefone);

export const CLASSE_DO_CARTAO = "min-w-0 rounded-2xl border border-border bg-card p-4";

/** Um número do topo. Com `aoClicar`, ele também filtra a lista. */
export function CartaoDeNumero({
  rotulo,
  valor,
  dica,
  ativo = false,
  aoClicar,
}: {
  rotulo: string;
  valor: string;
  dica?: string;
  ativo?: boolean;
  aoClicar?: () => void;
}) {
  const conteudo = (
    <>
      <span className="block text-sm text-muted-foreground">{rotulo}</span>
      <span className="mt-1 block text-xl font-bold tabular-nums">
        <NumeroQueCabe>{valor}</NumeroQueCabe>
      </span>
      {dica ? <span className="mt-0.5 block text-sm text-muted-foreground">{dica}</span> : null}
    </>
  );
  if (!aoClicar) return <div className={cn(CLASSE_DO_CARTAO, "p-3 sm:p-4")}>{conteudo}</div>;
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoClicar}
      className={cn(
        CLASSE_DO_CARTAO,
        "p-3 text-left transition-colors hover:bg-secondary/50 sm:p-4",
        ativo && "border-primary ring-1 ring-primary",
      )}
    >
      {conteudo}
    </button>
  );
}

/** Uma escolha entre poucas (filtros, forma de pagar): botões lado a lado, com alvo de dedo. */
export function BotaoDeEscolha({
  ativo,
  aoClicar,
  children,
  className,
}: {
  ativo: boolean;
  aoClicar: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoClicar}
      className={cn(
        "min-h-11 shrink-0 rounded-xl border px-3 text-sm font-medium transition-colors",
        ativo
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-foreground hover:bg-secondary",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Mensagem de carregando, vazio ou erro: sempre dentro de um cartão. */
export function CartaoDeAviso({ children }: { children: ReactNode }) {
  return (
    <div className={cn(CLASSE_DO_CARTAO, "p-8 text-center text-sm text-muted-foreground")}>
      {children}
    </div>
  );
}
