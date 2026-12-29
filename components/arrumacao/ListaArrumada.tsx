"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useArrumacao, useArrumar } from "@/hooks/automacoes/useArrumacao";
import { caminhoDaPasta, itensDaPasta, type TipoArrumavel } from "@/lib/arrumacao/tipos";
import { DotsSixVertical, DotsThree, FolderSimple, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Lista com pastas e alça de 6 pontos (automações e listas de clientes). Arraste para ordenar; solte um item
 * em cima de uma pasta para guardá-lo. Com `achatada` (busca ou filtro) mostra tudo junto, sem arrastar.
 */
export function ListaArrumada<T extends { id: string }>({
  tipo,
  itens,
  nomeDoItem,
  achatada = false,
  children,
}: {
  tipo: TipoArrumavel;
  itens: T[];
  nomeDoItem: (i: T) => string;
  achatada?: boolean;
  children: (item: T, alca: ReactNode) => ReactNode;
}) {
  const arrumacao = useArrumacao(tipo);
  const arrumar = useArrumar();
  const [atual, setAtual] = useState<string | null>(null);
  const [nova, setNova] = useState<{ id: string | null; nome: string } | null>(null);
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const a = arrumacao.data;
  const pasta = a?.pastas.some((p) => p.id === atual) ? atual : null;
  const pastas = (a?.pastas ?? []).filter((p) => p.pai_id === pasta);
  const visiveis = achatada ? itens : itensDaPasta(itens, a, pasta);
  const idsDasPastas = pastas.map((p) => p.id);
  const idsDosItens = visiveis.map((i) => i.id);
  const podeArrastar = !achatada && !!a;

  // Item com o ponteiro em cima de uma pasta: a pasta ganha. Fora disso, cada um ordena com os seus.
  const alvo: CollisionDetection = (args) => {
    const ehPasta = (id: unknown) => idsDasPastas.includes(String(id));
    const arrastandoPasta = ehPasta(args.active.id);
    const sobrePasta = arrastandoPasta
      ? []
      : pointerWithin({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => ehPasta(c.id)),
        });
    return sobrePasta.length > 0
      ? sobrePasta
      : closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter(
            (c) => ehPasta(c.id) === arrastandoPasta,
          ),
        });
  };

  function soltar(e: DragEndEvent) {
    const ativo = String(e.active.id);
    const sobre = e.over ? String(e.over.id) : null;
    if (!sobre || ativo === sobre) return;
    if (idsDasPastas.includes(ativo)) {
      if (!idsDasPastas.includes(sobre)) return;
      const ids = arrayMove(idsDasPastas, idsDasPastas.indexOf(ativo), idsDasPastas.indexOf(sobre));
      arrumar.mutate({ acao: "ordenar", tipo, de: "pastas", ids });
    } else if (idsDasPastas.includes(sobre)) {
      arrumar.mutate({ acao: "organizar", tipo, item_id: ativo, pasta_id: sobre });
    } else {
      const ids = arrayMove(idsDosItens, idsDosItens.indexOf(ativo), idsDosItens.indexOf(sobre));
      arrumar.mutate({ acao: "ordenar", tipo, de: "itens", ids });
    }
  }

  const gravarPasta = () => {
    const nome = nova?.nome.trim();
    if (!nome) return;
    arrumar.mutate(
      nova!.id
        ? { acao: "renomear_pasta", id: nova!.id, nome }
        : { acao: "criar_pasta", tipo, nome, pai_id: pasta },
      { onSuccess: () => setNova(null) },
    );
  };

  return (
    <div>
      {podeArrastar && (
        <div className="flex flex-wrap items-center gap-1 border-b border-border px-4 py-2 text-sm">
          <button type="button" className="min-h-11 font-medium" onClick={() => setAtual(null)}>
            {pasta ? "Todas" : "Pastas"}
          </button>
          {caminhoDaPasta(a!.pastas, pasta).map((p) => (
            <button
              key={p.id}
              type="button"
              className="min-h-11 font-medium"
              onClick={() => setAtual(p.id)}
            >
              <span className="mr-1 text-muted-foreground">/</span>
              {p.nome}
            </button>
          ))}
          <Button
            type="button"
            variant="ghost"
            className="ml-auto h-11"
            onClick={() => setNova({ id: null, nome: "" })}
          >
            <Plus size={16} aria-hidden className="mr-1.5" />
            Nova pasta
          </Button>
        </div>
      )}
      {nova && (
        <form
          className="flex flex-wrap gap-2 border-b border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            gravarPasta();
          }}
        >
          <Input
            autoFocus
            aria-label="Nome da pasta"
            placeholder="Nome da pasta"
            maxLength={80}
            className="h-11 min-w-0 flex-1 text-base"
            value={nova.nome}
            onChange={(e) => setNova({ ...nova, nome: e.target.value })}
          />
          <Button type="submit" className="h-11" disabled={!nova.nome.trim() || arrumar.isPending}>
            Salvar
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => setNova(null)}>
            Cancelar
          </Button>
        </form>
      )}
      <DndContext sensors={sensores} collisionDetection={alvo} onDragEnd={soltar}>
        <ul className="divide-y divide-border">
          <SortableContext items={idsDasPastas} strategy={verticalListSortingStrategy}>
            {!achatada &&
              pastas.map((p) => (
                <Arrastavel key={p.id} id={p.id} nome={p.nome} ligado={podeArrastar} ehPasta>
                  {(alca) => (
                    <div className="flex items-center gap-2 px-2 py-1">
                      {alca}
                      <button
                        type="button"
                        onClick={() => setAtual(p.id)}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <FolderSimple
                          size={24}
                          weight="fill"
                          aria-hidden
                          className="text-primary"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{p.nome}</span>
                          <span className="block text-sm text-muted-foreground">
                            {itensDaPasta(itens, a, p.id).length} dentro
                          </span>
                        </span>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11"
                            aria-label={`Opções da pasta ${p.nome}`}
                          >
                            <DotsThree size={20} aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setNova({ id: p.id, nome: p.nome })}>
                            Renomear
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onSelect={() => arrumar.mutate({ acao: "excluir_pasta", id: p.id })}
                          >
                            Excluir pasta (o conteúdo fica)
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </Arrastavel>
              ))}
          </SortableContext>
          <SortableContext items={idsDosItens} strategy={verticalListSortingStrategy}>
            {visiveis.map((i) => (
              <Arrastavel key={i.id} id={i.id} nome={nomeDoItem(i)} ligado={podeArrastar}>
                {(alca) => children(i, alca)}
              </Arrastavel>
            ))}
          </SortableContext>
        </ul>
      </DndContext>
      {pasta && pastas.length === 0 && visiveis.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">
          Pasta vazia. Arraste um item para cima da pasta, ou use «Organizar» no menu dele.
        </p>
      )}
    </div>
  );
}

function Arrastavel({
  id,
  nome,
  ligado,
  ehPasta = false,
  children,
}: {
  id: string;
  nome: string;
  ligado: boolean;
  ehPasta?: boolean;
  children: (alca: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    isDragging,
    isOver,
    active,
  } = useSortable({ id, disabled: !ligado, data: { pasta: ehPasta } });
  // Um item (não outra pasta) em cima da pasta: acende, para saber onde vai cair.
  const recebendo =
    ehPasta && isOver && !!active && active.id !== id && !active.data.current?.pasta;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        isDragging && "relative z-20 bg-card opacity-80 shadow-lg",
        recebendo && "bg-accent-soft ring-2 ring-primary ring-inset",
      )}
    >
      {children(
        ligado ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Arrastar ${nome}`}
            className="relative z-10 grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground"
          >
            <DotsSixVertical size={20} weight="bold" aria-hidden />
          </button>
        ) : null,
      )}
    </li>
  );
}
