"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useGerarTarefasDaFase, type TarefaDaAcao } from "@/hooks/guia/useTrilhaDoGuia";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NOME_DA_AREA, NOME_DA_FASE, type FaseDaTrilha, type QuemFaz } from "@/lib/guia/trilha";
import type { ContextoDaTrilha } from "@/lib/guia/trilha-calculos";
import { ROTULO_DO_RITMO, previsaoDaFase } from "@/lib/guia/trilha-tarefas";
import { acaoPorId } from "@/lib/guia/trilha";

const QUEM: Record<QuemFaz, string> = {
  agencia: "Agência",
  cliente: "Cliente",
  ambos: "Agência e cliente",
};

/** YYYY-MM-DD → dd/mm/aaaa. */
export const dataBR = (d: string): string => d.split("-").reverse().join("/");

/** Hoje, no relógio de quem está na tela, em YYYY-MM-DD. */
const hoje = (): string => new Date().toLocaleDateString("sv-SE");

/**
 * A gaveta "Gerar tarefas desta fase": mostra o que seria criado em Tarefas (título, quem faz, prazo)
 * a partir da data de início da fase, e cria quando a pessoa confirma. Quem manda é a prévia: os ids
 * das ações vão para a rota, que monta título, descrição e prazo pelo catálogo.
 */
export function GavetaDeTarefas({
  fase,
  ctx,
  feitas,
  passosFeitos,
  tarefas,
  inicioDaFase,
  onFechar,
}: {
  fase: FaseDaTrilha;
  ctx: ContextoDaTrilha;
  feitas: ReadonlySet<string>;
  passosFeitos: ReadonlySet<string>;
  tarefas: Readonly<Record<string, TarefaDaAcao>>;
  inicioDaFase?: string;
  onFechar: () => void;
}) {
  const gerar = useGerarTarefasDaFase();
  const [inicio, setInicio] = useState(inicioDaFase ?? hoje());
  const jaTem = useMemo(
    () =>
      new Set(
        Object.entries(tarefas)
          .filter(([, t]) => t.taskId !== null)
          .map(([id]) => id),
      ),
    [tarefas],
  );
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(inicio);
  const previsao = useMemo(
    () => (dataValida ? previsaoDaFase(fase, ctx, inicio, feitas, passosFeitos, jaTem) : null),
    [dataValida, fase, ctx, inicio, feitas, passosFeitos, jaTem],
  );
  const total = previsao?.criar.length ?? 0;

  function criar() {
    if (!previsao || total === 0) return;
    gerar.mutate(
      {
        fase,
        inicio,
        contexto: {
          tipo: ctx.tipo,
          motores: [...ctx.motores],
          fechamento: [...ctx.fechamento],
          temTime: ctx.temTime,
        },
        acoes: previsao.criar.map((t) => t.acaoId),
      },
      {
        onSuccess: (r) => {
          toast.success(
            `${r.criadas.length} ${r.criadas.length === 1 ? "tarefa criada" : "tarefas criadas"} em Tarefas.`,
          );
          onFechar();
        },
        onError: () => toast.error("Não foi possível gerar as tarefas."),
      },
    );
  }

  return (
    <Sheet open onOpenChange={(aberto) => !aberto && onFechar()}>
      <SheetContent side="right" className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            Tarefas da Fase {fase} · {NOME_DA_FASE[fase]}
          </SheetTitle>
          <SheetDescription>
            Cada ação que ainda não está pronta vira uma tarefa em Tarefas, com quem faz e o prazo.
            As configurações do app vão como checklist dentro da tarefa.
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-1.5">
          <label htmlFor="inicio-da-fase" className="text-base font-medium sm:text-sm">
            Início da fase
          </label>
          <input
            id="inicio-da-fase"
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className="min-h-12 w-fit rounded-xl border bg-background px-4 py-3 text-base sm:text-sm"
          />
          <p className="text-sm text-muted-foreground sm:text-xs">
            Os prazos contam a partir desta data. Dia 1 é o próprio dia de início.
          </p>
        </div>

        {previsao ? (
          <>
            <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm" role="status">
              <b>{total}</b> {total === 1 ? "tarefa será criada" : "tarefas serão criadas"}.
              {previsao.jaTemTarefa > 0
                ? ` ${previsao.jaTemTarefa} ${previsao.jaTemTarefa === 1 ? "ação já tem" : "ações já têm"} tarefa e não ${previsao.jaTemTarefa === 1 ? "repete" : "repetem"}.`
                : ""}
              {previsao.semData > 0
                ? ` ${previsao.semData} ${previsao.semData === 1 ? "ação fica" : "ações ficam"} para quando houver demanda e não gera tarefa agora.`
                : ""}
            </p>
            <ul className="grid gap-2" aria-label="Tarefas que serão criadas">
              {previsao.criar.map((t) => {
                const acao = acaoPorId(t.acaoId);
                return (
                  <li
                    key={t.acaoId}
                    className="grid gap-0.5 rounded-xl border p-3 text-base sm:text-sm"
                  >
                    <span className="font-medium">{t.titulo}</span>
                    <span className="text-sm text-muted-foreground sm:text-xs">
                      {acao ? `${NOME_DA_AREA[acao.area]} · ${QUEM[acao.quem]}` : ""}
                    </span>
                    <span className="text-sm text-muted-foreground sm:text-xs">
                      {t.ritmo
                        ? `Repete ${ROTULO_DO_RITMO[t.ritmo]} · a primeira vez até ${dataBR(t.prazo)}`
                        : `Até ${dataBR(t.prazo)}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p
            role="alert"
            className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg sm:text-sm"
          >
            Escolha uma data de início válida.
          </p>
        )}

        <SheetFooter className="mt-auto gap-2">
          <button
            type="button"
            onClick={onFechar}
            className="rounded-xl border px-4 py-2 text-base font-medium sm:text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={criar}
            disabled={total === 0 || gerar.isPending}
            className="rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground shadow-sm disabled:opacity-50 sm:text-sm"
          >
            {gerar.isPending ? "Criando…" : `Criar ${total} ${total === 1 ? "tarefa" : "tarefas"}`}
          </button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
