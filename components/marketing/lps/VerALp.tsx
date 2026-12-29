"use client";

import { useState } from "react";

import { BOTAO } from "@/components/conteudo/Pecas";
import { ArrowSquareOut } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O SITE COMO A PESSOA VÊ, dentro da ficha: na largura do celular ou do computador. */
export function VerALp({ nome, url }: { nome: string; url: string }) {
  const [noCelular, setNoCelular] = useState(true);
  if (!url) {
    return (
      <p className="rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
        Cole o link da página no alto da ficha para ver o site aqui.
      </p>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-secondary p-1 max-md:hidden">
          {[true, false].map((celular) => (
            <button
              key={String(celular)}
              type="button"
              aria-pressed={noCelular === celular}
              onClick={() => setNoCelular(celular)}
              className={cn(
                "min-h-11 rounded-lg px-4 text-sm font-medium",
                noCelular === celular
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {celular ? "Celular" : "Computador"}
            </button>
          ))}
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(BOTAO, "max-md:w-full")}
        >
          <ArrowSquareOut size={16} aria-hidden />
          Abrir em outra aba
        </a>
      </div>
      <p className="text-sm text-muted-foreground">
        Se ficar em branco, o site não permite aparecer aqui dentro: abra em outra aba.
      </p>
      <iframe
        key={url}
        src={url}
        title={`Prévia de ${nome}`}
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="no-referrer"
        className={cn(
          "mx-auto h-[720px] max-h-[80vh] w-full rounded-2xl border bg-background",
          noCelular && "md:w-[390px]",
        )}
      />
    </>
  );
}
