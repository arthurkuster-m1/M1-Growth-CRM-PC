"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const CHAVE = "m1:alertas-ocultos";
const LIMITE = 500;
const ouvintes = new Set<() => void>();
/** Sem armazenamento (aba privada), o que foi ocultado vale até recarregar. */
let memoria = "[]";

function ler(): string {
  try {
    return window.localStorage.getItem(CHAVE) ?? "[]";
  } catch {
    return memoria;
  }
}

function lista(cru: string): string[] {
  try {
    const v: unknown = JSON.parse(cru);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function gravar(chaves: string[]) {
  memoria = JSON.stringify(chaves.slice(-LIMITE));
  try {
    window.localStorage.setItem(CHAVE, memoria);
  } catch {
    // fica só na memória
  }
  for (const avisar of ouvintes) avisar();
}

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    ouvintes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

/**
 * Os alertas que a pessoa ocultou, guardados NESTE aparelho. Ocultar é "ok, já vi": não resolve o
 * aviso para a equipe, e ele volta sozinho se a situação mudar (a chave muda). O sino, o Início e a
 * Central leem a mesma lista: ocultou num, some nos outros.
 */
export function useAlertasOcultos() {
  const cru = useSyncExternalStore(assinar, ler, () => "[]");
  const ocultos = useMemo(() => new Set(lista(cru)), [cru]);
  const ocultar = useCallback(
    (chaves: string[]) => gravar([...new Set([...lista(ler()), ...chaves])]),
    [],
  );
  const restaurar = useCallback(
    (chaves: string[]) => gravar(lista(ler()).filter((c) => !chaves.includes(c))),
    [],
  );
  return { ocultos, ocultar, restaurar };
}
