"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { diaDaVenda, HistoricoDeVendas } from "@/components/crm-simples/HistoricoDeVendas";
import {
  BotaoDeEscolha,
  CLASSE_DO_CARTAO,
  CartaoDeAviso,
  CartaoDeNumero,
  reais,
} from "@/components/crm-simples/pecas";
import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { Button } from "@/components/ui/button";
import { useClientesSimples } from "@/hooks/crm/useClientesSimples";
import { apiClient } from "@/lib/api/client";
import { ehVendaDeVerdade, parcelasVivas, vendasDoMes } from "@/lib/crm/venda-simples";
import { CaretLeft, CaretRight, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import type { Venda } from "@/lib/vendas";

const POR_VEZ = 50;

function mesVizinho(mes: string, passo: number): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + passo, 1)).toISOString().slice(0, 7);
}

const nomeDoMes = (mes: string) =>
  new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** A aba VENDAS do CRM simples: o mês (recebido, a receber) e as vendas dele, uma por linha. */
export function VendasSimples() {
  const base = useClientesSimples();
  const consulta = useQuery({
    queryKey: ["vendas"],
    staleTime: 10_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: Venda[] } }>("/api/v1/vendas")).data.vendas,
  });
  const hoje = base.data?.hoje ?? "";
  const [mesEscolhido, setMes] = useState<string | null>(null);
  const [so, setSo] = useState<"mes" | "devendo">("mes");
  const [quantas, setQuantas] = useState(POR_VEZ);
  const [registrando, setRegistrando] = useState(false);
  const mes = mesEscolhido ?? hoje.slice(0, 7);

  const todas = useMemo(
    () =>
      (consulta.data ?? [])
        .filter(ehVendaDeVerdade)
        .sort((a, b) => diaDaVenda(b).localeCompare(diaDaVenda(a))),
    [consulta.data],
  );
  const numeros = useMemo(() => vendasDoMes(todas, mes, diaDaVenda), [todas, mes]);

  if (consulta.isLoading || base.isLoading)
    return <CartaoDeAviso>Carregando as vendas…</CartaoDeAviso>;
  if (!consulta.data || !base.data) {
    return (
      <CartaoDeAviso>
        <p>Não foi possível carregar as vendas.</p>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => {
            void consulta.refetch();
            void base.refetch();
          }}
        >
          Tentar de novo
        </Button>
      </CartaoDeAviso>
    );
  }
  const devendo = todas.filter((v) => parcelasVivas(v).some((p) => p.status === "prevista"));
  const lista = so === "mes" ? numeros.vendas : devendo;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <section className={cn(CLASSE_DO_CARTAO, "flex flex-wrap items-center gap-2 p-3")}>
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => setMes(mesVizinho(mes, -1))}
            className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-secondary"
          >
            <CaretLeft size={16} aria-hidden />
          </button>
          <h2 className="min-w-0 text-base font-semibold first-letter:uppercase">
            {nomeDoMes(mes)}
          </h2>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setMes(mesVizinho(mes, 1))}
            className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-secondary"
          >
            <CaretRight size={16} aria-hidden />
          </button>
        </div>
        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          onClick={() => setRegistrando(true)}
        >
          <Plus size={14} weight="bold" aria-hidden />
          Registrar venda
        </Button>
      </section>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <CartaoDeNumero rotulo="Recebido" valor={reais(numeros.recebido)} dica="neste mês" />
        <CartaoDeNumero rotulo="A receber" valor={reais(numeros.aReceber)} dica="neste mês" />
        <CartaoDeNumero rotulo="Vendas" valor={String(numeros.vendas.length)} />
        <CartaoDeNumero
          rotulo="Valor médio"
          valor={reais(
            numeros.vendas.length > 0 ? Math.round(numeros.vendido / numeros.vendas.length) : 0,
          )}
          dica="por venda"
        />
      </div>

      <section className={cn(CLASSE_DO_CARTAO, "grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:p-4")}>
        <div className="flex gap-2 overflow-x-auto">
          <BotaoDeEscolha ativo={so === "mes"} aoClicar={() => setSo("mes")}>
            Vendas do mês
          </BotaoDeEscolha>
          <BotaoDeEscolha ativo={so === "devendo"} aoClicar={() => setSo("devendo")}>
            Falta receber <span className="tabular-nums opacity-75">{devendo.length}</span>
          </BotaoDeEscolha>
        </div>
        {lista.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {so === "mes" ? "Nenhuma venda neste mês." : "Ninguém está devendo."}
          </p>
        ) : (
          <HistoricoDeVendas vendas={lista.slice(0, quantas)} hoje={hoje} podeEditar comCliente />
        )}
        {lista.length > quantas ? (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full"
            onClick={() => setQuantas((n) => n + POR_VEZ)}
          >
            Mostrar mais ({lista.length - quantas})
          </Button>
        ) : null}
      </section>

      {registrando ? <RegistrarVenda hoje={hoje} aoFechar={() => setRegistrando(false)} /> : null}
    </div>
  );
}
