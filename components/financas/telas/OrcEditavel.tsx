"use client";

import { useRef, useState } from "react";
import { PencilSimple } from "@/lib/ui/icons";
import { ValorInput, brl } from "@/components/financas/kit";
import { rs } from "./comuns";

/** O orçamento em texto cinza pequeno, com um lápis minúsculo: clicar abre o campo ali mesmo (Enter ou sair grava, Esc cancela; vazio tira o orçamento). */
export function OrcEditavel({
  valor,
  prefixo,
  rotulo,
  dica,
  aoSalvar,
}: {
  valor: number;
  prefixo: string;
  rotulo: string;
  dica?: string;
  aoSalvar: (cents: number) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [v, setV] = useState(valor);
  const feito = useRef(false);
  const abrir = () => {
    feito.current = false;
    setV(valor);
    setEditando(true);
  };
  const fechar = (gravar: boolean) => {
    if (feito.current) return;
    feito.current = true;
    setEditando(false);
    if (gravar && v !== valor) aoSalvar(v);
  };
  if (editando)
    return (
      <ValorInput
        className="orc-inline"
        autoFocus
        value={v}
        aria-label={rotulo}
        onChange={setV}
        onBlur={() => fechar(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            fechar(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            fechar(false);
          }
        }}
      />
    );
  return (
    <button
      type="button"
      className="orc-edit"
      onClick={abrir}
      aria-label={`${rotulo}: ${valor > 0 ? brl(valor) : "sem orçamento"} (editar)`}
      title={dica ?? "Definir o orçamento"}
      data-testid="orc-editar"
    >
      <span>
        {prefixo}
        {valor > 0 ? rs(valor) : "—"}
      </span>
      <PencilSimple size={10} aria-hidden />
    </button>
  );
}
