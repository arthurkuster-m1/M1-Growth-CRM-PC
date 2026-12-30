"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENTO = "m1:paineis-do-crm";
const chaveDe = (tela: string) => `m1.crm.paineis.${tela}`;

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/**
 * O OLHO do CRM: aberto mostra os números e os funis; fechado deixa só as ações e a lista. A
 * escolha é de cada tela (oportunidades, clientes) e fica lembrada neste navegador.
 */
export function usePaineisDoCrm(
  tela: "oportunidades" | "clientes" | "clientes-unica" | "clientes-essencial",
) {
  const chave = chaveDe(tela);
  const visiveis = useSyncExternalStore(
    assinar,
    () => {
      try {
        return window.localStorage.getItem(chave) !== "fechado";
      } catch {
        return true;
      }
    },
    () => true,
  );
  const alternar = useCallback(() => {
    try {
      if (window.localStorage.getItem(chave) === "fechado") window.localStorage.removeItem(chave);
      else window.localStorage.setItem(chave, "fechado");
    } catch {
      /* navegador sem armazenamento: fica como está */
    }
    window.dispatchEvent(new Event(EVENTO));
  }, [chave]);
  return { visiveis, alternar };
}
