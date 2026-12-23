"use client";

import { useState } from "react";

import { estiloDaTagDoCliente } from "@/lib/agencia/cor-do-cliente";
import { cn } from "@/lib/utils";

/** As iniciais da empresa: a 1ª letra das duas primeiras palavras ("Rio Modelo" → "RM"). */
export function iniciaisDaEmpresa(nome: string): string {
  const palavras = nome
    .trim()
    .split(/\s+/)
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
  const letras = palavras.slice(0, 2).map((p) => [...p.replace(/^[^\p{L}\p{N}]+/u, "")][0] ?? "");
  return (letras.join("") || nome.trim().slice(0, 1) || "?").toUpperCase();
}

const TAMANHOS = {
  /** Barra do topo e lista do seletor. */
  sm: "h-8 w-8 rounded-lg text-[11px]",
  md: "h-10 w-10 rounded-xl text-sm",
  /** Capa das telas (Dashboards). */
  lg: "h-12 w-12 rounded-2xl text-sm",
  /** Cabeçalho do perfil da empresa. */
  xl: "h-28 w-28 rounded-3xl text-3xl",
} as const;

/**
 * A "foto de perfil" de uma empresa: a logo dela num quadrado arredondado, ou — enquanto ninguém
 * subiu uma — as iniciais sobre a cor da empresa. É o que diferencia uma empresa da outra no seletor
 * e na barra do topo. A logo fica sobre fundo claro nos dois temas, para uma arte escura não sumir.
 */
export function FotoDaEmpresa({
  nome,
  logoUrl,
  cor,
  tamanho = "md",
  className,
  classeSemLogo,
}: {
  nome: string;
  logoUrl?: string | null;
  /** A cor das iniciais quando não há logo (hex). Sem ela, usa a cor da marca do sistema. */
  cor?: string | null;
  tamanho?: keyof typeof TAMANHOS;
  className?: string;
  /** Visual das iniciais (quando não há logo), para telas com fundo próprio, como a capa colorida. */
  classeSemLogo?: string;
}) {
  // Uma logo que não carrega (arquivo apagado, rede) não deixa um quadrado quebrado: cai nas iniciais.
  const [falhou, setFalhou] = useState<string | null>(null);
  const mostraLogo = Boolean(logoUrl) && falhou !== logoUrl;

  return (
    <span
      data-foto-da-empresa=""
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden border font-semibold select-none",
        TAMANHOS[tamanho],
        mostraLogo
          ? "border-border bg-white"
          : classeSemLogo
            ? classeSemLogo
            : cor
              ? "" // a cor vem do style
              : "border-primary/30 bg-primary/15 text-primary",
        className,
      )}
      style={!mostraLogo && !classeSemLogo && cor ? estiloDaTagDoCliente(cor) : undefined}
    >
      {mostraLogo ? (
        // <img> e não next/image: a URL é do Storage de quem hospeda e o domínio não é conhecido no build
        // (mesmo motivo da barra lateral).
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl ?? undefined}
          alt={nome}
          onError={() => setFalhou(logoUrl ?? null)}
          className="h-full w-full object-contain p-[12%]"
        />
      ) : (
        <span aria-hidden>{iniciaisDaEmpresa(nome)}</span>
      )}
    </span>
  );
}
