"use client";

import { ehCtrlEnter } from "../kit/cx";
import { useState } from "react";
import { Link } from "@/components/financas/rota";
import { dataBR, faturaPadrao, hoje } from "@/lib/financas/formato";
import { parcelaDoLancamento } from "@/lib/financas/parcela-da-venda";
import { OpcoesContas, SeletorFatura } from "./comuns";
import { CampoDoCliente } from "./CampoDoCliente";
import { ParcelaDoLancamento } from "./ParcelaDoLancamento";
import { CriarCategoriaSheet } from "./FormCategoria";
import {
  Button,
  Combobox,
  Field,
  DateField,
  Input,
  Segmented,
  Select,
  Sheet,
  ValorInput,
  brl,
} from "@/components/financas/kit";
import {
  ERRO_PAGO_FUTURO,
  atualizarLancamento,
  excluirLancamento,
  useFinancas,
  type Lancamento,
  type StatusLancamento,
} from "@/lib/financas/dados";

/** Edita TUDO de um lançamento: valor, data, categoria, conta, status e nota. Tipo é fixo (para mudar, exclua e lance de novo). */
export function EditarLancamento({
  l,
  onClose,
  onMudou,
}: {
  l: Lancamento | null;
  onClose: () => void;
  onMudou: () => void;
}) {
  // De uma venda: abre a parcela (receber, mudar, cancelar). Conta e categoria ficam a um toque.
  const [ajustando, setAjustando] = useState<string | null>(null);
  const parcela = l ? parcelaDoLancamento(l) : null;
  const fechar = () => {
    setAjustando(null);
    onClose();
  };
  const formulario = (
    <Sheet open={!!l} onClose={fechar} title="Editar lançamento">
      {l && <Formulario key={l.id} l={l} onClose={fechar} onMudou={onMudou} />}
    </Sheet>
  );
  if (!l || !parcela || ajustando === l.id) return formulario;
  return (
    <ParcelaDoLancamento
      key={l.id}
      parcela={parcela}
      aoFechar={fechar}
      aoMudar={onMudou}
      aoAjustar={() => setAjustando(l.id)}
      senao={formulario}
    />
  );
}

