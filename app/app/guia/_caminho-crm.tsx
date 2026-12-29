"use client";

import { reaisBR, type Caminho } from "@/lib/guia/caminho";
import { formatarMinutos } from "@/lib/dashboards/atendimento";
import {
  PRAZOS_SEM_COMPRAR,
  type DinheiroParado,
  type MeioDoFunil,
} from "@/lib/guia/funil-e-parados";
import { cn } from "@/lib/utils";

import { numeroBR } from "./_caminho-campos";

/** O QUE O CRM MOSTRA: até onde vão os contatos que chegam e quem está cadastrado e parado. */
export function OQueOCrmMostra({
  caminho: c,
  aoMudarPrazo,
}: {
  caminho: Caminho;
  aoMudarPrazo: (meses: number) => void;
}) {
  if (!c.funil && !c.parado) return null;
  return (
    <section
      aria-label="O que o CRM mostra"
      className="@container overflow-hidden rounded-3xl border bg-card shadow-sm"
    >
      <header className="grid gap-1 border-b p-5 sm:px-8 sm:py-6">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">O que o CRM mostra</h2>
        <p className="text-base text-muted-foreground">
          Onde os contatos param e quem já está cadastrado esperando uma mensagem.
        </p>
      </header>
      <div className="grid grid-cols-1 @3xl:grid-cols-2">
        <OMeioDoFunil funil={c.funil} />
        {c.parado ? <QuemEstaParado p={c.parado} aoMudarPrazo={aoMudarPrazo} /> : null}
      </div>
    </section>
  );
}

function OMeioDoFunil({ funil }: { funil: MeioDoFunil | null }) {
  const topo = funil?.etapas[0]?.n ?? 1;
  return (
    <div className="grid content-start gap-4 border-b p-5 sm:p-8 @3xl:border-r @3xl:border-b-0">
      <div className="grid gap-0.5">
        <h3 className="text-lg font-bold">Até onde os contatos vão</h3>
        <p className="text-sm text-muted-foreground">Quem chegou nos últimos 90 dias</p>
      </div>
      {funil ? (
        <>
          <ol className="grid gap-3.5">
            {funil.etapas.map((e) => (
              <li key={e.id} className="grid gap-1.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-base font-medium">{e.nome}</span>
                  <span className="text-lg font-bold tabular-nums">{numeroBR(e.n)}</span>
                </span>
                <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <span
                    className={cn(
                      "block h-full rounded-full",
                      e.id === "vendas" ? "bg-success" : "bg-primary",
                    )}
                    style={{ width: `${Math.min(100, (100 * e.n) / topo)}%` }}
                  />
                </span>
                {e.taxa === null ? null : (
                  <span className="text-sm text-muted-foreground">
                    {numeroBR(e.taxa, 1)}% {e.de}
                  </span>
                )}
              </li>
            ))}
          </ol>
          {funil.minutosAteResponder !== null ? (
            <p className="rounded-2xl bg-secondary px-4 py-3 text-base">
              A primeira resposta demora cerca de{" "}
              <b>{formatarMinutos(funil.minutosAteResponder)}</b> no horário de atendimento.
            </p>
          ) : null}
        </>
      ) : (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-base text-muted-foreground">
          Nenhum contato entrou nos últimos 90 dias. Quando entrarem, o funil aparece aqui.
        </p>
      )}
    </div>
  );
}

function QuemEstaParado({
  p,
  aoMudarPrazo,
}: {
  p: DinheiroParado;
  aoMudarPrazo: (meses: number) => void;
}) {
  const linha = "flex min-h-16 items-center justify-between gap-3 py-3";
  const n = "shrink-0 text-2xl font-bold tabular-nums";
  return (
    <div className="grid content-start gap-4 p-5 sm:p-8">
      <div className="grid gap-0.5">
        <h3 className="text-lg font-bold">Dinheiro parado</h3>
        <p className="text-sm text-muted-foreground">Quem já está cadastrado e pode comprar</p>
      </div>
      <ul className="divide-y rounded-2xl border px-4">
        <li className={linha}>
          <span className="text-base font-medium">Nunca compraram</span>
          <span className={n}>{numeroBR(p.nuncaCompraram)}</span>
        </li>
        <li className={linha}>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-base font-medium">
            <label htmlFor="parado-ha">Clientes sem comprar há</label>
            <select
              id="parado-ha"
              value={p.meses}
              onChange={(e) => aoMudarPrazo(Number(e.target.value))}
              className="h-11 rounded-xl border bg-background px-2 text-base font-semibold"
            >
              {PRAZOS_SEM_COMPRAR.map((m) => (
                <option key={m} value={m}>
                  {m === 1 ? "1 mês" : m === 12 ? "1 ano" : m === 24 ? "2 anos" : `${m} meses`}
                </option>
              ))}
            </select>
          </span>
          <span className={n}>{numeroBR(p.sumidos)}</span>
        </li>
        <li className={linha}>
          <span className="grid text-base font-medium">
            Propostas sem resposta
            {p.propostasCents > 0 ? (
              <span className="text-sm font-normal text-muted-foreground">
                {reaisBR(p.propostasCents)} em aberto
              </span>
            ) : null}
          </span>
          <span className={n}>{numeroBR(p.propostas)}</span>
        </li>
      </ul>
      {p.clientes >= 1 ? (
        <p className="rounded-2xl bg-success-bg px-4 py-3 text-base leading-snug text-success-fg">
          Chamando todos, cerca de <b>{numeroBR(p.clientes)}</b>{" "}
          {Math.round(p.clientes) === 1 ? "compra" : "compram"}
          {p.receitaCents ? (
            <>
              : <b>{reaisBR(p.receitaCents)}</b> na primeira venda
            </>
          ) : null}
          . Supõe {numeroBR(p.taxaDosNovos, 1)}% de quem nunca comprou e{" "}
          {numeroBR(p.taxaDosSumidos, 1)}% de quem já foi cliente.
        </p>
      ) : null}
    </div>
  );
}
