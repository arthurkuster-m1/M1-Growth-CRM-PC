"use client";

import { useEffect, useState } from "react";

import { useAuthOpcional } from "@/hooks/auth/AuthProvider";
import {
  anotacoesAtuais,
  aoAbrirAnotacoes,
  obterAnotacoes,
  type Anotacoes,
} from "@/lib/anotacoes/local/sessao";
import { prepararUsoSemInternet } from "@/lib/anotacoes/local/dispositivo";

/** O armazém e o sincronizador desta pessoa nesta empresa (`null` até abrir o banco do aparelho). */
export function useAnotacoesLocais(): Anotacoes | null {
  const auth = useAuthOpcional();
  const userId = auth?.user.id ?? null;
  const orgId = auth?.activeOrg?.orgId ?? null;
  const semGuardar = Boolean(auth?.user.support);
  const [base, setBase] = useState<Anotacoes | null>(null);

  useEffect(() => {
    let vivo = true;
    setBase(null);
    if (!userId || !orgId) return;
    void obterAnotacoes({ userId, orgId, semGuardar }).then(
      (a) => {
        if (vivo) setBase(a);
      },
      () => undefined,
    );
    if (!semGuardar) void prepararUsoSemInternet();
    return () => {
      vivo = false;
    };
  }, [userId, orgId, semGuardar]);

  return base;
}

/** A sessão já aberta nesta aba, sem abrir nenhuma (para o aviso e o lápis). */
export function useAnotacoesJaAbertas(): Anotacoes | null {
  const [base, setBase] = useState<Anotacoes | null>(null);
  useEffect(() => {
    setBase(anotacoesAtuais());
    return aoAbrirAnotacoes(() => setBase(anotacoesAtuais()));
  }, []);
  return base;
}
