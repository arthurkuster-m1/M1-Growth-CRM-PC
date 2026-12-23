"use client";

import { useDraggable } from "@dnd-kit/core";

import { IconeDoCanal } from "@/components/conteudo/Pecas";
import {
  codigoDaPeca,
  opcaoDe,
  OPCOES_DE_FORMATO,
  OPCOES_DE_STATUS,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import { estiloDoPonto } from "@/lib/motor/cores";
import { cn } from "@/lib/utils";

/** A peça no calendário: cartão branco com a lateral na cor da etapa, o ID, as redes e o formato. */
export function ConteudoDoChip({
  peca,
  semFormato = false,
}: {
  peca: PecaResumida;
  /** Dentro de uma solicitação, que já diz o formato. */
  semFormato?: boolean;
}) {
  const { cor } = opcaoDe(OPCOES_DE_STATUS, peca.status)!;
  return (
    <span
      style={{ borderLeftColor: estiloDoPonto(cor).backgroundColor }}
      className="block rounded-lg border border-l-4 bg-card px-2 py-1.5 text-xs shadow-xs transition-shadow hover:shadow-md max-md:py-2 max-md:text-sm"
    >
      <span className="block truncate font-medium text-foreground">{peca.titulo}</span>
      <span className="mt-1 flex items-center gap-1 text-muted-foreground">
        <span className="font-mono whitespace-nowrap">{codigoDaPeca(peca)}</span>
        {peca.canais.slice(0, 4).map((c) => (
          <IconeDoCanal key={c} canal={c} tamanho={13} />
        ))}
        {semFormato ? null : (
          <span className="truncate">{opcaoDe(OPCOES_DE_FORMATO, peca.formato)?.rotulo}</span>
        )}
      </span>
    </span>
  );
}

export function Chip({
  peca,
  arrastavel,
  aoAbrir,
  apagado,
  semFormato,
}: {
  peca: PecaResumida;
  arrastavel: boolean;
  aoAbrir: () => void;
  apagado: boolean;
  semFormato?: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: peca.id,
    disabled: !arrastavel,
  });
  const status = opcaoDe(OPCOES_DE_STATUS, peca.status)!.rotulo;
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-disabled={undefined}
      type="button"
      title={`${codigoDaPeca(peca)} · ${peca.titulo} · ${status}`}
      onClick={(e) => {
        e.stopPropagation();
        aoAbrir();
      }}
      className={cn(
        "block w-full min-w-0 text-left",
        arrastavel && "cursor-grab active:cursor-grabbing",
        apagado && "opacity-40",
      )}
    >
      <ConteudoDoChip peca={peca} semFormato={semFormato} />
      <span className="sr-only">{status}</span>
    </button>
  );
}
