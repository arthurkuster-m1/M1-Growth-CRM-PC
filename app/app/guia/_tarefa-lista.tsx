"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId } from "react";

import type { TarefaLigada } from "@/hooks/guia/useTrilhaDoGuia";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { SituacaoDaTarefa } from "@/lib/tarefas/tipos";
import { DotsSixVertical } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import {
  CelulaDePrazo,
  CelulaDeResponsavel,
  CelulaDeStatus,
  type DadosDasTarefas,
} from "./_tarefa-celulas";

/** Uma ação do Guia como a lista a mostra. */
export interface LinhaDoGuia {
  id: string;
  titulo: string;
  /** Uma palavra embaixo do título (Opcional, Fora do contrato…). */
  nota?: string;
  /** O prazo do plano, enquanto a tarefa não tem data ("Dias 2 a 7"). */
  sugestaoDePrazo?: string;
  /** O andamento que vale na tela: o da tarefa ligada ou, sem ela, o da trilha. */
  situacao: SituacaoDaTarefa;
  tarefa: TarefaLigada | null;
  /** Por que o status não se muda aqui (o app é quem detecta, por exemplo). */
  statusTravado?: string;
}

/** Arrasto só na vertical. */
const soNaVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

const ACESSIBILIDADE = {
  screenReaderInstructions: {
    draggable:
      "Para mudar a ordem, aperte espaço, mova com as setas e aperte espaço de novo para soltar. Esc cancela.",
  },
  announcements: {
    onDragStart: () => "Tarefa levantada.",
    onDragOver: () => undefined,
    onDragEnd: () => "Tarefa solta na nova posição.",
    onDragCancel: () => "Mudança de ordem cancelada.",
  },
};

/**
 * A LISTA DE TAREFAS DO GUIA: uma linha por ação, com a alça para mudar a ordem, o título (que abre o
 * pop-up), o prazo, quem faz e o status sempre na lateral. Tudo se edita na própria linha.
 */
export function ListaDeTarefas({
  rotulo,
  linhas,
  dados,
  podeEditar,
  podeMudarTarefa,
  aoAbrir,
  aoMudar,
  aoMudarStatus,
  aoReordenar,
}: {
  rotulo: string;
  linhas: LinhaDoGuia[];
  dados: DadosDasTarefas;
  podeEditar: boolean;
  /** `false` = o banco ainda não guarda as tarefas do Guia: prazo e responsável ficam só de leitura. */
  podeMudarTarefa: boolean;
  aoAbrir: (id: string) => void;
  aoMudar: (id: string, enviar: AjusteDaTarefa) => void;
  aoMudarStatus: (id: string, opcao: OpcaoDeStatus) => void;
  /** Sem isto não há alça. Recebe a lista inteira na ordem nova. */
  aoReordenar?: (ids: string[]) => void;
}) {
  const idDoArraste = useId();
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = linhas.map((l) => l.id);
  const soltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    aoReordenar?.(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  return (
    <DndContext
      id={idDoArraste}
      sensors={sensores}
      collisionDetection={closestCenter}
      modifiers={[soNaVertical]}
      accessibility={ACESSIBILIDADE}
      onDragEnd={soltar}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul aria-label={rotulo} className="@container divide-y">
          {linhas.map((l) => (
            <Linha
              key={l.id}
              linha={l}
              dados={dados}
              podeEditar={podeEditar}
              podeMudarTarefa={podeMudarTarefa}
              arrasta={!!aoReordenar && linhas.length > 1}
              aoAbrir={() => aoAbrir(l.id)}
              aoMudar={(enviar) => aoMudar(l.id, enviar)}
              aoMudarStatus={(o) => aoMudarStatus(l.id, o)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Linha({
  linha: l,
  dados,
  podeEditar,
  podeMudarTarefa,
  arrasta,
  aoAbrir,
  aoMudar,
  aoMudarStatus,
}: {
  linha: LinhaDoGuia;
  dados: DadosDasTarefas;
  podeEditar: boolean;
  podeMudarTarefa: boolean;
  arrasta: boolean;
  aoAbrir: () => void;
  aoMudar: (enviar: AjusteDaTarefa) => void;
  aoMudarStatus: (o: OpcaoDeStatus) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: l.id, disabled: !arrasta });
  const titulo = l.tarefa?.title || l.titulo;
  const pronta = l.situacao === "done";
  const naTarefa = podeEditar && podeMudarTarefa;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group flex items-center gap-1 bg-card py-1.5 pr-3 transition-colors hover:bg-secondary/60",
        !arrasta && "pl-3",
        isDragging && "relative z-10 rounded-xl shadow-lg",
      )}
    >
      {arrasta ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          aria-label={`Mudar a ordem: ${titulo}`}
          title="Arraste para mudar a ordem"
          {...attributes}
          {...listeners}
          className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-text-subtle hover:text-foreground active:cursor-grabbing"
        >
          <DotsSixVertical size={20} weight="bold" aria-hidden />
        </button>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col @xl:flex-row @xl:items-center @xl:gap-3">
        <button
          type="button"
          onClick={aoAbrir}
          title="Abrir a tarefa"
          className="min-h-11 min-w-0 flex-1 py-1.5 text-left"
        >
          <span
            className={cn(
              "block text-base leading-snug font-medium group-hover:text-primary",
              pronta && "text-muted-foreground line-through decoration-1",
            )}
          >
            {titulo}
          </span>
          {l.nota ? <span className="block text-sm text-muted-foreground">{l.nota}</span> : null}
        </button>
        <div className="flex shrink-0 items-center gap-1 @max-xl:-ml-2 [&_button]:min-h-11">
          <div className="max-w-44 min-w-0 @xl:w-40">
            <CelulaDePrazo
              dados={dados}
              valor={l.tarefa?.due_date ?? null}
              situacao={l.situacao}
              podeEditar={naTarefa}
              rotulo={`Prazo: ${titulo}`}
              vazio={l.sugestaoDePrazo ?? "Sem prazo"}
              aoSalvar={(due_date) => aoMudar({ due_date })}
            />
          </div>
          <div className="w-11 shrink-0 [&_button]:px-0">
            <CelulaDeResponsavel
              compacto
              dados={dados}
              valor={l.tarefa?.assigned_to ?? null}
              podeEditar={naTarefa}
              rotulo={`Responsável: ${titulo}`}
              aoEscolher={(assigned_to) => aoMudar({ assigned_to })}
            />
          </div>
          <div className="ml-auto flex min-w-0 justify-end @xl:w-44 @xl:shrink-0 [&_button]:max-w-full">
            <CelulaDeStatus
              dados={dados}
              tarefa={{
                status: l.situacao,
                // A opção da tarefa só vale se for do andamento que está na tela.
                status_option_id: l.tarefa?.status_option_id ?? null,
              }}
              podeEditar={podeEditar}
              motivoDaTrava={l.statusTravado}
              rotulo={`Status: ${titulo}`}
              aoEscolher={aoMudarStatus}
            />
          </div>
        </div>
      </div>
    </li>
  );
}
