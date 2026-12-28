"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { diaDaVenda, HistoricoDeVendas } from "@/components/crm-simples/HistoricoDeVendas";
import { CLASSE_DO_CARTAO, CartaoDeNumero, dataBr, reais } from "@/components/crm-simples/pecas";
import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { Button } from "@/components/ui/button";
import { useClienteSimples } from "@/hooks/crm/useClientesSimples";
import { apiClient } from "@/lib/api/client";
import { haQuantoTempo } from "@/lib/crm/clientes-simples";
import { ehVendaDeVerdade } from "@/lib/crm/venda-simples";
import { Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { valorPagoDaVenda, type Venda } from "@/lib/vendas";

/**
 * O CLIENTE no CRM simples: quando veio pela última vez, quantas vezes, quanto já gastou e todo o
 * histórico de pagamentos, com o botão de registrar uma venda nova. Usado na ficha e, em versão
 * estreita (`estreito`), no painel do Inbox.
 */
export function VendasDoClienteSimples({
  contactId,
  nome,
  podeEditar,
  estreito = false,
}: {
  contactId: string;
  nome: string;
  podeEditar: boolean;
  estreito?: boolean;
}) {
  const [registrando, setRegistrando] = useState(false);
  const resumo = useClienteSimples(contactId);
  const consulta = useQuery({
    queryKey: ["vendas-do-cliente", contactId],
    retry: false,
    staleTime: 10_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: Venda[] } }>(`/api/v1/vendas?contato=${contactId}`))
        .data.vendas,
  });
  const cliente = resumo.data?.clientes[0];
  const hoje = resumo.data?.hoje;
  const vendas = (consulta.data ?? [])
    .filter(ehVendaDeVerdade)
    .sort((a, b) => diaDaVenda(b).localeCompare(diaDaVenda(a)));
  const pagas = vendas.filter((v) => valorPagoDaVenda(v) > 0);
  const gasto = pagas.reduce((s, v) => s + valorPagoDaVenda(v), 0);

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <div className={cn("grid grid-cols-2 gap-2", !estreito && "lg:grid-cols-4")}>
        <CartaoDeNumero
          rotulo="Última visita"
          valor={
            !cliente || !hoje
              ? "—"
              : cliente.ultima_visita
                ? haQuantoTempo(cliente.ultima_visita, hoje)
                : "Ainda não veio"
          }
          dica={cliente?.ultima_visita ? dataBr(cliente.ultima_visita) : undefined}
        />
        <CartaoDeNumero rotulo="Visitas" valor={String(cliente?.visitas ?? 0)} />
        <CartaoDeNumero rotulo="Já gastou" valor={reais(gasto)} />
        {cliente && cliente.em_aberto_cents > 0 ? (
          <CartaoDeNumero
            rotulo="Falta pagar"
            valor={reais(cliente.em_aberto_cents)}
            dica={
              cliente.proximo_vencimento
                ? `${hoje && cliente.proximo_vencimento < hoje ? "venceu em" : "até"} ${dataBr(cliente.proximo_vencimento)}`
                : undefined
            }
          />
        ) : (
          <CartaoDeNumero
            rotulo="Gasto médio"
            valor={reais(pagas.length > 0 ? Math.round(gasto / pagas.length) : 0)}
            dica="por venda"
          />
        )}
      </div>

      <section className={cn(CLASSE_DO_CARTAO, "grid gap-3", estreito && "p-3")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Vendas e pagamentos</h2>
          {podeEditar && hoje ? (
            <Button type="button" className="min-h-11" onClick={() => setRegistrando(true)}>
              <Plus size={14} weight="bold" aria-hidden />
              Registrar venda
            </Button>
          ) : null}
        </div>
        {consulta.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : consulta.isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível mostrar as vendas deste cliente.
          </p>
        ) : vendas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma venda registrada ainda.</p>
        ) : hoje ? (
          <HistoricoDeVendas vendas={vendas} hoje={hoje} podeEditar={podeEditar} />
        ) : null}
      </section>

      {registrando && hoje ? (
        <RegistrarVenda
          cliente={{ id: contactId, nome }}
          hoje={hoje}
          aoFechar={() => setRegistrando(false)}
        />
      ) : null}
    </div>
  );
}
