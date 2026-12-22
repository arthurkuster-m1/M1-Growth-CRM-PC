"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { CaretDown, Target } from "@/lib/ui/icons";
import { Card, brl } from "@/components/financas/kit";
import { listarParaHistorico, useFinancas } from "@/lib/financas/dados";
import { mesAtual, mesCurto } from "@/lib/financas/formato";
import { itensDoHistorico, listaDeMeses } from "@/lib/financas/historico";
import {
  mediasDos12Meses,
  previsaoDoAno,
  ultimos12Meses,
  type OrcamentosPorMes,
} from "@/lib/financas/orcamentoCategorias";

/**
 * Visão do ano › previsão de gastos do ano (recolhida até a pessoa querer): cada categoria vale o orçamento do mês (definido no lápis da tabela
 * "Gasto por categoria") ou, sem orçamento, a média dos últimos 12 meses. Mês fechado vale o gasto real.
 */
export function PrevisaoDoAno({
  ano,
  gastoDoMes,
  orcamentos,
  faltaTabela,
}: {
  ano: number;
  /** gasto lançado (pago + previsto) em cada mês do ano */ gastoDoMes: number[];
  orcamentos: OrcamentosPorMes;
  faltaTabela: boolean;
}) {
  const { categorias, contas } = useFinancas();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [medias, setMedias] = useState<Map<string, number> | null>(null);
  const hojeMes = mesAtual();
  const meses = useMemo(() => listaDeMeses(`${ano}-01`, `${ano + 1}-01`), [ano]);

  // a média dos últimos 12 meses só é buscada quando a pessoa abre o bloco
  useEffect(() => {
    if (!aberto || medias) return;
    let vivo = true;
    const { de, ate } = ultimos12Meses(hojeMes);
    listarParaHistorico(de, ate).then(
      (l) =>
        vivo &&
        setMedias(
          mediasDos12Meses(
            itensDoHistorico({ contas, categorias, lancamentos: l, de, ate }),
            hojeMes,
          ),
        ),
      () => vivo && setMedias(new Map()),
    );
    return () => {
      vivo = false;
    };
  }, [aberto, medias, hojeMes, contas, categorias]);

  const saidas = useMemo(
    () =>
      categorias
        .filter((c) => c.tipo === "saida" && c.ativa && c.grupo !== "Sistema")
        .map((c) => c.id),
    [categorias],
  );
  const previsao = useMemo(
    () =>
      medias
        ? previsaoDoAno({
            ano,
            mesAtual: hojeMes,
            categorias: saidas,
            orcamentos,
            medias,
            gastoDoMes,
          })
        : null,
    [medias, ano, hojeMes, saidas, orcamentos, gastoDoMes],
  );

  return (
    <Card className="mes-toggle" data-testid="previsao-do-ano">
      <button
        type="button"
        className="mes-toggle__cab"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((v) => !v)}
      >
        <Target size={20} weight="duotone" aria-hidden />
        <span className="mes-toggle__titulo">Previsão de gastos de {ano}</span>
        <span className="t-body-sm t-muted mes-toggle__resumo">
          {previsao ? brl(previsao.total) : "ver"}
        </span>
        <CaretDown size={18} weight="bold" className="mes-toggle__seta" aria-hidden />
      </button>
      {aberto && (
        <div id={id} className="fi-stack" style={{ marginTop: 12 }}>
          {faltaTabela && (
            <p className="fi-error-text" role="alert">
              O banco ainda não recebeu a atualização das Finanças (migration 0720).
            </p>
          )}
          {!previsao ? (
            <p className="t-caption t-muted">Calculando as médias…</p>
          ) : (
            <>
              <div className="mes-tab__rolagem">
                <table
                  className="mes-tab mes-tab--compacta ano-tab"
                  style={{ minWidth: 0 }}
                  data-testid="previsao-ano"
                >
                  <thead>
                    <tr>
                      {meses.map((m) => (
                        <th key={m} className="mes-tab__v">
                          {mesCurto(m).slice(0, 3)}
                        </th>
                      ))}
                      <th className="mes-tab__v">Ano</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {previsao.porMes.map((v, i) => (
                        <td key={i} className="mes-tab__v t-money">
                          {brl(v)}
                        </td>
                      ))}
                      <td className="mes-tab__v t-money">
                        <b data-testid="previsao-ano-total">{brl(previsao.total)}</b>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="t-caption t-muted" data-testid="previsao-explica">
                Mês fechado vale o que foi gasto; os próximos valem o orçamento (
                {brl(previsao.deOrcamento)}) ou, sem orçamento, a média dos últimos 12 meses (
                {brl(previsao.deMedia)}). Defina os orçamentos no lápis cinza de “Gasto por
                categoria”.
              </p>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
