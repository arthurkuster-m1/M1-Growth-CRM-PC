"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Page,
  Segmented,
  Select,
  Skeleton,
  brl,
} from "@/components/financas/kit";
import { Link, useSearchParams } from "@/components/financas/rota";
import { AbrirOportunidade } from "@/components/vendas/AbrirOportunidade";
import { apiClient } from "@/lib/api/client";
import {
  dataDaParcela,
  filtrarParcelas,
  linhasDeParcelas,
  resumoDosClientes,
  totaisDasParcelas,
  type LinhaDeParcela,
  type ResumoDoCliente,
  type Situacao,
  type VendaDaCarteira,
} from "@/lib/financas/clientes";
import { dataBR, hoje, mesCurto, mesValido } from "@/lib/financas/formato";
import { ArrowLeft, CaretRight, UsersThree, Warning } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { EditarLancamento } from "./EditarLancamento";
import { GerirParcela } from "./GerirParcela";

const SITUACOES: Array<{ id: Situacao; plural: string; uma: string; tom: Tom }> = [
  { id: "vencida", plural: "Vencidas", uma: "vencida", tom: "error" },
  { id: "a_receber", plural: "A receber", uma: "prevista", tom: "warning" },
  { id: "recebida", plural: "Recebidas", uma: "recebida", tom: "success" },
  { id: "cancelada", plural: "Canceladas", uma: "cancelada", tom: "neutral" },
];
type Tom = "error" | "warning" | "success" | "neutral";

/** O endereço aceita `?situacao=vencidas` (o link do alerta) e o nome interno. */
const lerSituacao = (v: string | null): Situacao | null =>
  v === "vencidas" ? "vencida" : (SITUACOES.find((s) => s.id === v)?.id ?? null);

/**
 * FINANÇAS › CLIENTES: quem paga, quanto já pagou, o que está previsto e o que venceu. Um cliente
 * aberto mostra as vendas dele com as parcelas, e cada parcela se resolve ali mesmo.
 *
 * Endereço: `?cliente=` (o contato), `?parcela=` (abre no cliente dono dela), `?situacao=`,
 * `?ver=parcelas` e `?mes=AAAA-MM`.
 */
