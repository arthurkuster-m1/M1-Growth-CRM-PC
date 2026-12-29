"use client";

import { Tag } from "@/components/agenda/CamposDoCompromisso";
import { usePodeVerFinancas } from "@/hooks/auth/usePodeVerFinancas";
import { hoje } from "@/lib/financas/formato";
import { CurrencyDollar, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { ROTULO_DO_STATUS_DA_VENDA, type ParcelaDaVenda, type Venda } from "@/lib/vendas";
import { pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";

const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const A_VISTA = 4;

const situacaoDa = (p: ParcelaDaVenda, dia: string) =>
  p.status === "recebida"
    ? { texto: `Paga${p.paid_on ? ` em ${dataBr(p.paid_on)}` : ""}`, cor: "text-success-fg" }
    : p.due_on < dia
      ? { texto: "Vencida", cor: "text-error-fg" }
      : { texto: "Prevista", cor: "text-warning-fg" };

/**
 * A VENDA dentro da oportunidade: aqui só se vê como ela está. Lançar abre "Nova venda"; mudar e
 * dar baixa é no Financeiro (ou em "Editar a venda", para quem não tem acesso a ele).
 */
export function ResumoDaVenda({
  venda,
  parcelas,
  antesDeAbrir,
  aoMudar,
}: {
  /** Nulo = a oportunidade ainda não foi criada. */
  venda: Venda | null;
  /** As parcelas que valem (sem as canceladas). */
  parcelas: ParcelaDaVenda[];
  /** Grava o que ainda esperava na tela, para a venda nascer com os produtos certos. */
  antesDeAbrir: () => Promise<void>;
  aoMudar: () => void;
}) {
  const podeVerFinancas = usePodeVerFinancas();
  const dia = hoje();
  const abrir = async () => {
    if (!venda) return;
    await antesDeAbrir();
    pedirPagamentoDaOportunidade(venda.id, undefined, aoMudar);
  };
  const fechada = parcelas.length > 0 || venda?.status === "concluida";
  // As que ainda vão acontecer primeiro; sem nenhuma, as últimas pagas.
  const abertas = parcelas.filter((p) => p.status !== "recebida");
  const naTela = (abertas.length > 0 ? abertas : [...parcelas].reverse()).slice(0, A_VISTA);

  return (
    <section
      className="grid gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4"
      data-testid="resumo-da-venda"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Venda</h3>
        {venda && fechada ? (
          <Tag cor={venda.status === "concluida" ? "verde" : "laranja"}>
            {ROTULO_DO_STATUS_DA_VENDA[venda.status]}
          </Tag>
        ) : null}
      </div>
      {fechada ? (
        <ul className="grid gap-1">
          {naTela.map((p) => {
            const s = situacaoDa(p, dia);
            return (
              <li
                key={`${p.number}:${p.due_on}`}
                className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 rounded-xl bg-secondary/50 px-3 py-1.5 text-sm"
              >
                <span className="tabular-nums">
                  {parcelas.length > 1 ? `${p.number}/${parcelas.length} · ` : ""}
                  {dataBr(p.due_on)}
                </span>
                <span className={cn("font-medium", s.cor)}>{s.texto}</span>
                <strong className="tabular-nums">{reais(p.amount_cents)}</strong>
              </li>
            );
          })}
          {parcelas.length > naTela.length ? (
            <li className="px-3 text-sm text-muted-foreground">
              e mais {parcelas.length - naTela.length}
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {venda
            ? "Ainda não fechou. Quando fechar, lance a venda: ela vai direto para o Financeiro, como paga ou prevista."
            : "Salve a oportunidade primeiro. Quando o cliente fechar, é aqui que se lança a venda."}
        </p>
      )}
      {!venda ? null : (
        <div className="grid gap-2 sm:grid-cols-2">
          {fechada && podeVerFinancas ? (
            <a
              href={`/app/financas/clientes?cliente=${venda.contact_id}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <CurrencyDollar size={18} aria-hidden />
              Gerir no Financeiro
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => void abrir()}
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold",
              fechada
                ? "border bg-card hover:bg-secondary"
                : "bg-emerald-600 text-white! hover:bg-emerald-700 sm:col-span-2",
            )}
          >
            {fechada ? (
              <PencilSimple size={18} aria-hidden />
            ) : (
              <CurrencyDollar size={18} aria-hidden />
            )}
            {fechada ? "Editar a venda" : "Fechou! Lançar a venda"}
          </button>
        </div>
      )}
    </section>
  );
}
