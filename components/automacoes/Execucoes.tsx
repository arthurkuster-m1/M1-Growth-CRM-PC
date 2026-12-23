"use client";

import { useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useExecucoes } from "@/hooks/automacoes/useAutomacoes";
import type {
  ExecucaoDeAutomacao,
  ResultadoDoPasso,
  SituacaoDaExecucao,
} from "@/lib/automation/leitura-das-automacoes";
import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { Icone } from "./icones";
import { quando } from "./quando";

const SITUACAO: Record<SituacaoDaExecucao, { rotulo: string; cor: string }> = {
  concluida: { rotulo: "Concluída", cor: "bg-success-bg text-success-fg" },
  andando: { rotulo: "Andando", cor: "bg-info-bg text-info-fg" },
  esperando: { rotulo: "Esperando", cor: "bg-warning-bg text-warning-fg" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
  parada: { rotulo: "Parada", cor: "bg-secondary text-muted-foreground" },
};

const PASSO: Record<ResultadoDoPasso, { rotulo: string; cor: string }> = {
  ok: { rotulo: "Feito", cor: "bg-success-bg text-success-fg" },
  pulou: { rotulo: "Pulou", cor: "bg-warning-bg text-warning-fg" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
  esperando: { rotulo: "Esperando", cor: "bg-info-bg text-info-fg" },
};

/** O que as automações fizeram, com o motivo quando um passo não aconteceu. */
export function Execucoes({ automacaoId }: { automacaoId?: string }) {
  const { data, isLoading, isError } = useExecucoes(automacaoId);

  if (isLoading) return <Skeleton className="h-48 w-full rounded-2xl" />;
  if (isError || !data) {
    return (
      <p role="alert" className="rounded-2xl border border-border bg-card p-6 text-sm">
        Não foi possível carregar as execuções agora. A lista tenta de novo sozinha.
      </p>
    );
  }
  if (data.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="font-semibold">Nenhuma execução ainda</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Quando o gatilho acontecer com a automação ligada, cada passo aparece aqui, com o motivo
          se algo não sair. Costuma levar um ou dois minutos.
        </p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
      {data.map((e) => (
        <Linha key={e.id} e={e} mostrarNome={!automacaoId} />
      ))}
    </ul>
  );
}

function Linha({ e, mostrarNome }: { e: ExecucaoDeAutomacao; mostrarNome: boolean }) {
  const [aberta, setAberta] = useState(false);
  const s = SITUACAO[e.situacao];
  const problemas = e.passos.filter(
    (p) => p.resultado === "falhou" || p.resultado === "pulou",
  ).length;
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta((a) => !a)}
        className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-secondary/60"
      >
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", s.cor)}>
          {s.rotulo}
        </span>
        <span className="min-w-0 flex-1 basis-40">
          <span className="block truncate font-medium">{e.quem}</span>
          {mostrarNome && (
            <span className="block truncate text-sm text-muted-foreground">{e.automacao.nome}</span>
          )}
        </span>
        {problemas > 0 && (
          <span className="text-sm text-warning-fg">
            {problemas === 1 ? "1 passo não saiu" : `${problemas} passos não saíram`}
          </span>
        )}
        <span className="text-sm text-muted-foreground">{quando(e.comecou)}</span>
        <CaretDown
          size={16}
          aria-hidden
          className={cn("text-muted-foreground transition-transform", aberta && "rotate-180")}
        />
      </button>
      {aberta && (
        <div className="space-y-3 border-t border-border bg-secondary/40 px-4 py-4">
          <ol className="space-y-3">
            {e.passos.map((p, i) => (
              <li key={i} className="flex items-start gap-3">
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                    PASSO[p.resultado].cor,
                  )}
                >
                  <Icone nome={p.icone} size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">{p.titulo}</span>
                    <span className="text-sm text-muted-foreground">
                      {PASSO[p.resultado].rotulo}, {quando(p.quando)}
                    </span>
                  </span>
                  {p.explicacao && <span className="block text-sm">{p.explicacao}</span>}
                </span>
              </li>
            ))}
          </ol>
          {e.passos.length === 0 && (
            <p className="text-sm">Ainda não andou. O próximo passo sai em até um minuto.</p>
          )}
          {e.erro && <p className="rounded-xl bg-error-bg p-3 text-sm text-error-fg">{e.erro}</p>}
          {e.proximoPassoEm && (e.situacao === "andando" || e.situacao === "esperando") && (
            <p className="text-sm text-muted-foreground">
              Próximo passo: {quando(e.proximoPassoEm)}.
            </p>
          )}
        </div>
      )}
    </li>
  );
}
