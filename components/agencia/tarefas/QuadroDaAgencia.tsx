"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useState } from "react";

import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import type { EquipePorCliente, TarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { faixaDaTarefa, ordenar, type ClienteDasTarefas } from "@/lib/agencia/tarefas";
import { BASE_DA_COR } from "@/lib/motor/cores";
import { hojeNoFuso, rotuloDaData } from "@/lib/motor/datas-do-campo";
import { COR_PADRAO_DO_GRUPO } from "@/lib/tarefas/opcoes-de-status";
import { SITUACOES_DA_TAREFA, type SituacaoDaTarefa, type Tarefa } from "@/lib/tarefas/tipos";
import { CalendarBlank } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { mudancaDeGrupo, PRIORIDADES, ROTULO_DO_GRUPO, type ContextoDaAgencia } from "./comum";
import { BotaoDeConcluir } from "./LinhaDaTarefa";

const POR_VEZ = 40;

/** O quadro da agência: uma coluna por situação, com as tarefas de todos os clientes. Arrastar muda a situação. */
export function QuadroDaAgencia({
  tarefas,
  banco,
  equipe,
  contexto,
  aoAbrir,
}: {
  tarefas: readonly Tarefa[];
  banco: TarefasDaAgencia;
  equipe: EquipePorCliente;
  contexto: ContextoDaAgencia;
  aoAbrir: (t: Tarefa) => void;
}) {
  const [arrastando, setArrastando] = useState<string | null>(null);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const ordenadas = ordenar(tarefas);
  const colunas = SITUACOES_DA_TAREFA.filter(
    (s) => s !== "cancelled" || ordenadas.some((t) => t.status === "cancelled"),
  );
  const cartao = (t: Tarefa) => (
    <Cartao
      tarefa={t}
      cliente={contexto.clientes.find((c) => c.id === t.organization_id)}
      responsavel={equipe[t.organization_id]?.find((m) => m.id === t.assigned_to)?.nome}
      banco={banco}
      contexto={contexto}
      aoAbrir={aoAbrir}
    />
  );
  const emMaos = ordenadas.find((t) => t.id === arrastando);

  return (
    <DndContext
      sensors={sensores}
      onDragStart={(e) => setArrastando(String(e.active.id))}
      onDragCancel={() => setArrastando(null)}
      onDragEnd={(e) => {
        setArrastando(null);
        const destino = SITUACOES_DA_TAREFA.find((s) => s === e.over?.id);
        const t = tarefas.find((x) => x.id === e.active.id);
        if (destino && t && t.status !== destino) {
          banco.editar(t, mudancaDeGrupo(destino, banco.opcoesDe(t.organization_id)));
        }
      }}
    >
      <div
        className={cn(
          "flex items-start gap-3 overflow-x-auto pb-2",
          !arrastando && "max-md:snap-x max-md:snap-mandatory",
        )}
      >
        {colunas.map((s) => (
          <Coluna
            key={s}
            situacao={s}
            tarefas={ordenadas.filter((t) => t.status === s)}
            cartao={cartao}
          />
        ))}
      </div>
      <DragOverlay>{emMaos ? cartao(emMaos) : null}</DragOverlay>
    </DndContext>
  );
}

function Coluna({
  situacao,
  tarefas,
  cartao,
}: {
  situacao: SituacaoDaTarefa;
  tarefas: Tarefa[];
  cartao: (t: Tarefa) => React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: situacao });
  const [quantas, setQuantas] = useState(POR_VEZ);
  return (
    <section
      ref={setNodeRef}
      aria-label={ROTULO_DO_GRUPO[situacao]}
      className={cn(
        "flex w-[82vw] shrink-0 snap-start flex-col gap-2 rounded-2xl border bg-card p-3 shadow-sm transition-colors sm:w-80 md:w-auto md:min-w-64 md:flex-1",
        isOver && "border-primary bg-primary/5",
      )}
    >
      <h3 className="flex items-center gap-2 px-1 text-sm font-semibold">
        <span
          aria-hidden
          style={{ backgroundColor: BASE_DA_COR[COR_PADRAO_DO_GRUPO[situacao]] }}
          className="size-2.5 rounded-full"
        />
        {ROTULO_DO_GRUPO[situacao]}
        <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
          {tarefas.length}
        </span>
      </h3>
      {tarefas.length === 0 ? (
        <p className="rounded-xl border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          Nada aqui.
        </p>
      ) : null}
      {tarefas.slice(0, quantas).map((t) => (
        <Arrastavel key={t.id} id={t.id}>
          {cartao(t)}
        </Arrastavel>
      ))}
      {tarefas.length > quantas ? (
        <button
          type="button"
          onClick={() => setQuantas((q) => q + POR_VEZ)}
          className="min-h-11 rounded-xl text-sm font-medium text-primary hover:bg-secondary"
        >
          Mostrar mais {Math.min(POR_VEZ, tarefas.length - quantas)}
        </button>
      ) : null}
    </section>
  );
}

function Arrastavel({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="group"
      aria-roledescription="cartão que se arrasta"
      className={cn("cursor-grab active:cursor-grabbing", isDragging && "opacity-40")}
    >
      {children}
    </div>
  );
}

function Cartao({
  tarefa,
  cliente,
  responsavel,
  banco,
  contexto,
  aoAbrir,
}: {
  tarefa: Tarefa;
  cliente: ClienteDasTarefas | undefined;
  responsavel: string | undefined;
  banco: TarefasDaAgencia;
  contexto: ContextoDaAgencia;
  aoAbrir: (t: Tarefa) => void;
}) {
  const tag = useTagDeIdioma();
  const agora = new Date(contexto.agoraIso);
  const atrasada =
    faixaDaTarefa(tarefa, hojeNoFuso(agora, contexto.fuso), contexto.fuso) === "atrasadas";
  const prioridade = PRIORIDADES.find((p) => p.id === tarefa.priority)!;
  return (
    <article
      style={{ borderLeftColor: cliente?.cor }}
      className="rounded-xl border border-l-4 bg-background p-2 pr-3 shadow-sm"
    >
      <div className="flex items-start">
        <BotaoDeConcluir banco={banco} tarefa={tarefa} />
        <button
          type="button"
          disabled={cliente?.membro === false}
          onClick={() => aoAbrir(tarefa)}
          className="min-h-11 min-w-0 flex-1 py-2 text-left text-sm font-medium enabled:hover:text-primary md:min-h-10"
        >
          <span className="line-clamp-3">{tarefa.title}</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-9 text-xs text-muted-foreground">
        {cliente ? <TagDoCliente nome={cliente.name} cor={cliente.cor} /> : null}
        {tarefa.due_date ? (
          <span
            className={cn(
              "inline-flex items-center gap-1",
              atrasada && "font-semibold text-error-fg",
            )}
          >
            <CalendarBlank size={13} aria-hidden />
            {rotuloDaData(tarefa.due_date, contexto.fuso, tag, agora)}
          </span>
        ) : null}
        {tarefa.priority === "urgent" || tarefa.priority === "high" ? (
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden
              style={{ backgroundColor: BASE_DA_COR[prioridade.cor] }}
              className="size-2 rounded-full"
            />
            {prioridade.rotulo}
          </span>
        ) : null}
        {responsavel ? <span className="ml-auto truncate">{responsavel.split(" ")[0]}</span> : null}
      </div>
    </article>
  );
}
