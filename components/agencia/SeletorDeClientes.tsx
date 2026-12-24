"use client";

import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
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
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { salvarClientesDaAgencia, salvarOrdemDosClientes } from "@/app/actions/agencia/modoAgencia";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/i18n/useT";
import { Buildings, CaretDown, DotsSixVertical } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export interface OpcaoDeCliente {
  id: string;
  name: string;
  /** A cor do cliente na agência (hex). */
  cor?: string;
}

/** Trava o eixo X: a linha só sobe e desce. */
const somenteVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Uma linha da lista: a alça ⋮⋮ é quem arrasta (o resto continua clicável); o movimento é só vertical. */
function LinhaDoCliente({
  cliente,
  marcado,
  alternar,
  rotuloDaAlca,
}: {
  cliente: OpcaoDeCliente;
  marcado: boolean;
  alternar: () => void;
  rotuloDaAlca: string;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: cliente.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "relative flex min-h-11 items-center gap-1 rounded-lg pr-1 pl-3 hover:bg-secondary",
        marcado && "bg-primary/10",
        isDragging && "z-10 bg-card shadow-lg ring-1 ring-primary/40",
      )}
    >
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5 text-sm">
        <input
          type="checkbox"
          checked={marcado}
          onChange={alternar}
          className="h-4 w-4 shrink-0 accent-primary"
        />
        {cliente.cor ? (
          <TagDoCliente nome={cliente.name} cor={cliente.cor} />
        ) : (
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{cliente.name}</span>
        )}
      </label>
      <button
        type="button"
        ref={setActivatorNodeRef}
        aria-label={rotuloDaAlca}
        className="grid h-11 w-10 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-card active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical size={20} weight="bold" aria-hidden />
      </button>
    </div>
  );
}

/**
 * O seletor de clientes do modo agência, no desenho do seletor de campanhas do CRM: pílula que abre uma
 * lista com busca e caixinhas — um, vários ou todos —, e a ORDEM dos clientes
 * (a ordem vale para todas as telas do modo agência). `selecionados` vazio = todos.
 */
export function SeletorDeClientes({
  clientes,
  selecionados,
  naCapa = false,
}: {
  clientes: readonly OpcaoDeCliente[];
  selecionados: readonly string[];
  /** Sobre a capa colorida da página: vidro claro, com texto branco. */
  naCapa?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [pendente, iniciar] = useTransition();
  const todos = selecionados.length === 0 || selecionados.length === clientes.length;
  const marcados = new Set(todos ? [] : selecionados);

  function gravarSelecao(ids: string[]) {
    iniciar(async () => {
      await salvarClientesDaAgencia(ids.length === clientes.length ? [] : ids);
      router.refresh();
    });
  }
  function alternar(id: string) {
    const prox = new Set(todos ? [] : selecionados);
    if (prox.has(id)) prox.delete(id);
    else prox.add(id);
    gravarSelecao([...prox]);
  }
  const [ordem, setOrdem] = useState<readonly OpcaoDeCliente[]>(clientes);
  const [vistos, setVistos] = useState(clientes);
  if (vistos !== clientes) {
    // a lista nova veio do servidor: vale ela (ajuste durante a renderização, sem efeito)
    setVistos(clientes);
    setOrdem(clientes);
  }
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  function soltou(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const de = ordem.findIndex((c) => c.id === e.active.id);
    const para = ordem.findIndex((c) => c.id === e.over!.id);
    if (de < 0 || para < 0) return;
    const novo = arrayMove([...ordem], de, para);
    setOrdem(novo);
    iniciar(async () => {
      await salvarOrdemDosClientes(novo.map((c) => c.id));
      router.refresh();
    });
  }

  const termo = busca.trim().toLowerCase();
  const rotulo = todos
    ? t("Todos os clientes")
    : selecionados.length === 1
      ? (clientes.find((c) => c.id === selecionados[0])?.name ?? t("1 cliente"))
      : `${selecionados.length} ${t("clientes")}`;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={pendente}
          aria-label={t("Clientes que aparecem")}
          data-testid="seletor-de-clientes"
          className={cn(
            "inline-flex h-11 max-w-full items-center gap-2 rounded-full border bg-secondary/60 px-4 text-sm font-medium transition-colors hover:bg-secondary disabled:opacity-60",
            !todos && "border-primary bg-primary/10",
            naCapa &&
              "border-white/40 bg-white/15 text-white hover:bg-white/25 [&_svg]:text-white/80",
          )}
        >
          <Buildings size={15} aria-hidden className="shrink-0 text-muted-foreground" />
          <span className="max-w-[16rem] truncate">{rotulo}</span>
          <CaretDown
            size={13}
            weight="bold"
            aria-hidden
            className="shrink-0 text-muted-foreground"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(94vw,380px)] overflow-y-auto overscroll-contain p-3"
      >
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("Buscar cliente")}
          className="mb-2 h-10 w-full rounded-xl border bg-card px-3 text-sm outline-hidden focus:border-primary/60"
        />
        <button
          type="button"
          onClick={() => gravarSelecao([])}
          className={cn(
            "mb-1 flex h-10 w-full items-center justify-between rounded-lg px-3 text-left text-sm hover:bg-secondary",
            todos && "bg-secondary font-medium",
          )}
        >
          {t("Todos os clientes")}
          <span className="text-xs text-muted-foreground">{clientes.length}</span>
        </button>
        <DndContext
          sensors={sensores}
          collisionDetection={closestCenter}
          modifiers={[somenteVertical]}
          onDragEnd={soltou}
        >
          <SortableContext items={ordem.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <div className="grid gap-0.5">
              {ordem.map((c) =>
                termo && !c.name.toLowerCase().includes(termo) ? null : (
                  <LinhaDoCliente
                    key={c.id}
                    cliente={c}
                    marcado={marcados.has(c.id)}
                    alternar={() => alternar(c.id)}
                    rotuloDaAlca={`${t("Arrastar")} ${c.name}`}
                  />
                ),
              )}
            </div>
          </SortableContext>
        </DndContext>
      </PopoverContent>
    </Popover>
  );
}
