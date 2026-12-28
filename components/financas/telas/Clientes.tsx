"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Page,
  Segmented,
  Skeleton,
} from "@/components/financas/kit";
import { Link, useSearchParams } from "@/components/financas/rota";
import { AbrirOportunidade } from "@/components/vendas/AbrirOportunidade";
import { apiClient } from "@/lib/api/client";
import { linhasDeParcelas, type Situacao, type VendaDaCarteira } from "@/lib/financas/clientes";
import { hoje, mesCurto, mesValido } from "@/lib/financas/formato";
import { ArrowLeft, UsersThree, Warning } from "@/lib/ui/icons";

import { SITUACOES } from "./clientes/pecas";
import { TabelaDeClientes } from "./clientes/TabelaDeClientes";
import { TabelaDeParcelas } from "./clientes/TabelaDeParcelas";
import { EditarLancamento } from "./EditarLancamento";
import { GerirParcela } from "./GerirParcela";

/** O endereço aceita `?situacao=vencidas` (o link do alerta) e o nome interno. */
const lerSituacao = (v: string | null): Situacao | null =>
  v === "vencidas" ? "vencida" : (SITUACOES.find((s) => s.id === v)?.id ?? null);

/**
 * FINANÇAS › CLIENTES: quem paga, quanto já pagou, o que está previsto e o que venceu, numa tabela
 * estilo Notion. Cada cliente é um item que se abre e mostra as vendas e as parcelas dele, e cada
 * parcela se resolve ali mesmo.
 *
 * Endereço: `?cliente=` (o contato), `?parcela=` (abre no cliente dono dela), `?situacao=`,
 * `?ver=parcelas`, `?mes=AAAA-MM` e `?v=` (a aba da tabela).
 */
export function Clientes() {
  const [params, setParams] = useSearchParams();
  const [gerindo, setGerindo] = useState<string | null>(null);
  const [vendaAberta, setVendaAberta] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: ["financas", "clientes"],
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: VendaDaCarteira[] } }>("/api/v1/financas/clientes"))
        .data.vendas,
  });
  const dia = hoje();
  const linhas = useMemo(() => linhasDeParcelas(consulta.data ?? [], dia), [consulta.data, dia]);

  const aberta = linhas.find((l) => l.id === gerindo) ?? null;
  const parcelaPedida = params.get("parcela");
  const cliente =
    params.get("cliente") ?? linhas.find((l) => l.id === parcelaPedida)?.venda.contact_id ?? null;
  const situacao = lerSituacao(params.get("situacao"));
  const mes = mesValido(params.get("mes")) ? params.get("mes") : null;
  const recorte = mes ? { meses: [mes] } : null;
  const verParcelas = params.get("ver") === "parcelas";
  const mudar = (novos: Record<string, string | null>, replace = true) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(novos)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace });
  };

  const nome = cliente
    ? (linhas.find((l) => l.venda.contact_id === cliente)?.venda.cliente ?? "Cliente")
    : null;

  return (
    <Page wide>
      <div className="titulo-com-seletor fi-capa">
        <div className="min-w-0">
          <h1 className="t-display break-words">{nome ?? "Clientes"}</h1>
          <p className="t-body-sm">
            {cliente
              ? "As vendas e as parcelas deste cliente"
              : "As parcelas das vendas e as outras entradas, previstas e pagas, de cada cliente"}
          </p>
        </div>
        {cliente ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setParams({}, { replace: false })}
            >
              <ArrowLeft size={16} weight="bold" aria-hidden />
              Todos os clientes
            </Button>
            <Link
              className="fi-btn fi-btn--secondary flex-1"
              to={`/financas/lancar?tipo=entrada&cliente=${cliente}`}
            >
              Lançar entrada
            </Link>
            <Link className="fi-btn fi-btn--secondary flex-1" to={`/app/contacts/${cliente}`}>
              Abrir a ficha
            </Link>
          </div>
        ) : (
          <Segmented
            value={verParcelas ? "parcelas" : "clientes"}
            onChange={(v) => mudar({ ver: v === "parcelas" ? v : null, v: null })}
            options={[
              { value: "clientes", label: "Por cliente" },
              { value: "parcelas", label: "Todas as parcelas" },
            ]}
          />
        )}
      </div>

      {consulta.isError ? (
        <Card>
          <Badge tone="error">
            <Warning size={14} />
            Não foi possível carregar os clientes. Atualize a página para tentar de novo.
          </Badge>
        </Card>
      ) : consulta.isLoading ? (
        <Card className="fi-stack">
          <Skeleton h={64} />
          <Skeleton h={64} />
          <Skeleton h={64} />
        </Card>
      ) : linhas.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersThree size={30} />}
            title="Nenhuma parcela ainda"
            action={
              <Link className="fi-btn fi-btn--primary fi-btn--sm" to="/app/clientes?visao=vendas">
                Ir para Vendas
              </Link>
            }
          >
            Registre a venda no CRM com as parcelas (ou um contrato com prazo) e elas aparecem aqui
            sozinhas. Uma entrada lançada nas Finanças também aparece, se tiver o cliente escolhido.
          </EmptyState>
        </Card>
      ) : (
        <>
          {mes && !cliente ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-2">
              <span className="text-sm">
                Só o que entrou ou vence em <strong>{mesCurto(mes)}</strong>
              </span>
              <Button variant="ghost" onClick={() => mudar({ mes: null })}>
                Ver todos os meses
              </Button>
            </div>
          ) : null}
          {verParcelas && !cliente ? (
            <TabelaDeParcelas
              linhas={linhas}
              hoje={dia}
              recorteDoEndereco={recorte}
              situacao={situacao}
              aoMudarSituacao={(s) => mudar({ situacao: s })}
              aoGerir={setGerindo}
            />
          ) : (
            <TabelaDeClientes
              // Entrar num cliente (ou sair dele) recomeça com a busca e as linhas abertas limpas.
              key={cliente ?? "todos"}
              linhas={linhas}
              hoje={dia}
              cliente={cliente}
              recorteDoEndereco={cliente ? null : recorte}
              situacao={situacao}
              parcelaEmDestaque={parcelaPedida}
              aoMudarSituacao={(s) => mudar({ situacao: s })}
              aoGerir={setGerindo}
              aoAbrirVenda={setVendaAberta}
            />
          )}
        </>
      )}

      <EditarLancamento
        l={aberta?.lancamento ?? null}
        onClose={() => setGerindo(null)}
        onMudou={() => void consulta.refetch()}
      />
      <GerirParcela
        l={aberta?.lancamento ? null : aberta}
        aoFechar={() => setGerindo(null)}
        aoAbrirVenda={(id) => {
          setGerindo(null);
          setVendaAberta(id);
        }}
      />
      {vendaAberta ? (
        <AbrirOportunidade leadId={vendaAberta} aoFechar={() => setVendaAberta(null)} />
      ) : null}
    </Page>
  );
}
