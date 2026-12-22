"use client";

import { useState, type ReactNode } from "react";

import { CAMPO } from "@/components/conteudo/Pecas";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { limpo } from "@/lib/conteudo/playbook";

const DE_CADA_VEZ = 40;

/** Uma lista com busca para escolher um: a peça de um post, ou o post de uma peça. */
export function EscolherNaLista<T extends { id: string }>({
  titulo,
  descricao,
  opcoes,
  texto,
  busca: rotuloDaBusca,
  vazio,
  ocupado,
  aoEscolher,
  aoFechar,
  children,
}: {
  titulo: string;
  descricao: string;
  opcoes: readonly T[];
  /** O que a busca lê em cada opção. */
  texto: (o: T) => string;
  busca: string;
  vazio: string;
  ocupado: boolean;
  aoEscolher: (o: T) => void;
  aoFechar: () => void;
  children: (o: T) => ReactNode;
}) {
  const [procura, setProcura] = useState("");
  const alvo = limpo(procura);
  const achadas = opcoes.filter((o) => !alvo || limpo(texto(o)).includes(alvo));
  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="p-4 sm:max-w-xl sm:p-6">
        <DialogTitle className="pr-8">{titulo}</DialogTitle>
        <DialogDescription>{descricao}</DialogDescription>
        <input
          type="search"
          value={procura}
          aria-label={rotuloDaBusca}
          placeholder={rotuloDaBusca}
          onChange={(e) => setProcura(e.target.value)}
          className={CAMPO}
        />
        {achadas.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {alvo ? "Nada combina com a busca." : vazio}
          </p>
        ) : (
          <ul className="grid max-h-[50dvh] gap-2 overflow-y-auto">
            {achadas.slice(0, DE_CADA_VEZ).map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => aoEscolher(o)}
                  className="grid min-h-11 w-full gap-1 rounded-xl border p-3 text-left hover:bg-secondary/50 disabled:opacity-60"
                >
                  {children(o)}
                </button>
              </li>
            ))}
            {achadas.length > DE_CADA_VEZ ? (
              <li className="text-sm text-muted-foreground">
                Mais {achadas.length - DE_CADA_VEZ}. Use a busca para achar.
              </li>
            ) : null}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
