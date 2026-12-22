"use client";

import { useState, type ReactNode } from "react";
import { Card, brl } from "@/components/financas/kit";
import { CaretDown } from "@/lib/ui/icons";

/** Bloco que abre e fecha (lembra o estado neste aparelho). */
export function Toggle({
  id,
  titulo,
  aberto: abertoInicial = false,
  extra,
  children,
}: {
  id: string;
  titulo: string;
  aberto?: boolean;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const chave = `m1.financas.geral.toggle.${id}`;
  const [aberto, setAberto] = useState(() => {
    try {
      const v = localStorage.getItem(chave);
      return v === null ? abertoInicial : v === "1";
    } catch {
      return abertoInicial;
    }
  });
  const alternar = () =>
    setAberto((a) => {
      const n = !a;
      try {
        localStorage.setItem(chave, n ? "1" : "0");
      } catch {
        /* sem armazenamento */
      }
      return n;
    });
  return (
    <Card className="fi-stack ger-toggle" data-testid={`toggle-${id}`}>
      <button type="button" className="ger-toggle__cab" aria-expanded={aberto} onClick={alternar}>
        <h2 className="t-h3">{titulo}</h2>
        {extra}
        <CaretDown
          size={18}
          aria-hidden
          style={{
            marginLeft: "auto",
            transform: aberto ? "rotate(180deg)" : undefined,
            transition: "transform .15s",
          }}
        />
      </button>
      {aberto && children}
    </Card>
  );
}

/** Ranking por categoria (gastos ou rendas) do ano, com a média por mês. */
export function RankingCategorias({
  id,
  titulo,
  ano,
  vazio,
  itens,
  mesesDecorridos,
}: {
  id: string;
  titulo: string;
  ano: string;
  vazio: string;
  itens: { categoriaId: string | null; nome: string; cor: number | null; total: number }[];
  mesesDecorridos: number;
}) {
  return (
    <Toggle id={id} titulo={titulo}>
      <p className="t-body-sm t-muted">
        Neste ano ({ano}), com a média por mês
        {id === "gastos" ? " (cartão pelo mês da fatura)" : ""}.
      </p>
      {itens.length === 0 ? (
        <p className="t-body t-muted">{vazio}</p>
      ) : (
        <ul className="ger-ranking" data-testid={id === "gastos" ? "ranking" : "ranking-rendas"}>
          {itens.slice(0, 8).map((g, i) => {
            const largura = itens[0]!.total > 0 ? (g.total / itens[0]!.total) * 100 : 0;
            return (
              <li key={g.categoriaId ?? "sem"} data-testid={`rank-${g.nome}`}>
                <div className="ger-ranking__topo">
                  <span>
                    <b>{i + 1}.</b> {g.nome}
                  </span>
                  <span className="t-money">{brl(g.total)}</span>
                </div>
                <div className="ger-barra" aria-hidden>
                  <span
                    style={{
                      width: `${largura}%`,
                      background: g.cor ? `var(--chart-${g.cor})` : `var(--chart-${(i % 10) + 1})`,
                    }}
                  />
                </div>
                <span className="t-caption t-muted">
                  Média por mês:{" "}
                  <b className="t-money">{brl(Math.round(g.total / mesesDecorridos))}</b>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Toggle>
  );
}
