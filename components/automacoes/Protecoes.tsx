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
import { Pause, Play } from "@/lib/ui/icons";

import { quando } from "./quando";

/**
 * O botão de pausar ou retomar tudo, no canto do cartão verde do topo. Só aparece texto junto quando há
 * algo fora do normal (pausado ou em modo de teste).
 */
export function PausarAutomacoes() {
  const { data, isLoading } = useProtecoes();
  const mudar = useMudarProtecoes();
  const [confirmando, setConfirmando] = useState(false);

  if (isLoading) return null;
  if (!data) {
    return (
      <p role="alert" className="text-sm">
        Não consegui ler se as automações estão pausadas.
      </p>
    );
  }

  const { pausadas, modoDeTeste } = data;
  const botao =
    "h-11 border-0 bg-card font-semibold text-foreground hover:bg-secondary hover:text-foreground";

  return (
    <div data-testid="pausar-automacoes" className="flex flex-col items-end gap-2">
      {pausadas ? (
        <>
          <Button
            type="button"
            variant="outline"
            className={botao}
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
          <p className="max-w-64 text-right text-sm">
            Tudo pausado {quando(pausadas.em)}
            {pausadas.por ? ` por ${pausadas.por}` : ""}.
          </p>
        </>
      ) : (
        <>
          <Button
            type="button"
            variant="outline"
            className={botao}
            disabled={mudar.isPending}
            onClick={() => setConfirmando(true)}
          >
            <Pause size={18} aria-hidden className="mr-1.5" />
            Pausar todas
          </Button>
          {modoDeTeste && (
            <p className="max-w-64 text-right text-sm">
              Modo de teste ligado: nenhuma mensagem sai.
            </p>
          )}
        </>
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
    </div>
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
