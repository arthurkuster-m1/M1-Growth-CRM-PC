"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { buscarLeadsDoGatilho, useExecutarAutomacao } from "@/hooks/automacoes/useAutomacoes";
import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { chaveDoItem } from "@/lib/automation/teste-no-editor";
import { Play } from "@/lib/ui/icons";

import { BuscarLead, Escolha } from "./editor/Paineis";

const MAXIMO = 200;

/** Rodar a automação à mão: mostra quem o gatilho pega agora e a pessoa escolhe em quem ela roda. */
export function ExecutarAutomacao({
  automacaoId,
  nome,
  onFechar,
  onExecutada,
}: {
  automacaoId: string;
  nome: string;
  onFechar: () => void;
  onExecutada: () => void;
}) {
  const leads = useQuery({
    queryKey: ["leads-do-gatilho", automacaoId],
    queryFn: () => buscarLeadsDoGatilho(automacaoId),
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
  });
  const executar = useExecutarAutomacao();
  const [extras, setExtras] = useState<AlvoDoGatilho[]>([]);
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());

  const doGatilho = leads.data?.alvos ?? [];
  const daBusca = extras.filter((e) => !doGatilho.some((a) => chaveDoItem(a) === chaveDoItem(e)));
  const todos = [...daBusca, ...doGatilho];
  const escolhidos = todos.filter((a) => marcados.has(chaveDoItem(a)));
  const tudoMarcado = todos.length > 0 && escolhidos.length === Math.min(todos.length, MAXIMO);

  const marcar = (chave: string, sim: boolean) =>
    setMarcados((m) => {
      const novo = new Set(m);
      if (sim) novo.add(chave);
      else novo.delete(chave);
      return novo;
    });

  const rodar = () =>
    executar.mutate(
      { id: automacaoId, alvos: escolhidos },
      {
        onSuccess: ({ iniciados, nao_comecaram }) => {
          const fora = Object.values(nao_comecaram).reduce((a, b) => a + b, 0);
          if (iniciados === 0) {
            toast.error("A automação não começou em nenhum lead.", {
              description: "O motivo está nas execuções.",
            });
          } else {
            toast.success(
              iniciados === 1 ? "Executando em 1 lead." : `Executando em ${iniciados} leads.`,
              fora > 0
                ? { description: `${fora} não ${fora === 1 ? "começou" : "começaram"}.` }
                : undefined,
            );
          }
          onExecutada();
        },
        onError: showApiError,
      },
    );

  return (
    <Dialog open onOpenChange={(a) => !a && !executar.isPending && onFechar()}>
      <DialogContent
        data-testid="executar-automacao"
        className="flex max-h-[calc(100dvh-2rem)] max-w-lg flex-col gap-4"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Executar agora</DialogTitle>
          <DialogDescription>
            Escolha em quais leads rodar «{nome}». É de verdade: mensagens são enviadas e mudanças
            são gravadas, mesmo com a automação desligada.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          <BuscarLead
            automacaoId={automacaoId}
            onEscolher={(a) => {
              setExtras((e) => [a, ...e.filter((x) => chaveDoItem(x) !== chaveDoItem(a))]);
              marcar(chaveDoItem(a), true);
            }}
          />
          {leads.isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : (
            <div className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
                <p className="text-sm font-medium">
                  {leads.isError
                    ? "Não foi possível buscar os leads do gatilho"
                    : doGatilho.length === 0
                      ? "O gatilho não pega nenhum lead agora"
                      : `${doGatilho.length}${leads.data?.cortado ? " primeiros" : ""} ${doGatilho.length === 1 ? "lead" : "leads"} no gatilho`}
                </p>
                {todos.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 shrink-0"
                    onClick={() =>
                      setMarcados(
                        tudoMarcado ? new Set() : new Set(todos.slice(0, MAXIMO).map(chaveDoItem)),
                      )
                    }
                  >
                    {tudoMarcado ? "Desmarcar todos" : "Marcar todos"}
                  </Button>
                )}
              </div>
              {todos.length > 0 ? (
                <ul className="max-h-72 overflow-y-auto p-1.5">
                  {todos.map((a) => (
                    <li key={chaveDoItem(a)}>
                      <Escolha
                        foto={a.foto}
                        marcado={marcados.has(chaveDoItem(a))}
                        onMudar={(sim) => marcar(chaveDoItem(a), sim)}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-3 text-sm text-muted-foreground">
                  Confira as condições do gatilho, ou busque um lead pelo nome para rodar com ele.
                </p>
              )}
              {leads.data?.aproximado && doGatilho.length > 0 && (
                <p className="border-t border-border p-3 text-sm text-info-fg">
                  Este gatilho depende da hora em que acontece. A lista mostra os casos mais
                  recentes.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={executar.isPending}
            onClick={onFechar}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="h-11"
            disabled={escolhidos.length === 0 || escolhidos.length > MAXIMO || executar.isPending}
            onClick={rodar}
            data-testid="confirmar-execucao"
          >
            <Play size={16} aria-hidden className="mr-1.5" />
            {executar.isPending
              ? "Executando…"
              : escolhidos.length === 0
                ? "Escolha os leads"
                : escolhidos.length > MAXIMO
                  ? `No máximo ${MAXIMO} por vez`
                  : `Executar em ${escolhidos.length} ${escolhidos.length === 1 ? "lead" : "leads"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
