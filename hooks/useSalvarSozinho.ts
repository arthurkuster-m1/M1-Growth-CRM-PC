"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Guarda sozinho o que a pessoa escreve: uma gravação por vez e na ordem. `gravar` recebe só o que
 * mudou e lança se não gravou; `esperar` termina o que está pendente e diz se deu certo.
 */
export function useSalvarSozinho<T extends object>(gravar: (lote: T) => Promise<unknown>) {
  const [estado, setEstado] = useState<"salvo" | "salvando" | "erro">("salvo");
  const pendente = useRef<T | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fila = useRef<Promise<boolean>>(Promise.resolve(true));
  const atual = useRef(gravar);
  useEffect(() => {
    atual.current = gravar;
  });

  const esperar = useCallback((): Promise<boolean> => {
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = null;
    fila.current = fila.current.then(async () => {
      const lote = pendente.current;
      if (!lote) return true;
      pendente.current = null;
      try {
        await atual.current(lote);
        if (!pendente.current) setEstado("salvo");
        return true;
      } catch {
        // Nada se perde: o que não gravou volta para a fila, por baixo do que foi escrito depois.
        pendente.current = { ...lote, ...(pendente.current ?? {}) };
        setEstado("erro");
        return false;
      }
    });
    return fila.current;
  }, []);

  const mudar = useCallback(
    (parte: T) => {
      pendente.current = { ...(pendente.current ?? {}), ...parte };
      setEstado("salvando");
      if (relogio.current) clearTimeout(relogio.current);
      relogio.current = setTimeout(() => void esperar(), 900);
    },
    [esperar],
  );

  useEffect(() => {
    const aoSair = (e: BeforeUnloadEvent) => {
      if (pendente.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", aoSair);
    return () => {
      window.removeEventListener("beforeunload", aoSair);
      void esperar();
    };
  }, [esperar]);

  return { estado, mudar, esperar };
}
