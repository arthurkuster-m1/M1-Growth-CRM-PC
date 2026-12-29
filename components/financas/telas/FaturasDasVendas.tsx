"use client";

import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  NavegadorDeMes,
  Page,
  Segmented,
  Skeleton,
  brl,
} from "@/components/financas/kit";
import { useSearchParams } from "@/components/financas/rota";
import {
  dataDaParcela,
  linhasDeParcelas,
  totaisDasParcelas,
  type LinhaDeParcela,
  type Situacao,
} from "@/lib/financas/clientes";
import { hoje, mesAtual, mesValido, nomeDoMes } from "@/lib/financas/formato";
import { CurrencyDollar, Plus } from "@/lib/ui/icons";
import { pedirNovaVenda, pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";

import { TotaisDaCarteira, quandoDaParcela } from "./clientes/pecas";
import { EditarLancamento } from "./EditarLancamento";
import { GerirParcela } from "./GerirParcela";
import { useCarteiraDeVendas } from "./ParcelaDoLancamento";

/** O que se paga (cartões) ou o que se recebe (vendas): as duas faces das Faturas. */
export function AlternarFaturas({ ver }: { ver: "cartoes" | "vendas" }) {
  const [, setParams] = useSearchParams();
  return (
    <Segmented
      value={ver}
      onChange={(v) => setParams({ ver: v }, { replace: true })}
      options={[
        { value: "cartoes", label: "A pagar (cartões)" },
        { value: "vendas", label: "A receber (vendas)" },
      ]}
    />
  );
}

/** FATURAS › A RECEBER: as parcelas das vendas do mês, para cobrar e dar baixa. */
export function FaturasDasVendas() {
  const [params, setParams] = useSearchParams();
  const mes = mesValido(params.get("mes")) ? params.get("mes")! : mesAtual();
  const consulta = useCarteiraDeVendas();
  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [gerindo, setGerindo] = useState<string | null>(null);

  const linhas = linhasDeParcelas(consulta.data ?? [], hoje());
  // No mês de hoje entram também as vencidas de antes: continuam para receber.
  const doMes = linhas.filter(
    (l) =>
      l.situacao !== "cancelada" &&
      (dataDaParcela(l).startsWith(mes) ||
        (mes === mesAtual() && l.situacao === "vencida" && l.due_on < mes)),
  );
  const mostradas = doMes
    .filter((l) => !situacao || l.situacao === situacao)
    .sort((a, b) => dataDaParcela(a).localeCompare(dataDaParcela(b)));
  const totais = totaisDasParcelas(doMes);
  const aberta = linhas.find((l) => l.id === gerindo) ?? null;
  const novaVenda = (
    <Button variant="secondary" onClick={() => pedirNovaVenda()}>
      <Plus size={16} weight="bold" aria-hidden />
      Nova venda
    </Button>
  );

  return (
    <Page wide>
      <div className="titulo-com-seletor fi-capa">
        <div className="min-w-0">
          <h1 className="t-display">Faturas</h1>
          <p className="t-body-sm">
            O que os clientes pagam em {nomeDoMes(mes)}:{" "}
            {brl(totais.recebido + totais.aReceber + totais.vencido)}
          </p>
        </div>
        <div className="fi-row fi-row--wrap seletores-topo">
          <NavegadorDeMes
            value={mes}
            onChange={(m) => setParams({ ver: "vendas", mes: m }, { replace: true })}
          />
          {novaVenda}
        </div>
      </div>
      <AlternarFaturas ver="vendas" />

      {consulta.isError ? (
        <Card>
          <Badge tone="error">Não foi possível carregar as vendas. Atualize a página.</Badge>
        </Card>
      ) : consulta.isLoading ? (
        <Card className="fi-stack">
          <Skeleton h={48} />
          <Skeleton h={48} />
        </Card>
      ) : doMes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CurrencyDollar size={30} />}
            title={`Nada a receber em ${nomeDoMes(mes)}`}
            action={novaVenda}
          >
            As parcelas das vendas aparecem aqui sozinhas, no mês em que vencem ou foram pagas.
          </EmptyState>
        </Card>
      ) : (
        <>
          <TotaisDaCarteira totais={totais} situacao={situacao} aoEscolher={setSituacao} />
          <ul className="grid gap-2" data-testid="faturas-das-vendas">
            {mostradas.map((l) => (
              <LinhaDaFatura key={l.id} l={l} aoAbrir={() => setGerindo(l.id)} />
            ))}
            {mostradas.length === 0 ? (
              <li className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
                Nenhuma parcela nesta situação. Toque de novo no total para ver todas.
              </li>
            ) : null}
          </ul>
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
          pedirPagamentoDaOportunidade(id);
        }}
      />
    </Page>
  );
}

function LinhaDaFatura({ l, aoAbrir }: { l: LinhaDeParcela; aoAbrir: () => void }) {
  const recebida = l.situacao === "recebida";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card p-3 sm:px-4">
      <button
        type="button"
        onClick={aoAbrir}
        className="grid min-h-11 min-w-0 flex-1 basis-48 content-center text-left"
      >
        <span className="font-semibold break-words">{l.venda.cliente}</span>
        <span className="text-sm break-words text-muted-foreground">
          {l.lancamento?.nota || l.venda.nome}
          {l.posicao ? ` · ${l.posicao}` : ""} · {quandoDaParcela(l)}
        </span>
      </button>
      <strong className="tabular-nums">{brl(l.amount_cents)}</strong>
      {recebida ? (
        <Badge tone="success">Paga</Badge>
      ) : (
        <>
          <Badge tone={l.situacao === "vencida" ? "error" : "warning"}>
            {l.situacao === "vencida" ? "Vencida" : "Prevista"}
          </Badge>
          <Button size="sm" onClick={aoAbrir}>
            Receber
          </Button>
        </>
      )}
    </li>
  );
}
