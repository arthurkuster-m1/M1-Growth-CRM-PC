"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useDiagnosticoDoGuia } from "@/hooks/guia/useDiagnosticoDoGuia";
import { useAcoesDoRascunho, useRascunhoDoCronograma } from "@/hooks/guia/useRascunhoDoCronograma";
import { useTrilhaDoGuia } from "@/hooks/guia/useTrilhaDoGuia";
import { cronogramaDaFase, cronogramaEmMarkdown, hojeEmSaoPaulo } from "@/lib/guia/cronograma";
import type { ItemDoRascunho } from "@/lib/guia/cronograma-rascunho";
import { contextoDasRespostas } from "@/lib/guia/onboarding";
import {
  FASES_DA_TRILHA,
  MOTORES,
  NOME_DA_FASE,
  type FaseDaTrilha,
  type MotorId,
} from "@/lib/guia/trilha";
import { ROTULO_DO_RITMO } from "@/lib/guia/trilha-tarefas";
import { comMotoresLigados, comTarefasLigadas, contextoDoPerfil } from "@/lib/guia/trilha-calculos";
import { cn } from "@/lib/utils";

const QUEM = { agencia: "Agência", cliente: "Cliente", ambos: "Agência e cliente" } as const;
const dia = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/**
 * A trilha do Guia, SEMANA POR SEMANA, dentro do Cronograma de marketing: as ações que valem para
 * o cliente a partir do dia de início de cada fase. Feito por regras (sem IA); só a agência vê.
 */
