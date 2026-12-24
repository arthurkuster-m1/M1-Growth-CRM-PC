"use client";

import { toast } from "sonner";

import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import { CelulaDeData } from "@/components/motor/CelulaDeData";
import { CelulaDePessoa } from "@/components/motor/CelulaDePessoa";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { faixaDaTarefa, type ClienteDasTarefas } from "@/lib/agencia/tarefas";
import { hojeNoFuso } from "@/lib/motor/datas-do-campo";
import { COR_PADRAO_DO_GRUPO, opcaoDaTarefa } from "@/lib/tarefas/opcoes-de-status";
import { estaEncerrada, type Tarefa } from "@/lib/tarefas/tipos";
import { ArrowSquareOut, Check, DotsThree, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { mudancaDeGrupo, PRIORIDADES, ROTULO_DO_GRUPO, type ContextoDaAgencia } from "./comum";

/** Conclui (ou reabre), com "Desfazer" no aviso: no celular não existe Ctrl+Z. */
export function alternarConclusao(banco: TarefasDaAgencia, t: Tarefa): void {
  const opcoes = banco.opcoesDe(t.organization_id);
  if (estaEncerrada(t)) {
    banco.editar(t, mudancaDeGrupo("pending", opcoes));
    return;
  }
  const feita = mudancaDeGrupo("done", opcoes);
  banco.editar(t, feita);
  toast.success("Tarefa concluída", {
    description: t.title,
    action: {
      label: "Desfazer",
      onClick: () =>
        banco.editar(
          { ...t, ...feita },
          t.status_option_id
            ? { status: t.status, status_option_id: t.status_option_id }
            : { status: t.status },
        ),
    },
  });
}

export function BotaoDeConcluir({ banco, tarefa }: { banco: TarefasDaAgencia; tarefa: Tarefa }) {
  const feita = estaEncerrada(tarefa);
  return (
    <button
      type="button"
      aria-label={`${feita ? "Reabrir" : "Concluir"}: ${tarefa.title}`}
      onClick={() => alternarConclusao(banco, tarefa)}
      className="group/ok relative z-10 grid h-11 w-9 shrink-0 place-items-center md:h-10"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-[22px] place-items-center rounded-full border-2 transition-colors",
          feita
            ? "border-success bg-success text-white"
            : "border-border-strong text-transparent group-hover/ok:border-success group-hover/ok:text-success",
        )}
      >
        <Check size={12} weight="bold" />
      </span>
    </button>
  );
}

export const COLUNAS_DA_LISTA =
  "md:grid-cols-[2.25rem_minmax(0,1fr)_9.5rem_9.5rem_8rem_6.5rem_3rem_2.5rem]";