function Formulario({
  l,
  onClose,
  onMudou,
}: {
  l: Lancamento;
  onClose: () => void;
  onMudou: () => void;
}) {
  const { contas, categorias } = useFinancas();
  const [valor, setValor] = useState(l.valor_cents);
  const [data, setData] = useState(l.data);
  // Entrada que veio de uma venda (ou cobrança da Meta): valor, data e situação são da origem; aqui só se ajusta conta, categoria e anotação.
  const bloqueado = l.origem === "venda" || l.origem === "meta";
  const parcela = parcelaDoLancamento(l);
  const [status, setStatus] = useState<StatusLancamento>(l.status);
  const [nota, setNota] = useState(l.nota ?? "");
  const [cat, setCat] = useState(l.category_id);
  const [conta, setConta] = useState(l.account_id ?? "");
  const [destino, setDestino] = useState(l.account_destino_id ?? "");
  const [fatura, setFatura] = useState<string | null>(
    l.fatura_mes ? l.fatura_mes.slice(0, 7) : null,
  );
  const [clienteId, setClienteId] = useState(l.contact_id ?? null);
  const [criandoCat, setCriandoCat] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmaExcluir, setConfirmaExcluir] = useState(false);

  const transf = l.tipo === "transferencia";
  const cats = categorias.filter((c) => c.tipo === l.tipo && (c.ativa || c.id === l.category_id));
  const contasUteis = contas.filter((c) => c.tipo !== "bem" && (c.ativa || c.id === l.account_id));
  const contaSel = contas.find((c) => c.id === conta);
  const ehCartao = !transf && contaSel?.tipo === "cartao";

  async function executar(fn: () => Promise<unknown>) {
    setOcupado(true);
    setErro(null);
    try {
      await fn();
      onMudou();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  function salvar() {
    if (valor <= 0) return setErro("Informe um valor maior que zero.");
    if (status === "pago" && data > hoje()) return setErro(ERRO_PAGO_FUTURO);
    if (!transf && !cat) return setErro("Escolha a categoria.");
    if (transf && (!conta || !destino || conta === destino))
      return setErro("Escolha duas contas diferentes.");
    if (bloqueado) {
      return void executar(() =>
        atualizarLancamento(l.id, {
          nota: nota.trim() || null,
          category_id: cat,
          account_id: conta,
        }),
      );
    }
    void executar(() =>
      atualizarLancamento(l.id, {
        valor_cents: valor,
        data,
        status,
        nota: nota.trim() || null,
        ...(clienteId !== (l.contact_id ?? null) ? { contact_id: clienteId } : {}),
        ...(transf
          ? { account_id: conta, account_destino_id: destino }
          : {
              category_id: cat,
              account_id: conta,
              fatura_mes:
                ehCartao && contaSel
                  ? `${fatura ?? faturaPadrao(data, contaSel.dia_fechamento, contaSel.dia_vencimento)}-01`
                  : null,
            }),
      }),
    );
  }

  // Ctrl+Enter salva e fecha (o Enter puro fica para escolher a opção nas listas de categoria e de contas)
  const aoTeclar = (e: React.KeyboardEvent) => {
    if (!ehCtrlEnter(e) || ocupado) return;
    e.preventDefault();
    salvar();
  };
  return (
    <div style={{ display: "contents" }} onKeyDown={aoTeclar}>
      <p className="t-body-sm t-muted" style={{ marginTop: -8 }}>
        {l.tipo === "entrada" ? "Entrada" : l.tipo === "saida" ? "Saída" : "Transferência"} · era{" "}
        {brl(l.valor_cents)}
      </p>
      {bloqueado ? (
        <p className="t-body-sm" data-testid="origem-bloqueada" style={{ margin: 0 }}>
          {l.origem === "venda"
            ? "Entrada vinda de uma venda: o valor, a data e a situação seguem a parcela da venda (altere lá). Aqui você ajusta a conta, a categoria e a anotação."
            : "Cobrança vinda da Meta: o valor, a data e a situação seguem a cobrança. Aqui você ajusta a categoria e a anotação."}
          <br />
          <b>{brl(l.valor_cents)}</b> · {dataBR(l.data)} ·{" "}
          {l.status === "pago" ? "pago" : l.status === "pendente" ? "previsto" : "cancelado"}
          {parcela ? (
            <>
              <br />
              <Link
                className="inline-flex min-h-11 items-center font-semibold underline"
                to={`/financas/clientes?parcela=${parcela}`}
              >
                Ver as parcelas deste cliente
              </Link>
            </>
          ) : null}
        </p>
      ) : (
        <>
          <Field label="Valor">
            <ValorInput value={valor} onChange={setValor} />
          </Field>
          <Segmented
            block
            value={status}
            onChange={(s) => {
              setStatus(s);
              if (s === "pago" && data > hoje()) setData(hoje());
            }}
            options={[
              { value: "pendente", label: "Previsto" },
              { value: "pago", label: "Pago" },
              { value: "cancelado", label: "Cancelado" },
            ]}
          />
          <Field label="Data">
            <DateField value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </>
      )}
      {!transf && (
        <Field label="Categoria">
          <Combobox
            value={cat ?? ""}
            onChange={(e) => setCat(e.target.value || null)}
            opcoes={cats.map((c) => ({ value: c.id, label: c.nome, sub: c.grupo ?? undefined }))}
            placeholder="Buscar categoria…"
            vazio="Nenhuma categoria com esse nome"
            onCriar={setCriandoCat}
            rotuloCriar="Criar categoria"
          />
        </Field>
      )}
      {l.tipo === "entrada" && !bloqueado && (
        <CampoDoCliente valor={clienteId} aoMudar={setClienteId} />
      )}
      <Field label={transf ? "De" : "Conta"}>
        <Select
          value={conta}
          onChange={(e) => {
            setConta(e.target.value);
            setFatura(null);
          }}
        >
          <OpcoesContas contas={contasUteis} />
        </Select>
      </Field>
      {ehCartao && contaSel && (
        <SeletorFatura cartao={contaSel} data={data} valor={fatura} onChange={setFatura} />
      )}
      {transf && (
        <Field label="Para">
          <Select value={destino} onChange={(e) => setDestino(e.target.value)}>
            <OpcoesContas contas={contasUteis} />
          </Select>
        </Field>
      )}
      <Field label="Anotação">
        <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que foi?" />
      </Field>
      {erro && (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      )}
      <Button size="lg" block loading={ocupado} onClick={salvar}>
        Salvar
      </Button>
      {!bloqueado && (
        <div className="fi-row fi-row--between">
          {status !== "cancelado" ? (
            <Button
              variant="ghost"
              disabled={ocupado}
              onClick={() =>
                void executar(() => atualizarLancamento(l.id, { status: "cancelado" }))
              }
            >
              Cancelar lançamento
            </Button>
          ) : (
            <span />
          )}
          {confirmaExcluir ? (
            <Button
              variant="danger"
              disabled={ocupado}
              onClick={() => void executar(() => excluirLancamento(l.id))}
            >
              Confirmar exclusão
            </Button>
          ) : (
            <Button variant="ghost" disabled={ocupado} onClick={() => setConfirmaExcluir(true)}>
              Excluir
            </Button>
          )}
        </div>
      )}
      <CriarCategoriaSheet
        aberto={criandoCat !== null}
        nome={criandoCat ?? ""}
        tipo={l.tipo === "entrada" ? "entrada" : "saida"}
        onClose={() => setCriandoCat(null)}
        onCriada={(c) => setCat(c.id)}
      />
    </div>
  );
}