export function CronogramaDaTrilha() {
  const diagnostico = useDiagnosticoDoGuia();
  const trilhaQ = useTrilhaDoGuia();
  const trilha = trilhaQ.data ?? null;
  const perfil = diagnostico.data?.perfil ?? null;
  const passosFeitos = useMemo<ReadonlySet<string>>(
    () =>
      new Set(
        (diagnostico.data?.diagnostico.passos ?? [])
          .filter((p) => p.estado === "feito")
          .map((p) => p.id),
      ),
    [diagnostico.data],
  );
  const [fase, setFase] = useState<FaseDaTrilha>(1);
  const [inicioEscolhido, setInicio] = useState<string | null>(null);
  const inicio = inicioEscolhido ?? trilha?.inicios?.[fase] ?? hojeEmSaoPaulo();

  const ctx = useMemo(() => {
    const comRespostas = !!trilha?.disponivel && Object.keys(trilha.respostas).length > 0;
    const base =
      comRespostas && trilha ? contextoDasRespostas(trilha.respostas) : contextoDoPerfil(perfil);
    const ids = new Set<string>(MOTORES.map((m) => m.id));
    return comTarefasLigadas(
      comMotoresLigados(
        base,
        (trilha?.motores ?? []).map((m) => m.motorId).filter((id): id is MotorId => ids.has(id)),
      ),
      trilha?.tarefas,
    );
  }, [trilha, perfil]);
  const feitas = useMemo(() => new Set(trilha?.feitas ?? []), [trilha?.feitas]);
  const c = useMemo(
    () => cronogramaDaFase(fase, ctx, inicio, feitas, passosFeitos),
    [fase, ctx, inicio, feitas, passosFeitos],
  );

  const rascunhoQ = useRascunhoDoCronograma();
  const { gerar, aprovar, descartar } = useAcoesDoRascunho();
  const rascunho = rascunhoQ.data;
  const ocupado = gerar.isPending || aprovar.isPending || descartar.isPending;
  const semanasDoRascunho = new Map<number, ItemDoRascunho[]>();
  for (const i of rascunho?.itens ?? []) {
    const lista = semanasDoRascunho.get(i.semanaInicio) ?? [];
    lista.push(i);
    semanasDoRascunho.set(i.semanaInicio, lista);
  }

  async function aprovarTudo() {
    try {
      const r = await aprovar.mutateAsync();
      toast.success(
        r.criados === 1
          ? "1 barra foi para o cronograma. O cliente já vê."
          : `${r.criados} barras foram para o cronograma. O cliente já vê.`,
      );
    } catch {
      toast.error("Não foi possível levar o rascunho ao cronograma.");
    }
  }

  return (
    <section aria-label="Trilha do Guia por semana" className="grid gap-4">
      <section
        aria-label="Rascunho do cronograma"
        className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm"
        data-testid="rascunho-do-cronograma"
      >
        <h2 className="text-xl font-semibold">Rascunho do cronograma</h2>
        <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm">
          O Guia monta as barras das fases 1 e 2 (só o que ainda não foi feito no app). Nada vai
          para o cronograma do cliente até você aprovar.
        </p>
        {rascunho && !rascunho.disponivel ? (
          <p className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg sm:text-sm">
            O banco ainda não recebeu a atualização do rascunho (migration 0715). Peça para
            aplicá-la na VPS.
          </p>
        ) : null}
        {rascunho?.disponivel && rascunho.itens.length > 0 ? (
          <ol className="grid gap-3">
            {[...semanasDoRascunho.entries()]
              .sort((a, b) => a[0] - b[0])
              .map(([semana, itens]) => (
                <li key={semana} className="grid gap-2 rounded-xl border p-3">
                  <h3 className="text-base font-semibold">Semana {semana}</h3>
                  <ul className="grid gap-1.5">
                    {itens.map((i) => (
                      <li
                        key={i.acaoId}
                        className="flex items-start justify-between gap-3 text-base sm:text-sm"
                      >
                        <span>
                          {i.acao}
                          <span className="block text-sm text-muted-foreground sm:text-xs">
                            {i.fase} · semana {i.semanaInicio}
                            {i.semanaFim > i.semanaInicio ? ` a ${i.semanaFim}` : ""}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={ocupado}
                          aria-label={`Tirar do rascunho: ${i.acao}`}
                          onClick={() => descartar.mutate(i.acaoId)}
                          className="min-h-11 shrink-0 rounded-lg border px-3 py-2 text-base sm:text-sm"
                        >
                          Tirar
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
          </ol>
        ) : rascunho?.disponivel ? (
          <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm">
            Ainda não há rascunho. Gere o primeiro.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={ocupado || (rascunho ? !rascunho.disponivel : false)}
            onClick={() =>
              gerar.mutate(undefined, {
                onSuccess: () => toast.success("Rascunho gerado a partir da trilha."),
                onError: () => toast.error("Não foi possível gerar o rascunho."),
              })
            }
            className="min-h-11 rounded-lg border px-4 py-2 text-base font-medium"
          >
            {rascunho?.itens.length ? "Gerar de novo" : "Gerar rascunho"}
          </button>
          {rascunho?.itens.length ? (
            <>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void aprovarTudo()}
                className="min-h-11 rounded-lg bg-primary px-4 py-2 text-base font-medium text-primary-foreground"
              >
                Aprovar e levar ao cronograma
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  if (window.confirm("Descartar o rascunho inteiro?")) descartar.mutate(undefined);
                }}
                className="min-h-11 rounded-lg border px-4 py-2 text-base"
              >
                Descartar
              </button>
            </>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Trilha do Guia, semana por semana</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div
            role="group"
            aria-label="Fase do cronograma"
            className="flex gap-1 rounded-lg bg-secondary p-1 text-base sm:text-sm"
          >
            {FASES_DA_TRILHA.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={fase === f}
                onClick={() => {
                  setFase(f);
                  setInicio(null);
                }}
                className={cn(
                  "min-h-11 rounded-md px-4 py-2 font-medium",
                  fase === f ? "bg-card shadow-sm" : "text-muted-foreground",
                )}
              >
                {f}. {NOME_DA_FASE[f]}
              </button>
            ))}
          </div>
          <label className="grid gap-1 text-base sm:text-sm">
            <span className="text-muted-foreground">Começa em</span>
            <input
              type="date"
              value={inicio}
              onChange={(e) => e.target.value && setInicio(e.target.value)}
              className="rounded-lg border bg-background px-2 py-1"
            />
          </label>
          <button
            type="button"
            className="min-h-11 rounded-lg border px-4 py-2 text-base sm:text-sm"
            onClick={() => {
              void navigator.clipboard?.writeText(cronogramaEmMarkdown(c));
              toast.success("Cronograma copiado.");
            }}
          >
            Copiar em texto
          </button>
        </div>
      </div>

      {c.semanas.length === 0 ? (
        <p className="rounded-2xl border bg-card p-4 text-base text-muted-foreground sm:text-sm">
          Esta fase não tem ações com data para este cliente.
        </p>
      ) : (
        <ol className="grid gap-3">
          {c.semanas.map((s) => (
            <li
              key={s.numero}
              className="grid gap-2 rounded-2xl border bg-card p-4"
              data-testid={`semana-${s.numero}`}
            >
              <h3 className="text-base font-semibold">
                Semana {s.numero}{" "}
                <span className="text-base font-normal text-muted-foreground sm:text-sm">
                  ({dia(s.de)} a {dia(s.ate)})
                </span>
              </h3>
              <ul className="grid gap-1.5">
                {s.itens.map((i) => (
                  <li
                    key={i.acaoId}
                    className="flex flex-wrap items-baseline justify-between gap-2 text-base sm:text-sm"
                  >
                    <span className={cn(i.feita && "text-muted-foreground line-through")}>
                      {i.titulo}
                      {i.feita ? " (pronta)" : ""}
                    </span>
                    <span className="text-sm text-muted-foreground sm:text-xs">
                      {QUEM[i.quem]} · até {dia(i.prazo)}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      {c.recorrentes.length > 0 ? (
        <section aria-label="Rotinas" className="grid gap-1.5 rounded-2xl border bg-card p-4">
          <h3 className="text-base font-semibold">Rotinas</h3>
          <ul className="grid gap-1 text-base sm:text-sm">
            {c.recorrentes.map((r) => (
              <li key={r.acaoId} className="flex flex-wrap justify-between gap-2">
                <span>{r.titulo}</span>
                <span className="text-sm text-muted-foreground sm:text-xs">
                  {QUEM[r.quem]} · {ROTULO_DO_RITMO[r.ritmo]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {c.sobDemanda.length > 0 ? (
        <section
          aria-label="Quando houver demanda"
          className="grid gap-1.5 rounded-2xl border bg-card p-4"
        >
          <h3 className="text-base font-semibold">Quando houver demanda</h3>
          <ul className="grid gap-1 text-base sm:text-sm">
            {c.sobDemanda.map((r) => (
              <li key={r.acaoId}>{r.titulo}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
