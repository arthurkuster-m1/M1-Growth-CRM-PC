"use client";

import { useState } from "react";

import { CheckCircle, XCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import type { Opcao, Resultado } from "@/lib/vendas/treino";

import { PRIMARIO } from "./pecas";

/** Uma pergunta com opções: responde uma vez, mostra o porquê de todas e segue. */
export function MultiplaEscolha({
  opcoes,
  aoResponder,
  aoSeguir,
  seguir,
}: {
  opcoes: readonly Opcao[];
  aoResponder: (r: Resultado) => void;
  aoSeguir: () => void;
  /** O nome do botão de seguir. */
  seguir: string;
}) {
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const acertou = escolhida !== null && opcoes[escolhida]!.certa;
  return (
    <>
      <ul className="grid gap-2">
        {opcoes.map((o, i) => (
          <li key={o.texto}>
            <button
              type="button"
              aria-pressed={escolhida === i}
              disabled={escolhida !== null}
              onClick={() => {
                setEscolhida(i);
                aoResponder(o.certa ? 2 : 0);
              }}
              className={cn(
                "grid w-full gap-2 rounded-xl border px-4 py-3 text-left text-base leading-relaxed",
                escolhida === null && "hover:border-primary hover:bg-secondary/40",
                escolhida !== null && o.certa && "border-success-fg bg-success-bg",
                escolhida === i && !o.certa && "border-error-fg bg-error-bg",
              )}
            >
              <span>{o.texto}</span>
              {escolhida !== null ? (
                <span
                  className={cn(
                    "flex items-start gap-1.5 text-sm font-medium",
                    o.certa ? "text-success-fg" : "text-error-fg",
                  )}
                >
                  {o.certa ? (
                    <CheckCircle size={18} weight="fill" aria-hidden className="mt-px shrink-0" />
                  ) : (
                    <XCircle size={18} weight="fill" aria-hidden className="mt-px shrink-0" />
                  )}
                  {o.porque}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {escolhida !== null ? (
        <>
          {opcoes[escolhida]!.reacao ? (
            <div className="grid gap-1 rounded-xl bg-secondary px-4 py-3">
              <span className="text-sm text-muted-foreground">O que aconteceu</span>
              <p className="text-base leading-relaxed font-medium break-words">
                {opcoes[escolhida]!.reacao}
              </p>
            </div>
          ) : null}
          <p role="status" className="text-center text-lg font-semibold">
            {acertou ? "Isso mesmo!" : "Ainda não. Veja o porquê de cada uma."}
          </p>
          <button type="button" className={PRIMARIO} onClick={aoSeguir}>
            {seguir}
          </button>
        </>
      ) : null}
    </>
  );
}
