"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { BotaoDeEscolha, dataBr, reais } from "@/components/crm-simples/pecas";
import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRecarregarOCrmSimples } from "@/hooks/crm/useClientesSimples";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { apiClient } from "@/lib/api/client";
import { parcelasVivas } from "@/lib/crm/venda-simples";
import { PencilSimple, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  nomeDaVenda,
  rotuloDaForma,
  valorPagoDaVenda,
  type ParcelaDaVenda,
  type Venda,
} from "@/lib/vendas";

const igual = (s: string) => s;
const ACAO =
  "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-secondary";

/** O dia que a venda mostra: o do atendimento; sem ele, o do pagamento ou do registro. */
export const diaDaVenda = (v: Venda) =>
  v.expected_close_date ?? v.paid_on ?? v.created_at.slice(0, 10);

/** Os serviços da venda ("Corte de cabelo, Barba"); sem itens, o nome que ela tiver. */
const oQueFoiFeito = (v: Venda) =>
  (v.itens ?? [])
    .map((i) => i.product_name)
    .filter(Boolean)
    .join(", ") ||
  nomeDaVenda(v) ||
  "Venda";

/**
 * O HISTÓRICO: cada venda com o dia, o que foi feito, o valor e as parcelas — e, ali mesmo,
 * receber, editar e apagar. Serve à ficha do cliente e à aba Vendas (`comCliente`).
 */
