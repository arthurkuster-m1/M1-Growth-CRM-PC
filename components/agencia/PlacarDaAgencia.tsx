"use client";

import { useState } from "react";
import { toast } from "sonner";

import { setActiveOrg } from "@/app/actions/shell/setActiveOrg";
import { FotoDaEmpresa } from "@/components/empresa/FotoDaEmpresa";
import { Skeleton } from "@/components/ui/skeleton";
import { usePlacarDaAgencia } from "@/hooks/agencia/usePlacarDaAgencia";
import {
  naOrdemDoPlacar,
  type ClienteNoPlacar,
  type LinhaDoPlacar,
  type SemanaDoPlacar,
} from "@/lib/agencia/placar";
import { ArrowRight, Target } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

interface ClienteDoPlacar {
  id: string;
  name: string;
  cor: string;
  logo_url: string | null;
}

const SITUACAO: Record<ClienteNoPlacar["situacao"], readonly [string, string]> = {
  travado: ["Travado", "bg-error-bg text-error-fg"],
  atencao: ["Atenção", "bg-warning-bg text-warning-fg"],
  "no-ritmo": ["No ritmo", "bg-success-bg text-success-fg"],
  "sem-meta": ["Sem meta", "bg-secondary text-foreground"],
};

/** O placar da semana: um cartão por cliente, com quem precisa de ajuda primeiro. */
export function PlacarDaAgencia({ clientes }: { clientes: readonly ClienteDoPlacar[] }) {
  const [semana, setSemana] = useState<SemanaDoPlacar>("atual");
  const placar = usePlacarDaAgencia(semana);
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const lista = naOrdemDoPlacar((placar.data?.clientes ?? []).filter((x) => porId.has(x.id)));
  const falharam = (placar.data?.falharam ?? []).flatMap((id) => porId.get(id)?.name ?? []);
  const quantos = (s: ClienteNoPlacar["situacao"]) => lista.filter((x) => x.situacao === s).length;

  return (
    <section className="grid gap-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base text-muted-foreground" aria-live="polite">
          {placar.data
            ? `${quantos("travado")} travados · ${quantos("atencao")} pedem atenção · ${quantos("no-ritmo")} no ritmo`
            : "Somando a semana de cada cliente…"}
        </p>
        <span
          role="group"
          aria-label="Semana"
          className="grid h-12 w-full grid-cols-2 rounded-xl border bg-secondary p-px sm:w-72"
        >
          {(
            [
              ["atual", "Esta semana"],
              ["passada", "Semana passada"],
            ] as const
          ).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              aria-pressed={semana === id}
              onClick={() => setSemana(id)}
              className={cn(
                "h-full rounded-[calc(var(--radius-xl)-1px)] px-2 text-sm font-semibold",
                semana === id ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
              )}
            >
              {texto}
            </button>
          ))}
        </span>
      </div>

      {placar.isError ? (
        <p role="alert" className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Não foi possível ler o placar agora. Recarregue a página em instantes.
        </p>
      ) : null}
      {falharam.length > 0 ? (
        <p role="alert" className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Não deu para ler agora: {falharam.join(", ")}.
        </p>
      ) : null}
      {placar.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
          {clientes.slice(0, 4).map((c) => (
            <Skeleton key={c.id} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {lista.map((x) => (
          <Cartao key={x.id} x={x} cliente={porId.get(x.id)!} />
        ))}
      </ul>
    </section>
  );
}

function Cartao({ x, cliente }: { x: ClienteNoPlacar; cliente: ClienteDoPlacar }) {
  const [nome, cor] = SITUACAO[x.situacao];
  async function abrirGuia() {
    const r = await setActiveOrg(cliente.id);
    if (r.ok) window.location.assign("/app/guia");
    else toast.error("Não foi possível entrar neste cliente. Seu acesso pode ter mudado.");
  }
  return (
    <li
      style={{ borderTopColor: cliente.cor }}
      className="grid min-w-0 grid-cols-1 content-start gap-4 rounded-2xl border border-t-4 bg-background p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <FotoDaEmpresa nome={cliente.name} logoUrl={cliente.logo_url} cor={cliente.cor} />
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{cliente.name}</h2>
        <span className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-semibold", cor)}>
          {nome}
        </span>
      </div>
      <p className="text-base leading-snug">{x.travou}</p>
      <dl className="grid grid-cols-2 gap-3">
        {x.linhas.map((l) => (
          <Numero key={l.id} l={l} moeda={x.moeda} />
        ))}
      </dl>
      {x.agendados > 0 ? (
        <p className="text-sm text-muted-foreground">
          Agenda: {x.agendados} {x.agendados === 1 ? "marcado" : "marcados"}, {x.compareceram}{" "}
          {x.compareceram === 1 ? "compareceu" : "compareceram"}.
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void abrirGuia()}
        className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left hover:bg-secondary"
      >
        <Target size={22} className="shrink-0 text-primary" aria-hidden />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-base leading-tight font-semibold">
            {x.foco ? `Foco: ${x.foco.titulo}` : "Abrir o Guia"}
          </span>
          <span className="text-sm text-muted-foreground">
            {x.foco
              ? `${x.foco.prontas} de ${x.foco.total} prontas${x.foco.proxima ? `. A seguir: ${x.foco.proxima}` : ""}`
              : "Responda as perguntas iniciais para ter meta e foco."}
          </span>
        </span>
        <ArrowRight size={18} className="shrink-0" aria-hidden />
      </button>
    </li>
  );
}

function Numero({ l, moeda }: { l: LinhaDoPlacar; moeda: string }) {
  const texto = (n: number) =>
    l.id === "gastoCents"
      ? (n / 100).toLocaleString("pt-BR", {
          style: "currency",
          currency: moeda,
          maximumFractionDigits: 0,
        })
      : n.toLocaleString("pt-BR", { maximumFractionDigits: n < 1 ? 1 : 0 });
  const pct = l.meta ? Math.min(100, (100 * l.real) / l.meta) : 0;
  return (
    <div className="grid min-w-0 content-start gap-1 rounded-xl bg-card p-3.5">
      <dt className="text-sm text-muted-foreground">{l.nome}</dt>
      <dd className="text-xl font-bold tabular-nums">{texto(l.real)}</dd>
      <dd className="grid gap-1.5">
        <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-secondary">
          <span
            className={cn(
              "block h-full rounded-full",
              l.id === "gastoCents" || l.ritmo === null || l.ritmo >= 0.9
                ? "bg-primary"
                : l.ritmo >= 0.6
                  ? "bg-warning"
                  : "bg-error",
            )}
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="text-sm text-muted-foreground">
          {l.meta === null ? "Sem meta" : `Meta: ${texto(l.meta)}`}
        </span>
      </dd>
    </div>
  );
}
