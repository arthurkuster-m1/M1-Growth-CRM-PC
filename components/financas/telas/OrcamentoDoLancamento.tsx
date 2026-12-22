"use client";

import { useEffect, useMemo, useRef } from "react";
import { brl } from "@/components/financas/kit";
import { calcularMes } from "@/lib/financas/mes";
import { orcamentoDoMes } from "@/lib/financas/orcamentoCategorias";
import { tetoDoMes } from "@/lib/financas/teto";
import { hoje as hojeISO, intervaloDoMes, mesCurto } from "@/lib/financas/formato";
import {
  useFinancas,
  useLancamentosDoMes,
  useLista,
  useOrcamentosCategorias,
  usePlano,
  listarPorFatura,
} from "@/lib/financas/dados";

export type ParteOrc = { catId: string | null; valor: number };
type Linha = { chave: string; rotulo: string; total: number; gasto: number; esta: number };

/**
 * Cartãozinho do topo do "Lançar": para uma SAÍDA, mostra quanto resta do orçamento da categoria escolhida (se ela tem orçamento no mês) e do teto do mês
 * em que o lançamento vai cair (para cartão, o mês da fatura). Conta o gasto do mês como a Visão do mês (pago + previsto) e desconta o valor digitado.
 * Só aparece quando há algo a mostrar.
 */