export function HistoricoDeVendas({
  vendas,
  hoje,
  podeEditar,
  comCliente = false,
}: {
  vendas: Venda[];
  hoje: string;
  podeEditar: boolean;
  comCliente?: boolean;
}) {
  const recarregar = useRecarregarOCrmSimples();
  const membros = useAssignableMembers(true);
  const [editando, setEditando] = useState<Venda | null>(null);
  const [apagando, setApagando] = useState<Venda | null>(null);
  const [recebendo, setRecebendo] = useState<{ venda: Venda; parcela: ParcelaDaVenda } | null>(
    null,
  );
  const [ocupado, setOcupado] = useState(false);

  async function rodar(acao: () => Promise<unknown>, aviso: string) {
    setOcupado(true);
    try {
      await acao();
      toast.success(aviso);
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    } finally {
      await recarregar();
      setOcupado(false);
    }
  }

  async function apagar(venda: Venda) {
    const feito = await rodar(async () => {
      // O servidor não apaga venda com dinheiro recebido: o recebimento é desfeito antes.
      for (const p of parcelasVivas(venda)) {
        if (p.status === "recebida" && p.id) {
          await apiClient.patch(`/api/v1/vendas/parcelas/${p.id}`, { acao: "reabrir" });
        }
      }
      await apiClient.delete(`/api/v1/vendas/${venda.id}`);
    }, "Venda apagada.");
    if (feito) setApagando(null);
  }

  async function receber(forma: string) {
    if (!recebendo?.parcela.id) return;
    const { parcela } = recebendo;
    const feito = await rodar(
      () =>
        apiClient.patch(`/api/v1/vendas/parcelas/${parcela.id}`, {
          acao: "receber",
          paid_on: hoje,
          forma,
        }),
      "Pagamento registrado.",
    );
    if (feito) setRecebendo(null);
  }

  return (
    <>
      <ul className="grid min-w-0 gap-2">
        {vendas.map((v) => {
          const vivas = parcelasVivas(v);
          const pago = valorPagoDaVenda(v);
          const falta = vivas
            .filter((p) => p.status === "prevista")
            .reduce((s, p) => s + p.amount_cents, 0);
          const atendeu = membros.data?.find((m) => m.user_id === v.responsavel_id)?.full_name;
          const detalhes = [
            dataBr(diaDaVenda(v)),
            pago > 0 && v.payment_method ? rotuloDaForma(igual, v.payment_method) : null,
            atendeu ? `com ${atendeu.trim().split(" ")[0]}` : null,
          ].filter(Boolean);
          return (
            <li key={v.id} className="min-w-0 rounded-xl border bg-card p-3">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  {comCliente ? (
                    <Link
                      href={`/app/contacts/${v.contact_id}`}
                      className="text-sm font-semibold break-words hover:underline"
                    >
                      {v.cliente?.nome ?? "Cliente"}
                    </Link>
                  ) : null}
                  <p className={cn("text-sm break-words", !comCliente && "font-semibold")}>
                    {oQueFoiFeito(v)}
                  </p>
                  <p className="text-sm text-muted-foreground">{detalhes.join(" · ")}</p>
                  {v.notes ? (
                    <p className="mt-1 text-sm break-words text-muted-foreground">{v.notes}</p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold tabular-nums">{reais(pago + falta)}</p>
                  <p
                    className={cn(
                      "text-sm font-medium",
                      falta > 0 ? "text-warning-fg" : "text-success-fg",
                    )}
                  >
                    {falta > 0 ? `Falta ${reais(falta)}` : "Pago"}
                  </p>
                </div>
              </div>

              {falta > 0 ? (
                <ul className="mt-2 grid gap-1 border-t pt-2">
                  {vivas
                    .filter((p) => p.status === "prevista")
                    .map((p) => (
                      <li
                        key={p.id ?? p.number}
                        className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span className={cn(p.due_on < hoje && "font-medium text-error-fg")}>
                          {vivas.length > 1 ? `Parcela ${p.number} de ${vivas.length} · ` : ""}
                          {reais(p.amount_cents)} {p.due_on < hoje ? "venceu em" : "para"}{" "}
                          {dataBr(p.due_on)}
                        </span>
                        {podeEditar ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            disabled={ocupado}
                            onClick={() => setRecebendo({ venda: v, parcela: p })}
                          >
                            Recebi
                          </Button>
                        ) : null}
                      </li>
                    ))}
                </ul>
              ) : null}

              {podeEditar ? (
                <div className="mt-1 -mb-1 flex justify-end gap-1">
                  <button type="button" className={ACAO} onClick={() => setEditando(v)}>
                    <PencilSimple size={15} aria-hidden />
                    Editar
                  </button>
                  <button
                    type="button"
                    className={cn(ACAO, "text-error-fg")}
                    onClick={() => setApagando(v)}
                  >
                    <Trash size={15} aria-hidden />
                    Apagar
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {editando ? (
        <RegistrarVenda
          key={editando.id}
          venda={editando}
          cliente={{ id: editando.contact_id, nome: editando.cliente?.nome ?? "Cliente" }}
          hoje={hoje}
          aoFechar={() => setEditando(null)}
        />
      ) : null}

      <Dialog open={recebendo !== null} onOpenChange={(v) => !v && setRecebendo(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Receber {recebendo ? reais(recebendo.parcela.amount_cents) : ""}
            </DialogTitle>
            <DialogDescription>Como a pessoa pagou? Entra com a data de hoje.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            {(["pix", "dinheiro", "cartao_debito", "cartao_credito"] as const).map((f) => (
              <BotaoDeEscolha
                key={f}
                ativo={false}
                className="min-h-12"
                aoClicar={() => (ocupado ? undefined : void receber(f))}
              >
                {rotuloDaForma(igual, f)}
              </BotaoDeEscolha>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={apagando !== null} onOpenChange={(v) => !v && setApagando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar esta venda?</AlertDialogTitle>
            <AlertDialogDescription>
              {apagando
                ? `${oQueFoiFeito(apagando)} de ${dataBr(diaDaVenda(apagando))}, ${reais(apagando.amount_cents)}. Sai do histórico e das Finanças, e não dá para desfazer.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={ocupado}
              onClick={(e) => {
                e.preventDefault();
                if (apagando) void apagar(apagando);
              }}
            >
              Apagar venda
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