/** Uma tarefa da lista: tudo se edita na própria linha; o título abre a tarefa por inteiro. */
export function LinhaDaTarefa({
  tarefa,
  cliente,
  banco,
  membros,
  contexto,
  semCliente = false,
  aoAbrir,
  aoApagar,
}: {
  tarefa: Tarefa;
  cliente: ClienteDasTarefas | undefined;
  banco: TarefasDaAgencia;
  membros: ReadonlyArray<{ id: string; nome: string }>;
  contexto: ContextoDaAgencia;
  /** Agrupada por cliente: o nome já está no título do grupo. */
  semCliente?: boolean;
  aoAbrir: (t: Tarefa) => void;
  aoApagar: (t: Tarefa) => void;
}) {
  const tag = useTagDeIdioma();
  const agora = new Date(contexto.agoraIso);
  const opcoes = banco.opcoesDe(tarefa.organization_id);
  const opcao = opcaoDaTarefa(tarefa, opcoes);
  const prioridade = PRIORIDADES.find((p) => p.id === tarefa.priority)!;
  const encerrada = estaEncerrada(tarefa);
  const atrasada =
    faixaDaTarefa(tarefa, hojeNoFuso(agora, contexto.fuso), contexto.fuso) === "atrasadas";

  return (
    <li
      data-testid="tarefa-da-agencia"
      className={cn(
        "flex flex-wrap items-center gap-x-1 px-2 py-1.5 transition-colors hover:bg-secondary/40 md:grid md:gap-x-2 md:px-3 md:py-0.5",
        COLUNAS_DA_LISTA,
      )}
    >
      <BotaoDeConcluir banco={banco} tarefa={tarefa} />
      <div className="min-w-0 flex-1">
        {cliente?.membro === false ? (
          <CelulaDeTexto
            valor={tarefa.title}
            aoSalvar={(title) => banco.editar(tarefa, { title })}
            podeEditar
            rotulo="Título da tarefa"
            riscado={encerrada}
          />
        ) : (
          <button
            type="button"
            onClick={() => aoAbrir(tarefa)}
            title={tarefa.title}
            className="flex min-h-11 w-full min-w-0 flex-col justify-center rounded-lg px-1.5 text-left hover:text-primary md:min-h-10"
          >
            <span
              className={cn(
                "line-clamp-2 text-[15px] leading-snug font-medium md:line-clamp-1 md:text-sm",
                encerrada && "text-muted-foreground line-through",
              )}
            >
              {tarefa.title}
            </span>
            {tarefa.cliente_nome ? (
              <span className="truncate text-xs text-muted-foreground">{tarefa.cliente_nome}</span>
            ) : null}
          </button>
        )}
      </div>

      <div className="order-last flex w-full flex-wrap items-center gap-x-1.5 gap-y-1 pb-1 pl-9 md:order-none md:contents">
        <span className={cn("max-w-full min-w-0", semCliente && "max-md:hidden md:invisible")}>
          {cliente ? <TagDoCliente nome={cliente.name} cor={cliente.cor} /> : null}
        </span>
        <div className="min-w-0">
          <SeletorDeOpcao
            compacto
            rotulo="Status da tarefa"
            podeEditar
            valorId={opcao?.id}
            opcoes={opcoes.map((o) => ({
              id: o.id,
              rotulo: o.name,
              cor: o.color,
              grupo: o.grupo,
            }))}
            aoEscolher={(id) => {
              const nova = opcoes.find((o) => o.id === id);
              if (nova) banco.editar(tarefa, { status_option_id: id, status: nova.grupo });
            }}
          >
            <Etiqueta cor={opcao?.color ?? COR_PADRAO_DO_GRUPO[tarefa.status]} ponto>
              {opcao?.name ?? ROTULO_DO_GRUPO[tarefa.status]}
            </Etiqueta>
          </SeletorDeOpcao>
        </div>
        <div className="min-w-0">
          <CelulaDeData
            valor={tarefa.due_date}
            fuso={contexto.fuso}
            tag={tag}
            agora={agora}
            atrasada={atrasada}
            podeEditar
            rotulo="Prazo da tarefa"
            vazioRotulo="Sem prazo"
            aoSalvar={(due_date) => banco.editar(tarefa, { due_date })}
          />
        </div>
        <div className="min-w-0">
          <SeletorDeOpcao
            compacto
            rotulo="Prioridade da tarefa"
            podeEditar
            valorId={prioridade.id}
            opcoes={PRIORIDADES}
            aoEscolher={(id) => banco.editar(tarefa, { priority: id as Tarefa["priority"] })}
          >
            <Etiqueta cor={prioridade.cor}>{prioridade.rotulo}</Etiqueta>
          </SeletorDeOpcao>
        </div>
        <div className="max-md:ml-auto">
          <CelulaDePessoa
            compacto
            membros={membros}
            valorId={tarefa.assigned_to}
            podeEditar
            rotulo="Responsável"
            aoEscolher={(assigned_to) => banco.editar(tarefa, { assigned_to })}
          />
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Mais opções: ${tarefa.title}`}
            className="grid h-11 w-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:h-9"
          >
            <DotsThree size={20} weight="bold" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {cliente?.membro !== false ? (
            <DropdownMenuItem className="min-h-10 gap-2" onSelect={() => aoAbrir(tarefa)}>
              <ArrowSquareOut size={16} aria-hidden />
              Abrir tarefa
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="min-h-10 gap-2 text-error-fg"
            onSelect={() => aoApagar(tarefa)}
          >
            <Trash size={16} aria-hidden />
            Apagar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
