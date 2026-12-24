"use client";

import { useEffect } from "react";

import type { ClienteDaAba } from "@/components/agencia/AbasDeCliente";
import { EVENTO_RECARREGAR_CLIENTE } from "@/components/agencia/JanelaDaCampanha";
import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useResumoDaAgencia } from "@/hooks/agencia/useResumoDaAgencia";
import { TIPO_ABRIR_NA_AGENCIA } from "@/lib/agencia/embutido";
import { totalDeCampanhas, type CampanhaNoResumo } from "@/lib/agencia/resumo";
import { CaretRight } from "@/lib/ui/icons";

export const dinheiro = (valor: number, moeda: string) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda }).format(valor);

const diaMes = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

/** As campanhas ativas de todos os clientes, com o que cada uma gastou e trouxe no período dela. */
export function CampanhasDeTodos({ clientes }: { clientes: readonly ClienteDaAba[] }) {
  const { data, isLoading, isError, refetch } = useResumoDaAgencia();
  useEffect(() => {
    const reler = () => void refetch();
    window.addEventListener(EVENTO_RECARREGAR_CLIENTE, reler);
    return () => window.removeEventListener(EVENTO_RECARREGAR_CLIENTE, reler);
  }, [refetch]);

  if (isLoading) {
    return (
      <div className="grid gap-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36 w-full rounded-2xl" />
        ))}
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div role="alert" className="grid justify-items-center gap-3 rounded-2xl border bg-card p-8">
        <p className="text-sm text-muted-foreground">Não consegui ler as campanhas agora.</p>
        <Button variant="outline" className="h-11" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const naTela = clientes.map((c) => ({ c, r: data.find((x) => x.id === c.id) }));
  const com = naTela.filter((x) => (x.r?.campanhas.length ?? 0) > 0);
  const sem = naTela.filter((x) => (x.r?.campanhas.length ?? 0) === 0);

  return (
    <div className="grid gap-3">
      {com.map(({ c, r }) => {
        const total = totalDeCampanhas(r!.campanhas);
        return (
          <section
            key={c.id}
            aria-label={c.name}
            className="overflow-hidden rounded-2xl border bg-card shadow-sm"
          >
            <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b p-4">
              <h2 className="min-w-0 flex-1 basis-48">
                <TagDoCliente nome={c.name} cor={c.cor} grande />
              </h2>
              <dl className="flex flex-wrap gap-x-6 gap-y-1">
                <Numero rotulo="Investido" valor={dinheiro(total.investido, r!.moeda)} />
                <Numero rotulo="Leads" valor={String(total.leads)} />
                <Numero
                  rotulo="Custo por lead"
                  valor={total.cpl === null ? "—" : dinheiro(total.cpl, r!.moeda)}
                />
              </dl>
            </header>
            <ul className="divide-y">
              {r!.campanhas.map((x) => (
                <li key={x.id}>
                  <Linha cliente={c.id} campanha={x} moeda={r!.moeda} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {sem.length > 0 ? (
        <section className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-4 shadow-sm">
          <p className="mr-1 text-sm text-muted-foreground">Sem campanha ativa:</p>
          {sem.map(({ c }) => (
            <TagDoCliente key={c.id} nome={c.name} cor={c.cor} />
          ))}
        </section>
      ) : null}
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-base font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

function Linha({
  cliente,
  campanha,
  moeda,
}: {
  cliente: string;
  campanha: CampanhaNoResumo;
  moeda: string;
}) {
  const { nome, investido, leads, de, ate } = campanha;
  return (
    <button
      type="button"
      onClick={() =>
        // O mesmo pedido que a tabela de um cliente faz: a janela da campanha abre por cima desta tela.
        window.postMessage(
          {
            tipo: TIPO_ABRIR_NA_AGENCIA,
            cliente,
            caminho: `/app/marketing/geracao-de-demanda/campanhas/${campanha.id}`,
          },
          window.location.origin,
        )
      }
      className="flex min-h-14 w-full flex-wrap items-center gap-x-6 gap-y-0.5 px-4 py-2.5 text-left text-sm transition-colors hover:bg-secondary/50"
    >
      <span className="min-w-0 flex-1 basis-56">
        <span className="line-clamp-2 font-medium">{nome || "Campanha sem nome"}</span>
        {de && ate ? (
          <span className="text-xs text-muted-foreground">
            {diaMes(de)} a {diaMes(ate)}
          </span>
        ) : null}
      </span>
      <span className="text-muted-foreground tabular-nums">
        {dinheiro(investido, moeda)} · {leads} {leads === 1 ? "lead" : "leads"}
        {leads > 0 && investido > 0 ? ` · ${dinheiro(investido / leads, moeda)} por lead` : ""}
      </span>
      <CaretRight size={16} aria-hidden className="text-muted-foreground max-sm:hidden" />
    </button>
  );
}
