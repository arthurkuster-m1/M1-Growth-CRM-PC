"use client";

import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";

import { IconeDoCanal } from "@/components/conteudo/Pecas";
import { opcaoDe, OPCOES_DE_FORMATO, type PecaResumida } from "@/lib/conteudo/pecas";
import type { DiaPlanejado, ItemDoPlano, Solicitacao } from "@/lib/conteudo/planejamento";
import { ArrowsLeftRight, CheckCircle, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export const nomeDoPedido = (item: Pick<ItemDoPlano, "formato">) =>
  opcaoDe(OPCOES_DE_FORMATO, item.formato)?.rotulo ?? "Qualquer formato";

/** Onde se solta uma peça em cima de uma solicitação. O dia sozinho é a outra área de soltar. */
const SEPARADOR = "|";
export const alvoDaVaga = (dia: string, itemId: string) => `${dia}${SEPARADOR}${itemId}`;
export const ehVaga = (alvo: string) => alvo.includes(SEPARADOR);
export function lerAlvo(alvo: string): { dia: string; itemId: string | null } {
  const [dia, ...resto] = alvo.split(SEPARADOR);
  return { dia: dia!, itemId: resto.length > 0 ? resto.join(SEPARADOR) : null };
}

/** "1 de 2": verde quando o dia tem tudo o que o planejamento pede. */
export function Contador({ solicitacoes }: { solicitacoes: readonly Solicitacao[] }) {
  if (solicitacoes.length === 0) return null;
  const feitas = solicitacoes.filter((s) => s.peca).length;
  const completo = feitas === solicitacoes.length;
  return (
    <span
      title={`${feitas} de ${solicitacoes.length} do planejamento`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
        completo ? "bg-success-bg text-success-fg" : "bg-secondary text-muted-foreground",
      )}
    >
      {completo ? <CheckCircle size={13} weight="fill" aria-hidden className="md:hidden" /> : null}
      {feitas} de {solicitacoes.length}
    </span>
  );
}

/** Uma solicitação sem peça: cinza até alguém escolher uma (ou soltar uma em cima). */
function Vaga({
  dia,
  item,
  linha,
  passou,
  compacta,
  aoEscolher,
}: {
  dia: string;
  item: ItemDoPlano;
  linha: string | undefined;
  passou: boolean;
  compacta: boolean;
  aoEscolher: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: alvoDaVaga(dia, item.id) });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        aoEscolher();
      }}
      className={cn(
        "grid w-full min-w-0 gap-0.5 rounded-lg border border-dashed border-muted-foreground/40 bg-secondary/50 px-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground max-md:min-h-11 max-md:py-2 max-md:text-sm",
        compacta ? "py-1" : "py-2",
        isOver && "border-primary bg-primary/10 text-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-1 font-medium">
        <span className="truncate">{nomeDoPedido(item)}</span>
        {item.canais.slice(0, 4).map((c) => (
          <IconeDoCanal key={c} canal={c} tamanho={13} />
        ))}
      </span>
      {compacta ? null : (
        <>
          {linha ? <span className="truncate">{linha}</span> : null}
          <span className="text-foreground underline underline-offset-2">Escolher peça</span>
          {passou ? <span>Ficou pendente</span> : null}
        </>
      )}
    </button>
  );
}

/** A solicitação atendida: verde, com a peça dentro. */
function Atendida({
  item,
  compacta,
  aoTrocar,
  children,
}: {
  item: ItemDoPlano;
  compacta: boolean;
  aoTrocar: () => void;
  children: ReactNode;
}) {
  if (compacta) {
    return (
      <div className="rounded-lg border-l-4 border-success" title={`Atende: ${nomeDoPedido(item)}`}>
        {children}
      </div>
    );
  }
  return (
    <div className="grid gap-1 rounded-lg border border-success bg-success-bg/60 p-1">
      <div className="flex min-w-0 items-center gap-1 pl-0.5 text-xs leading-tight font-medium text-success-fg max-md:text-sm">
        <CheckCircle size={14} weight="fill" aria-hidden className="shrink-0" />
        <span className="min-w-0 flex-1">{nomeDoPedido(item)}</span>
        <button
          type="button"
          title="Trocar a peça"
          aria-label={`Trocar a peça de ${nomeDoPedido(item)}`}
          onClick={(e) => {
            e.stopPropagation();
            aoTrocar();
          }}
          className="grid h-7 w-5 shrink-0 place-items-center rounded-md hover:bg-card max-md:h-11 max-md:w-11"
        >
          <ArrowsLeftRight size={14} aria-hidden />
        </button>
      </div>
      {children}
    </div>
  );
}

/** O que há num dia: primeiro o que o planejamento pede, depois as peças a mais. */
export function ItensDoDia({
  dia,
  planejado,
  compacta = false,
  limite,
  passou,
  nomeDaLinha,
  chip,
  aoEscolher,
}: {
  dia: string;
  planejado: DiaPlanejado;
  compacta?: boolean;
  limite?: number;
  passou: boolean;
  nomeDaLinha: (id: string) => string | undefined;
  chip: (p: PecaResumida, semFormato?: boolean) => ReactNode;
  aoEscolher: (s: Solicitacao) => void;
}) {
  const tudo = [
    ...planejado.solicitacoes.map((s) =>
      s.peca ? (
        <Atendida key={s.item.id} item={s.item} compacta={compacta} aoTrocar={() => aoEscolher(s)}>
          {chip(s.peca, true)}
        </Atendida>
      ) : (
        <Vaga
          key={s.item.id}
          dia={dia}
          item={s.item}
          linha={s.item.linha_id ? nomeDaLinha(s.item.linha_id) : undefined}
          passou={passou}
          compacta={compacta}
          aoEscolher={() => aoEscolher(s)}
        />
      ),
    ),
    ...planejado.extras.map((p) => chip(p)),
  ];
  return <>{limite === undefined ? tudo : tudo.slice(0, limite)}</>;
}

/** O "+ Adicionar" no fim de um dia: qualquer peça, pedida ou não. */
export function AdicionarNoDia({ rotulo, aoClicar }: { rotulo: string; aoClicar: () => void }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={(e) => {
        e.stopPropagation();
        aoClicar();
      }}
      className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground max-md:min-h-11"
    >
      <Plus size={14} aria-hidden />
      Adicionar
    </button>
  );
}