export function Clientes() {
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState("");
  const [gerindo, setGerindo] = useState<string | null>(null);
  const [vendaAberta, setVendaAberta] = useState<string | null>(null);
  const consulta = useQuery({
    queryKey: ["financas", "clientes"],
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: VendaDaCarteira[] } }>("/api/v1/financas/clientes"))
        .data.vendas,
  });
  const linhas = useMemo(() => linhasDeParcelas(consulta.data ?? [], hoje()), [consulta.data]);

  const aberta = linhas.find((l) => l.id === gerindo) ?? null;
  const parcelaPedida = params.get("parcela");
  const cliente =
    params.get("cliente") ?? linhas.find((l) => l.id === parcelaPedida)?.venda.contact_id ?? null;
  const situacao = lerSituacao(params.get("situacao"));
  const mes = mesValido(params.get("mes")) ? params.get("mes") : null;
  const verParcelas = params.get("ver") === "parcelas";
  const mudar = (novos: Record<string, string | null>, replace = true) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(novos)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace });
  };

  // Os totais ignoram a situação escolhida: são eles que a escolhem.
  const doRecorte = filtrarParcelas(linhas, cliente ? { cliente } : { busca, mes });
  const visiveis = filtrarParcelas(doRecorte, { situacao });
  const totais = totaisDasParcelas(doRecorte);
  const meses = [...new Set(linhas.map((l) => dataDaParcela(l).slice(0, 7)))].sort().reverse();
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
            onChange={(v) => mudar({ ver: v === "parcelas" ? v : null })}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Total
              rotulo="Recebido"
              valor={totais.recebido}
              cor="text-success-fg"
              ativo={situacao === "recebida"}
              aoTocar={() => mudar({ situacao: situacao === "recebida" ? null : "recebida" })}
            />
            <Total
              rotulo="A receber, no prazo"
              valor={totais.aReceber}
              ativo={situacao === "a_receber"}
              aoTocar={() => mudar({ situacao: situacao === "a_receber" ? null : "a_receber" })}
            />
            <Total
              rotulo="Vencido"
              valor={totais.vencido}
              cor={totais.vencido > 0 ? "text-error-fg" : undefined}
              ativo={situacao === "vencida"}
              aoTocar={() => mudar({ situacao: situacao === "vencida" ? null : "vencida" })}
            />
          </div>

          {cliente ? null : (
            <Card>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Buscar">
                  <Input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Cliente, venda ou produto"
                  />
                </Field>
                <Field label="Situação">
                  <Select
                    value={situacao ?? ""}
                    onChange={(e) => mudar({ situacao: e.target.value || null })}
                  >
                    <option value="">Todas</option>
                    {SITUACOES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.plural}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Mês">
                  <Select
                    value={mes ?? ""}
                    onChange={(e) => mudar({ mes: e.target.value || null })}
                  >
                    <option value="">Todos os meses</option>
                    {meses.map((m) => (
                      <option key={m} value={m}>
                        {mesCurto(m)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Card>
          )}

          {visiveis.length === 0 ? (
            <Card>
              <EmptyState icon={<UsersThree size={30} />} title="Nada por aqui">
                {cliente && !situacao
                  ? "Este cliente ainda não tem parcelas."
                  : "Nenhuma parcela bate com os filtros escolhidos."}
              </EmptyState>
            </Card>
          ) : cliente ? (
            <VendasDaCarteira
              linhas={visiveis}
              todas={doRecorte}
              destaque={parcelaPedida}
              aoGerir={setGerindo}
              aoAbrirVenda={setVendaAberta}
            />
          ) : verParcelas ? (
            <ul className="fi-list" data-testid="todas-as-parcelas">
              {[...visiveis]
                .sort((a, b) => dataDaParcela(a).localeCompare(dataDaParcela(b)))
                .map((l) => (
                  <Parcela key={l.id} l={l} comCliente aoGerir={() => setGerindo(l.id)} />
                ))}
            </ul>
          ) : (
            <ul className="fi-list" data-testid="clientes-das-financas">
              {resumoDosClientes(visiveis).map((c) => (
                <LinhaDoCliente
                  key={c.contact_id}
                  c={c}
                  aoAbrir={() => mudar({ cliente: c.contact_id, situacao: null }, false)}
                />
              ))}
            </ul>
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

function Total({
  rotulo,
  valor,
  cor,
  ativo,
  aoTocar,
}: {
  rotulo: string;
  valor: number;
  cor?: string;
  ativo: boolean;
  aoTocar: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoTocar}
      title={ativo ? "Mostrar todas" : `Mostrar só: ${rotulo}`}
      className={cn(
        "flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-left sm:grid sm:justify-stretch sm:gap-1",
        ativo ? "border-primary ring-2 ring-primary/30" : "hover:border-border-strong",
      )}
    >
      <span className="text-sm text-muted-foreground">{rotulo}</span>
      <span className={cn("text-xl font-semibold tabular-nums", cor)}>{brl(valor)}</span>
    </button>
  );
}

function LinhaDoCliente({ c, aoAbrir }: { c: ResumoDoCliente; aoAbrir: () => void }) {
  const p = c.proxima;
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={aoAbrir}
        aria-label={`Abrir ${c.nome}`}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
      >
        <span className="grid min-w-0 flex-1 gap-1 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] md:items-center md:gap-3">
          <span className="min-w-0">
            <span className="block text-base font-semibold break-words">{c.nome}</span>
            <span className="block text-sm text-muted-foreground">
              {c.vendas === 0
                ? "Sem venda, só outras entradas"
                : `${c.vendas} ${c.vendas === 1 ? "venda" : "vendas"}`}
              {p
                ? ` · ${p.situacao === "vencida" ? "venceu" : "próxima"} ${dataBR(p.due_on, true)}`
                : " · nada em aberto"}
            </span>
          </span>
          <Quantia rotulo="Recebido" valor={c.recebido} cor="text-success-fg" />
          <Quantia rotulo="A receber" valor={c.aReceber} />
          <Quantia rotulo="Vencido" valor={c.vencido} cor="font-semibold text-error-fg" />
        </span>
        <CaretRight size={16} weight="bold" className="shrink-0 text-text-subtle" aria-hidden />
      </button>
    </li>
  );
}

/** No celular, só as quantias que existem; no computador, sempre as três colunas. */
function Quantia({ rotulo, valor, cor }: { rotulo: string; valor: number; cor?: string }) {
  return (
    <span className={cn("justify-between gap-2 text-sm md:grid", valor > 0 ? "flex" : "hidden")}>
      <span className="text-muted-foreground">{rotulo}</span>
      <span className={cn("tabular-nums", valor > 0 ? cor : "text-text-subtle")}>{brl(valor)}</span>
    </span>
  );
}

/** As vendas de um cliente, cada uma num cartão com as parcelas: as que têm vencida primeiro. */
function VendasDaCarteira({
  linhas,
  todas,
  destaque,
  aoGerir,
  aoAbrirVenda,
}: {
  linhas: LinhaDeParcela[];
  /** Todas as parcelas do cliente: o resumo da venda não muda com o filtro. */
  todas: LinhaDeParcela[];
  destaque: string | null;
  aoGerir: (id: string) => void;
  aoAbrirVenda: (id: string) => void;
}) {
  const grupos = [...new Set(linhas.map((l) => l.venda))].map((venda) => {
    const daVenda = todas.filter((l) => l.venda.id === venda.id);
    return {
      venda,
      parcelas: linhas.filter((l) => l.venda.id === venda.id),
      vivas: daVenda.filter((l) => l.situacao !== "cancelada"),
      ...totaisDasParcelas(daVenda),
    };
  });
  grupos.sort(
    (a, b) => b.vencido - a.vencido || b.aReceber - a.aReceber || b.recebido - a.recebido,
  );
  return (
    <>
      {grupos.map(({ venda, parcelas, vivas, recebido, aReceber, vencido }) => {
        const pagas = vivas.filter((l) => l.situacao === "recebida").length;
        return (
          <Card key={venda.id} flush data-testid="venda-da-carteira">
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <div className="grid min-w-0 flex-1 basis-60 gap-1">
                <h2 className="text-base font-semibold break-words">{venda.nome || "Venda"}</h2>
                <p className="text-sm text-muted-foreground">
                  {tipoDaVenda(venda)}
                  {vivas.length > 0 && !venda.avulsa ? ` · ${pagas} de ${vivas.length} pagas` : ""}
                  {` · recebido ${brl(recebido)}`}
                  {aReceber > 0 ? ` · a receber ${brl(aReceber)}` : ""}
                  {vencido > 0 ? (
                    <span className="font-semibold text-error-fg"> · vencido {brl(vencido)}</span>
                  ) : null}
                </p>
                {venda.nota ? (
                  <p className="text-sm break-words whitespace-pre-line">{venda.nota}</p>
                ) : null}
              </div>
              {venda.avulsa ? null : (
                <Button
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => aoAbrirVenda(venda.id)}
                >
                  Abrir a venda
                </Button>
              )}
            </div>
            <ul>
              {parcelas.map((l) => (
                <Parcela
                  key={l.id}
                  l={l}
                  destaque={l.id === destaque}
                  aoGerir={() => aoGerir(l.id)}
                />
              ))}
            </ul>
          </Card>
        );
      })}
    </>
  );
}

function tipoDaVenda(v: VendaDaCarteira): string {
  if (v.avulsa) return "Lançadas direto nas Finanças";
  if (v.perdida) return "Venda cancelada";
  if (!v.recorrente) return "Venda única";
  if (v.meses) return `Contrato de ${v.meses} ${v.meses === 1 ? "mês" : "meses"}`;
  return v.recorrencia_ativa ? "Mensalidade sem prazo" : "Recorrência encerrada";
}

function Parcela({
  l,
  comCliente,
  destaque,
  aoGerir,
}: {
  l: LinhaDeParcela;
  comCliente?: boolean;
  destaque?: boolean;
  aoGerir: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (destaque) ref.current?.scrollIntoView({ block: "center" });
  }, [destaque]);
  const s = SITUACOES.find((x) => x.id === l.situacao)!;
  const aberta = l.situacao === "vencida" || l.situacao === "a_receber";
  const quando =
    l.situacao === "recebida"
      ? `Recebida em ${dataBR(dataDaParcela(l))}`
      : l.situacao === "vencida"
        ? `Venceu em ${dataBR(l.due_on)}`
        : `${l.situacao === "cancelada" ? "Venceria" : "Vence"} em ${dataBR(l.due_on)}`;
  return (
    <li
      ref={ref}
      className={cn(
        "border-t border-border first:border-t-0",
        destaque && "bg-primary/10",
        l.situacao === "cancelada" && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={aoGerir}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
      >
        <span className="grid min-w-0 flex-1 gap-0.5">
          {comCliente ? (
            <span className="text-base font-semibold break-words">{l.venda.cliente}</span>
          ) : null}
          <span className={cn("text-sm", comCliente ? "text-muted-foreground" : "font-medium")}>
            {quando}
            {l.posicao ? ` · parcela ${l.posicao}` : ""}
          </span>
          {comCliente || l.lancamento?.nota ? (
            <span className="text-sm break-words text-muted-foreground">
              {l.lancamento?.nota || l.venda.nome}
            </span>
          ) : null}
        </span>
        <span className="grid shrink-0 justify-items-end gap-1">
          <span
            className={cn(
              "text-base font-semibold tabular-nums",
              l.situacao === "cancelada" && "line-through",
            )}
          >
            {brl(l.amount_cents)}
          </span>
          <Badge tone={s.tom}>{s.uma}</Badge>
        </span>
        <span
          aria-hidden
          className={cn(
            "hidden min-w-24 rounded-full border px-3 py-1.5 text-center text-sm font-semibold sm:block",
            l.agora ? "border-transparent bg-primary text-primary-foreground" : "bg-card",
          )}
        >
          {aberta && !l.lancamento ? "Receber" : "Ver"}
        </span>
      </button>
    </li>
  );
}
