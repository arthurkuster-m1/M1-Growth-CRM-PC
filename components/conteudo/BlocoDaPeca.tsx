"use client";

import { useId, type ReactNode } from "react";

import { CARTAO } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import type { Andamento } from "@/lib/conteudo/etapas";
import { CaretDown, CaretRight, Check } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export interface StatusDoBloco {
  andamento: Andamento;
  /** O nome do "feito" neste bloco; o planejamento e o gancho dizem "Pronto". */
  rotuloDoFeito?: string;
}

const DO_ANDAMENTO = {
  a_fazer: { rotulo: "A fazer", cor: "gray" },
  fazendo: { rotulo: "Fazendo", cor: "yellow" },
  feito: { rotulo: "Feito", cor: "green" },
} as const;

/**
 * Um bloco da página da peça que abre e fecha, com o status no canto. Fechado, o conteúdo continua
 * montado (só escondido): o editor do roteiro não perde o que tem.
 */
export function BlocoDaPeca({
  titulo,
  aberto,
  aoAbrir,
  status,
  aoMarcar,
  semOQueMarcar,
  children,
}: {
  titulo: string;
  aberto: boolean;
  aoAbrir: (aberto: boolean) => void;
  status: StatusDoBloco;
  /** Sem isto o status é automático e não há o check. */
  aoMarcar?: (feito: boolean) => void;
  /** Ainda não há o que dar por feito. */
  semOQueMarcar?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const feito = status.andamento === "feito";
  const o = DO_ANDAMENTO[status.andamento];
  const Seta = aberto ? CaretDown : CaretRight;
  return (
    <section className={cn(CARTAO, "grid grid-cols-1", aberto && "gap-4")}>
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 text-base font-semibold">
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls={id}
            onClick={() => aoAbrir(!aberto)}
            className="flex min-h-11 w-full items-center gap-2 text-left"
          >
            <Seta size={16} aria-hidden className="shrink-0 text-muted-foreground" />
            {titulo}
          </button>
        </h2>
        <Etiqueta ponto cor={o.cor}>
          {feito ? (status.rotuloDoFeito ?? o.rotulo) : o.rotulo}
        </Etiqueta>
        {aoMarcar ? (
          <button
            type="button"
            aria-pressed={feito}
            aria-label={`${titulo}: ${feito ? "desmarcar" : "marcar como pronto"}`}
            title={feito ? "Desmarcar" : "Marcar como pronto"}
            disabled={semOQueMarcar}
            onClick={() => {
              aoMarcar(!feito);
              aoAbrir(feito);
            }}
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              feito
                ? "border-transparent bg-success-bg text-success-fg"
                : "bg-card text-muted-foreground hover:bg-secondary",
            )}
          >
            <Check size={18} weight="bold" aria-hidden />
          </button>
        ) : null}
      </div>
      <div id={id} hidden={!aberto}>
        <div className="grid grid-cols-1 gap-4">{children}</div>
      </div>
    </section>
  );
}
