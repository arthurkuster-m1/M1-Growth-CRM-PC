"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useMudarProtecoes, useProtecoes } from "@/hooks/automacoes/useProtecoes";
import { LIMITE_MAXIMO_DA_EMPRESA, LIMITE_MAXIMO_POR_LEAD } from "@/lib/automation/protecoes";
import { CheckCircle, TestTube, Pause, Play } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { quando } from "./quando";

/** A faixa do topo: se as automações estão rodando, em teste ou pausadas, e o botão que muda isso. */
export function FaixaDasAutomacoes() {
  const { data, isLoading, isError } = useProtecoes();
  const mudar = useMudarProtecoes();
  const [confirmando, setConfirmando] = useState(false);

  if (isLoading) return <Skeleton className="h-20 w-full rounded-2xl" />;
  if (isError || !data) {
    return (
      <p role="alert" className="rounded-2xl border border-border bg-card p-4 text-sm">
        Não consegui ler agora se as automações estão pausadas. A tela tenta de novo sozinha.
      </p>
    );
  }

  const { pausadas, modoDeTeste } = data;
  const estado = pausadas
    ? {
        icone: <Pause size={22} aria-hidden />,
        cor: "bg-warning-bg text-warning-fg",
        caixa: "border-warning/50 bg-warning-bg/40",
        titulo: "Todas as automações estão pausadas",
        texto: `Pausadas ${quando(pausadas.em)}${pausadas.por ? ` por ${pausadas.por}` : ""}. Nada novo começa, e quem estava no meio continua de onde parou quando você retomar.`,
      }
    : modoDeTeste
      ? {
          icone: <TestTube size={22} aria-hidden />,
          cor: "bg-info-bg text-info-fg",
          caixa: "border-info/40 bg-info-bg/40",
          titulo: "Modo de teste ligado",
          texto:
            "As automações rodam, mas nenhuma mensagem sai. Em Execuções você vê o que teria sido enviado.",
        }
      : {
          icone: <CheckCircle size={22} aria-hidden />,
          cor: "bg-success-bg text-success-fg",
          caixa: "border-border bg-card",
          titulo: "Automações funcionando",
          texto: "Algo saiu do controle? Pause tudo num toque e retome quando quiser.",
        };

  return (
    <section
      aria-label="Estado das automações"
      data-testid="faixa-das-automacoes"
      className={cn("flex flex-wrap items-center gap-4 rounded-2xl border p-4", estado.caixa)}
    >
      <span
        aria-hidden
        className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", estado.cor)}
      >
        {estado.icone}
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">{estado.titulo}</p>
        <p className="text-sm text-muted-foreground">{estado.texto}</p>
      </div>
      {pausadas ? (
        <Button
          type="button"
          className="h-11 w-full sm:w-auto"
          disabled={mudar.isPending}
          onClick={() =>
            mudar.mutate(
              { pausar: false },
              { onSuccess: () => toast.success("Automações retomadas.") },
            )
          }
        >
          <Play size={18} aria-hidden className="mr-1.5" />
          Retomar automações
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full bg-card sm:w-auto"
          disabled={mudar.isPending}
          onClick={() => setConfirmando(true)}
        >
          <Pause size={18} aria-hidden className="mr-1.5" />
          Pausar todas
        </Button>
      )}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pausar todas as automações?</AlertDialogTitle>
            <AlertDialogDescription>
              Nenhuma automação ou follow-up começa enquanto estiver pausado, e o que aconteceria
              nesse meio-tempo não é refeito depois. Quem já estava no meio espera e continua ao
              retomar. Campanhas, lembretes da Agenda e a IA respondendo quem chama não param.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                mudar.mutate(
                  { pausar: true },
                  { onSuccess: () => toast.success("Tudo pausado. Nenhuma automação vai enviar.") },
                )
              }
            >
              Pausar todas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** Os limites e o modo de teste, na aba Ajustes. */
export function AjustesDeProtecao() {
  const { data } = useProtecoes();
  const mudar = useMudarProtecoes();
  if (!data) return <Skeleton className="h-56 w-full rounded-2xl" />;
  return (
    <section
      aria-labelledby="titulo-protecao"
      className="divide-y divide-border rounded-2xl border border-border bg-card"
    >
      <div className="p-4 sm:p-5">
        <h2 id="titulo-protecao" className="text-lg font-bold tracking-tight">
          Proteção de envio
        </h2>
        <p className="text-sm text-muted-foreground">
          Vale para todas as automações e follow-ups desta empresa.
        </p>
      </div>
      <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
        <div>
          <Label htmlFor="modo-de-teste" className="text-base">
            Modo de teste
          </Label>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            A automação roda de verdade, mas mensagem, webhook e evento da Meta não saem: o
            histórico mostra o que teria saído. Tarefas, tags e mudanças de etapa acontecem
            normalmente.
          </p>
        </div>
        <Switch
          id="modo-de-teste"
          checked={data.modoDeTeste}
          disabled={mudar.isPending}
          onCheckedChange={(v) =>
            mudar.mutate(
              { modo_de_teste: v },
              {
                onSuccess: () =>
                  toast.success(
                    v ? "Modo de teste ligado. Nada é enviado." : "Modo de teste desligado.",
                  ),
              },
            )
          }
        />
      </div>
      <Limite
        key={`lead-${data.limitePorLead}`}
        id="limite-por-lead"
        titulo="Limite por lead"
        texto="Quantas mensagens automáticas a mesma pessoa pode receber por dia. A que passar disso espera a manhã seguinte. Sugestão: 3."
        unidade="por dia, para cada lead"
        valor={data.limitePorLead}
        maximo={LIMITE_MAXIMO_POR_LEAD}
        sugestao={3}
        salvando={mudar.isPending}
        onSalvar={(v) =>
          mudar.mutate(
            { limite_por_lead: v },
            { onSuccess: () => toast.success("Limite por lead salvo.") },
          )
        }
      />
      <Limite
        key={`empresa-${data.limiteDaEmpresa}`}
        id="limite-da-empresa"
        titulo="Limite da empresa"
        texto="Quantas mensagens automáticas saem por dia, somando todos os leads. Protege o número contra um disparo que saiu do controle. Sugestão: 200."
        unidade="por dia, no total"
        valor={data.limiteDaEmpresa}
        maximo={LIMITE_MAXIMO_DA_EMPRESA}
        sugestao={200}
        salvando={mudar.isPending}
        onSalvar={(v) =>
          mudar.mutate(
            { limite_da_empresa: v },
            { onSuccess: () => toast.success("Limite da empresa salvo.") },
          )
        }
      />
    </section>
  );
}

function Limite({
  id,
  titulo,
  texto,
  unidade,
  valor,
  maximo,
  sugestao,
  salvando,
  onSalvar,
}: {
  id: string;
  titulo: string;
  texto: string;
  unidade: string;
  valor: number | null;
  maximo: number;
  sugestao: number;
  salvando: boolean;
  onSalvar: (v: number | null) => void;
}): ReactNode {
  const [escrito, setEscrito] = useState(valor === null ? "" : String(valor));
  const numero = Number(escrito);
  const vale = Number.isInteger(numero) && numero >= 1 && numero <= maximo;
  const ligado = valor !== null;

  return (
    <div className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor={`${id}-chave`} className="text-base">
            {titulo}
          </Label>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{texto}</p>
        </div>
        <Switch
          id={`${id}-chave`}
          checked={ligado}
          disabled={salvando}
          onCheckedChange={(v) => onSalvar(v ? sugestao : null)}
        />
      </div>
      {ligado && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (vale && numero !== valor) onSalvar(numero);
          }}
        >
          <Input
            id={id}
            type="number"
            inputMode="numeric"
            min={1}
            max={maximo}
            value={escrito}
            onChange={(e) => setEscrito(e.target.value)}
            aria-label={titulo}
            aria-invalid={!vale}
            className="h-11 w-24 text-base"
          />
          <span className="text-sm text-muted-foreground">{unidade}</span>
          {numero !== valor && (
            <Button type="submit" className="h-11" disabled={!vale || salvando}>
              Salvar
            </Button>
          )}
          {!vale && (
            <span role="alert" className="w-full text-sm text-error-fg">
              Escreva um número de 1 a {maximo}.
            </span>
          )}
        </form>
      )}
    </div>
  );
}
