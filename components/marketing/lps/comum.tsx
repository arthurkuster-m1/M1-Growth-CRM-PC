"use client";

import { useState } from "react";

import { SeletorDePeriodo } from "@/components/motor/CalendarioDePeriodo";
import { useAtalhosDePeriodo } from "@/components/motor/atalhos-de-periodo";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import type { PeriodoDasPaginas } from "@/hooks/marketing/useLandingPages";

export const ENDERECO_DAS_LPS = "/app/site";
export const enderecoDaLp = (id: string) => `${ENDERECO_DAS_LPS}/${id}`;

/** O plano tem campanhas? Sem elas (Essencial) não há funil para escolher nem números de anúncio. */
export const useComCampanhas = () => usePlanoAbre("/app/marketing/geracao-de-demanda");

const COMECO = "2020-01-01";

const numero = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const inteiro = (n: number | null | undefined) => (n == null ? "—" : numero(n));
export const pct = (n: number | null) =>
  n === null ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
export const reais = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O link como as pessoas leem: sem "https://" nem "www.". */
export const linkCurto = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

/** O período dos resultados: abre em "Desde o começo". */
export function usePeriodoDasLps() {
  const [periodo, setPeriodo] = useState<PeriodoDasPaginas>(null);
  return { periodo, setPeriodo };
}

export function PeriodoDasLps({
  periodo,
  setPeriodo,
}: {
  periodo: PeriodoDasPaginas;
  setPeriodo: (p: PeriodoDasPaginas) => void;
}) {
  const { atalhos, hoje } = useAtalhosDePeriodo();
  const tudo = { id: "tudo", rotulo: "Desde o começo", de: COMECO, ate: hoje };
  return (
    <SeletorDePeriodo
      de={periodo?.de ?? tudo.de}
      ate={periodo?.ate ?? tudo.ate}
      rotulo="Período dos resultados"
      texto={periodo ? undefined : tudo.rotulo}
      atalhos={[tudo, ...atalhos]}
      aoMudar={(p) => setPeriodo(p.de === tudo.de && p.ate === tudo.ate ? null : p)}
      aoVoltarAoPadrao={periodo ? () => setPeriodo(null) : undefined}
      rotuloVoltar="Desde o começo"
    />
  );
}
