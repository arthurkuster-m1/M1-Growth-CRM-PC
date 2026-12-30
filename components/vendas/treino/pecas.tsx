"use client";

import { useId, type ReactNode, type RefObject } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** As peças comuns das conversas de validação (Guia) e da área de Vendas. */
export const CAMPO =
  "w-full rounded-xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const PRIMARIO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50";
export const SECUNDARIO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-base font-semibold hover:bg-secondary disabled:opacity-50";

export function Janela({
  titulo,
  descricao,
  aoFechar,
  children,
  rodape,
  foco,
}: {
  titulo: string;
  descricao: string;
  aoFechar: () => void;
  children: ReactNode;
  rodape: ReactNode;
  /** O campo que recebe o foco ao abrir, só onde há teclado de verdade. */
  foco?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open onOpenChange={(abre) => !abre && aoFechar()}>
      <DialogContent
        // O foco vai para a janela: num campo, o celular abriria o teclado sozinho.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const campo = window.matchMedia?.("(pointer: fine)").matches ? foco?.current : null;
          (campo ?? (e.currentTarget as HTMLElement)).focus();
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="border-b px-4 pt-5 pr-14 pb-4 sm:px-6">
          <DialogTitle className="text-left text-xl font-bold">{titulo}</DialogTitle>
          <DialogDescription className="text-left text-base">{descricao}</DialogDescription>
        </DialogHeader>
        {/* `auto-rows-max`: sem ele, uma lista com cantos cortados encolhe em vez de rolar. */}
        <div className="grid min-h-0 flex-1 auto-rows-max content-start gap-5 overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
        <div className="grid gap-2 border-t p-3 sm:px-6 sm:py-4">{rodape}</div>
      </DialogContent>
    </Dialog>
  );
}

export function Rotulado({
  rotulo,
  children,
}: {
  rotulo: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-base font-medium">
        {rotulo}
      </label>
      {children(id)}
    </div>
  );
}

/** Uma escolha entre poucas, em botões grandes. Tocar de novo na escolhida limpa, quando pode. */
export function Escolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
  limpa = false,
  rotuloEscondido = false,
}: {
  rotulo: string;
  /** Quando o título do cartão já diz a mesma coisa na tela. */
  rotuloEscondido?: boolean;
  opcoes: ReadonlyArray<{ id: T; rotulo: string }>;
  valor: T | null;
  aoEscolher: (v: T | null) => void;
  limpa?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className={rotuloEscondido ? "sr-only" : "text-base font-medium"}>
        {rotulo}
      </span>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={valor === o.id}
            onClick={() => aoEscolher(limpa && valor === o.id ? null : o.id)}
            className={cn(
              "min-h-11 rounded-full border px-4 py-2 text-base font-medium",
              valor === o.id
                ? "border-primary bg-accent-soft text-primary"
                : "bg-card hover:bg-secondary",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

/** O cartão branco onde mora todo conteúdo: nada fica solto no fundo cinza. */
export function Cartao({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-6", className)}>
      {children}
    </section>
  );
}

/** Um texto dividido em partes com nome: a resposta de uma objeção, o verso de um cartão. */
export function Partes({
  partes,
}: {
  partes: ReadonlyArray<{ rotulo: string; texto: string; destaque?: boolean; ruim?: boolean }>;
}) {
  return (
    <dl className="grid gap-3">
      {partes.map((p) => (
        <div key={p.rotulo} className="grid gap-0.5">
          <dt className="text-sm font-medium text-muted-foreground">{p.rotulo}</dt>
          <dd
            className={cn(
              "text-base leading-relaxed break-words whitespace-pre-line",
              p.destaque && "font-semibold",
              p.ruim && "text-error-fg",
            )}
          >
            {p.texto}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
      {children}
    </p>
  );
}

export const AVISO_SEM_BANCO =
  "Dá para consultar e treinar, mas nada fica guardado ainda: falta aplicar a atualização do banco (0748).";
