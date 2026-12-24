"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

import type { TomDoAlerta } from "@/lib/alertas/alertas";
import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const TOM: Record<TomDoAlerta, { borda: string; texto: string; fundo: string }> = {
  alta: { borda: "border-l-error", texto: "text-error-fg", fundo: "bg-error" },
  media: { borda: "border-l-warning", texto: "text-warning-fg", fundo: "bg-warning" },
  info: { borda: "border-l-info", texto: "text-info-fg", fundo: "bg-info" },
  neutra: {
    borda: "border-l-border-strong",
    texto: "text-muted-foreground",
    fundo: "bg-muted-foreground",
  },
};

/** O botão redondo do fim da linha (abrir, ocultar): 44px no toque, menor no computador. */
export const BOTAO_DA_LINHA =
  "grid h-11 w-10 shrink-0 place-items-center rounded-lg text-text-subtle transition-colors hover:bg-secondary hover:text-foreground sm:h-9 sm:w-8";

/**
 * UMA LINHA de alerta: "quem ou o quê | o que aconteceu". Tocar nela leva ao lugar onde se resolve;
 * a setinha abre o contexto embaixo (`children`). Sem destino, o toque na linha também abre.
 * Em lugar estreito (celular, sino) vira duas linhas: em cima o nome, embaixo o que aconteceu.
 */
export function LinhaDeAlerta({
  tom,
  titulo,
  rotulo,
  contagem = 1,
  href,
  aoAbrir,
  depois,
  apagada,
  testid,
  children,
}: {
  tom: TomDoAlerta;
  titulo: string;
  rotulo: string;
  /** Mais de 1: quantos alertas o item junta. */
  contagem?: number;
  href: string | null;
  /** Avisa que a pessoa foi para o destino (o sino marca como lida e fecha). */
  aoAbrir?: () => void;
  /** Botões da própria lista, depois da setinha (ocultar, marcar como lida). */
  depois?: ReactNode;
  apagada?: boolean;
  testid?: string;
  children?: ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  const idDoCorpo = useId();
  const cores = TOM[tom];
  const alternar = () => setAberta((v) => !v);
  const classes =
    "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 self-stretch rounded-lg py-2 pr-1 pl-2.5 text-left transition-colors hover:bg-secondary/60 @lg:flex-nowrap";
  const conteudo = (
    <>
      <span
        className={cn(
          "line-clamp-2 min-w-0 basis-full text-sm break-words @lg:line-clamp-1 @lg:basis-auto @lg:break-all",
          tom === "neutra" ? "font-medium" : "font-semibold",
        )}
      >
        {titulo}
      </span>{" "}
      <span aria-hidden className="hidden h-4 w-px shrink-0 bg-border-strong @lg:block" />
      <span
        className={cn(
          "line-clamp-2 max-w-[calc(100%-2rem)] min-w-0 text-sm font-semibold @lg:line-clamp-1 @lg:max-w-[60%] @lg:shrink-0",
          cores.texto,
        )}
      >
        {rotulo}
      </span>
      {contagem > 1 ? (
        <span
          aria-label={`${contagem} alertas`}
          className={cn(
            "grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-xs font-bold text-white",
            cores.fundo,
          )}
        >
          {contagem}
        </span>
      ) : null}
    </>
  );
  return (
    <li
      data-testid={testid}
      className={cn(
        "min-w-0 rounded-[10px] border border-l-4 bg-card",
        cores.borda,
        apagada && "opacity-60",
      )}
    >
      <div className="flex min-h-11 items-center pr-1">
        {href ? (
          <Link href={href} onClick={aoAbrir} title={`${titulo} | ${rotulo}`} className={classes}>
            {conteudo}
          </Link>
        ) : (
          <button type="button" onClick={alternar} className={classes}>
            {conteudo}
          </button>
        )}
        {children != null ? (
          <button
            type="button"
            onClick={alternar}
            aria-expanded={aberta}
            aria-controls={idDoCorpo}
            aria-label={`${aberta ? "Esconder" : "Ver"} os detalhes: ${titulo}`}
            title={aberta ? "Esconder os detalhes" : "Ver os detalhes"}
            className={BOTAO_DA_LINHA}
          >
            <CaretDown
              size={16}
              weight="bold"
              aria-hidden
              className={cn("transition-transform", aberta && "rotate-180")}
            />
          </button>
        ) : null}
        {depois}
      </div>
      {aberta && children != null ? (
        <div id={idDoCorpo} className="border-t border-dashed p-3 text-sm">
          {children}
        </div>
      ) : null}
    </li>
  );
}
