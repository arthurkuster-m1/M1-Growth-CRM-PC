"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  Button,
  DateField,
  Field,
  Segmented,
  Select,
  Sheet,
  ValorInput,
  brl,
  useToast,
} from "@/components/financas/kit";
import { useTaxasDePagamento } from "@/hooks/financeiro/useTaxasDePagamento";
import { apiClient } from "@/lib/api/client";
import { rotuloDaFormaComTaxas } from "@/lib/financeiro/taxas";
import type { LinhaDeParcela } from "@/lib/financas/clientes";
import { dataBR, hoje } from "@/lib/financas/formato";
import { rotuloDaForma } from "@/lib/vendas";

const FORMAS = ["pix", "cartao_credito", "cartao_debito", "boleto", "transferencia", "dinheiro"];
const mesmo = (s: string) => s;

/** Uma parcela: dar baixa, mudar o combinado, cancelar ou desfazer. Grava na venda. */
export function GerirParcela({
  l,
  aoFechar,
  aoAbrirVenda,
  aoGravar,
  aoAjustar,
}: {
  l: LinhaDeParcela | null;
  aoFechar: () => void;
  aoAbrirVenda: (vendaId: string) => void;
  /** Para as telas cuja lista não se atualiza sozinha. */
  aoGravar?: () => void;
  /** Leva à conta, à categoria e à anotação do lançamento. */
  aoAjustar?: () => void;
}) {
  return (
    <Sheet open={!!l} onClose={aoFechar} title={l?.venda.cliente ?? "Parcela"}>
      {l && (
        <Conteudo
          key={`${l.id}:${l.situacao}`}
          l={l}
          aoFechar={aoFechar}
          aoAbrirVenda={aoAbrirVenda}
          aoGravar={aoGravar}
          aoAjustar={aoAjustar}
        />
      )}
    </Sheet>
  );
}

function Conteudo({
  l,
  aoFechar,
  aoAbrirVenda,
  aoGravar,
  aoAjustar,
}: {
  l: LinhaDeParcela;
  aoFechar: () => void;
  aoAbrirVenda: (vendaId: string) => void;
  aoGravar?: () => void;
  aoAjustar?: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const taxas = useTaxasDePagamento().data ?? [];
  const [acao, setAcao] = useState<"receber" | "mudar">("receber");
  const [valor, setValor] = useState(l.amount_cents);
  const [recebidaEm, setRecebidaEm] = useState(hoje());
  const [vence, setVence] = useState(l.due_on);
  const [forma, setForma] = useState(l.forma ?? l.venda.forma ?? "");
  const [cancelando, setCancelando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gravar(corpo: Record<string, unknown>, feito: string) {
    setOcupado(true);
    setErro(null);
    try {
      await apiClient.patch(`/api/v1/vendas/parcelas/${l.id}`, corpo);
      // A mesma parcela aparece na venda, nos Lançamentos e no aviso da Central.
      await qc.invalidateQueries();
      toast(feito);
      aoGravar?.();
      aoFechar();
    } catch (e) {
      setErro((e as Error).message);
      setOcupado(false);
    }
  }

  const formas = [...new Set([...FORMAS, ...taxas.map((x) => x.forma), forma].filter(Boolean))];
  const nomeDaForma = (f: string) =>
    rotuloDaFormaComTaxas(mesmo, f, taxas) ?? rotuloDaForma(mesmo, f);
  const aberta = l.situacao === "vencida" || l.situacao === "a_receber";
  const semValor = valor <= 0;

  return (
    <div className="fi-stack">
      <p className="t-body t-muted">
        {l.venda.nome}
        {l.posicao ? ` · parcela ${l.posicao}` : ""}
        <br />
        {brl(l.amount_cents)} · {l.due_on < hoje() ? "venceu" : "vence"} em {dataBR(l.due_on)}
        {l.situacao === "recebida"
          ? ` · recebida em ${dataBR(l.paid_on ?? l.due_on)}${forma ? ` (${nomeDaForma(forma)})` : ""}`
          : ""}
      </p>
      {l.venda.nota ? (
        <p className="t-body break-words whitespace-pre-line">{l.venda.nota}</p>
      ) : null}

      {aberta ? (
        <>
          <Segmented
            block
            value={acao}
            onChange={(v) => {
              setAcao(v);
              setErro(null);
            }}
            options={[
              { value: "receber", label: "O cliente pagou" },
              { value: "mudar", label: "Mudar a parcela" },
            ]}
          />
          <Field label={acao === "receber" ? "Valor recebido" : "Valor da parcela"}>
            <ValorInput value={valor} onChange={setValor} />
          </Field>
          {acao === "receber" ? (
            <>
              <Field label="Recebido em">
                <DateField value={recebidaEm} onChange={(e) => setRecebidaEm(e.target.value)} />
              </Field>
              <Field label="Forma de pagamento">
                <Select value={forma} onChange={(e) => setForma(e.target.value)}>
                  <option value="">Escolha…</option>
                  {formas.map((f) => (
                    <option key={f} value={f}>
                      {nomeDaForma(f)}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          ) : (
            <Field label="Vencimento">
              <DateField value={vence} onChange={(e) => setVence(e.target.value)} />
            </Field>
          )}
        </>
      ) : null}

      {erro ? (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      ) : null}

      {aberta && acao === "receber" ? (
        <Button
          block
          disabled={ocupado || semValor || !recebidaEm}
          onClick={() =>
            void gravar(
              {
                acao: "receber",
                amount_cents: valor,
                paid_on: recebidaEm,
                ...(forma ? { forma } : {}),
              },
              "Recebimento registrado",
            )
          }
        >
          Confirmar o recebimento
        </Button>
      ) : null}
      {aberta && acao === "mudar" ? (
        <>
          <Button
            block
            disabled={
              ocupado || semValor || !vence || (valor === l.amount_cents && vence === l.due_on)
            }
            onClick={() =>
              void gravar(
                { acao: "editar", amount_cents: valor, due_on: vence },
                "Parcela alterada",
              )
            }
          >
            Salvar a parcela
          </Button>
          <Button
            block
            variant={cancelando ? "danger" : "ghost"}
            disabled={ocupado}
            onClick={() =>
              cancelando
                ? void gravar({ acao: "cancelar" }, "Parcela cancelada")
                : setCancelando(true)
            }
          >
            {cancelando ? "Confirmar: cancelar esta parcela" : "Cancelar esta parcela"}
          </Button>
        </>
      ) : null}
      {l.situacao === "recebida" || (l.situacao === "cancelada" && !l.venda.perdida) ? (
        <Button
          block
          variant="secondary"
          disabled={ocupado}
          onClick={() => void gravar({ acao: "reabrir" }, "Parcela prevista de novo")}
        >
          {l.situacao === "recebida" ? "Desfazer o recebimento" : "Voltar a prever esta parcela"}
        </Button>
      ) : null}
      <Button block variant="secondary" onClick={() => aoAbrirVenda(l.venda.id)}>
        Editar a venda inteira
      </Button>
      {aoAjustar ? (
        <Button block variant="ghost" onClick={aoAjustar}>
          Ajustar conta e categoria
        </Button>
      ) : null}
    </div>
  );
}