export function OrcamentoDoLancamento({
  mes,
  partes,
  versao,
  modo = "categorias",
}: {
  mes: string;
  /** "mes": o bloco do topo (gasto e meta do mês); "categorias": só o orçamento das categorias escolhidas */ modo?:
    "mes" | "categorias";
  partes: ParteOrc[];
  /** muda quando algo foi lançado: recarrega o gasto do mês */ versao?: string;
}) {
  const { contas, categoriasDoAno } = useFinancas();
  const { de, ate } = intervaloDoMes(mes);
  const doMes = useLancamentosDoMes(de, ate);
  const daFatura = useLista(() => listarPorFatura(mes), [mes]);
  const plano = usePlano();
  const orc = useOrcamentosCategorias();
  const categorias = useMemo(
    () => categoriasDoAno(Number(mes.slice(0, 4))),
    [categoriasDoAno, mes],
  );
  const teto = tetoDoMes(plano, mes).valor;
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    doMes.recarregar();
    daFatura.recarregar();
  }, [versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = useMemo(
    () =>
      doMes.carregando || daFatura.carregando
        ? null
        : calcularMes({
            mes,
            hoje: hojeISO(),
            contas,
            categorias,
            doMes: doMes.itens,
            daFatura: daFatura.itens,
            inicio: {},
            teto,
            esporadicas: plano.esporadicas,
          }),
    [
      mes,
      contas,
      categorias,
      doMes.carregando,
      daFatura.carregando,
      doMes.itens,
      daFatura.itens,
      teto,
      plano.esporadicas,
    ],
  );
  if (!r || plano.carregando || orc.carregando) return null;

  const total = partes.reduce((s, p) => s + Math.max(p.valor, 0), 0);
  const linhas: Linha[] = [];
  const vistos = new Set<string>();
  for (const p of partes) {
    if (!p.catId || vistos.has(p.catId)) continue;
    vistos.add(p.catId);
    const o = orcamentoDoMes(orc.valores, p.catId, mes);
    if (o === null) continue;
    linhas.push({
      chave: p.catId,
      rotulo: categorias.find((c) => c.id === p.catId)?.nome ?? "Categoria",
      total: o,
      gasto: r.categoriasSaida.find((c) => c.categoriaId === p.catId)?.total ?? 0,
      esta: partes.filter((x) => x.catId === p.catId).reduce((s, x) => s + Math.max(x.valor, 0), 0),
    });
  }
  if (modo === "mes") {
    const gasto = r.teto.usado,
      meta = r.teto.valor,
      definido = r.teto.definido;
    const depois = meta - gasto - total,
      nivel = !definido ? "ok" : depois < 0 ? "bad" : (gasto + total) / meta >= 0.9 ? "warn" : "ok";
    const pct = (v: number) => Math.min(Math.max(v / (meta || 1), 0), 1) * 100;
    return (
      <div className="orc-mes" data-testid="orc-mes" data-nivel={nivel}>
        <span className="orc-mes__titulo">Gasto em {mesCurto(mes)}</span>
        <span className="orc-mes__valor">
          {brl(gasto)}
          {definido && <span className="orc-mini__de"> de {brl(meta)}</span>}
        </span>
        {definido && (
          <span className="orc-mes__sub">
            {depois < 0 ? (
              <>
                passou <b>{brl(-depois)}</b> do total de {brl(meta)}
              </>
            ) : (
              <>
                {total > 0 ? "ainda sobram" : "restam"} <b>{brl(depois)}</b> do total de {brl(meta)}
              </>
            )}
            {total > 0 && <> · com esta compra de {brl(total)}</>}
          </span>
        )}
        {definido && (
          <span
            className="orc-mini__barra"
            role="img"
            aria-label={`${Math.round(pct(gasto + total))}% usado`}
            style={{ gridColumn: "1 / -1" }}
          >
            <span
              className="orc-mini__usado"
              style={{
                width: `${pct(gasto)}%`,
                background:
                  nivel === "bad"
                    ? "var(--color-error)"
                    : nivel === "warn"
                      ? "var(--color-warning)"
                      : undefined,
              }}
            />
            {total > 0 && (
              <span
                className="orc-mini__esta"
                style={{
                  width: `${Math.min(pct(gasto + total) - pct(gasto), 100 - pct(gasto))}%`,
                  opacity: 0.6,
                  background:
                    nivel === "bad"
                      ? "var(--color-error)"
                      : nivel === "warn"
                        ? "var(--color-warning)"
                        : "var(--color-success)",
                }}
              />
            )}
          </span>
        )}
      </div>
    );
  }
  if (linhas.length === 0) return null;

  return (
    <div className="orc-mini" data-testid="orc-mini" aria-label="Orçamento disponível">
      {linhas.map((l) => {
        const depois = l.total - l.gasto - l.esta,
          pct = (v: number) => Math.min(Math.max(v / l.total, 0), 1) * 100;
        const nivel = depois < 0 ? "bad" : (l.gasto + l.esta) / l.total >= 0.9 ? "warn" : "ok";
        return (
          <div
            key={l.chave}
            className="orc-mini__linha"
            data-nivel={nivel}
            data-testid="orc-mini-linha"
            title={`Orçamento ${brl(l.total)} · já gasto ${brl(l.gasto)}${l.esta > 0 ? ` · esta compra ${brl(l.esta)}` : ""}`}
          >
            <span className="orc-mini__topo">
              <span className="orc-mini__nome">{l.rotulo}</span>
              <span className="orc-mini__gasto" data-testid="orc-mini-gasto">
                {brl(l.gasto + l.esta)}
              </span>
            </span>
            <span className="orc-mini__txt">
              {depois < 0
                ? `passou ${brl(-depois)}`
                : `${l.esta > 0 ? "sobram" : "livre"} ${brl(depois)}`}{" "}
              <span className="orc-mini__de">
                {depois < 0 ? "do orçamento de" : "de"} {brl(l.total)}
              </span>
            </span>
            <span
              className="orc-mini__barra"
              role="img"
              aria-label={`${Math.round(pct(l.gasto + l.esta))}% usado`}
            >
              <span className="orc-mini__usado" style={{ width: `${pct(l.gasto)}%` }} />
              {l.esta > 0 && (
                <span
                  className="orc-mini__esta"
                  style={{
                    width: `${Math.min(pct(l.gasto + l.esta) - pct(l.gasto), 100 - pct(l.gasto))}%`,
                  }}
                />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
