"use client";

import { useEffect, useState } from "react";

import { useAnotacoesJaAbertas } from "@/hooks/anotacoes/useAnotacoesLocais";
import type { EstadoDeSync } from "@/lib/anotacoes/local/sincronizador";

const PARADO: EstadoDeSync = {
  fase: "ocioso",
  pendentes: 0,
  ultimoErro: null,
  ultimaSincronizacao: null,
};

/** O estado da sincronização, para o aviso discreto: sincronizado, enviando, sem internet. */
export function useSincronizacao(): EstadoDeSync {
  const base = useAnotacoesJaAbertas();
  const [estado, setEstado] = useState<EstadoDeSync>(PARADO);
  useEffect(() => {
    if (!base) return;
    setEstado(base.sync.estado);
    const soltarSync = base.sync.assinar(setEstado);
    const soltarArmazem = base.armazem.assinar(() =>
      setEstado((e) =>
        e.pendentes === base.armazem.pendentes()
          ? e
          : { ...e, pendentes: base.armazem.pendentes() },
      ),
    );
    return () => {
      soltarSync();
      soltarArmazem();
    };
  }, [base]);
  return estado;
}
