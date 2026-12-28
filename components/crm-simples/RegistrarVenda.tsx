"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EscolherItens } from "@/components/crm-simples/EscolherItens";
import {
  CamposDoCliente,
  criarCliente,
  type ClienteEscolhido,
} from "@/components/crm-simples/NovoCliente";
import { BotaoDeEscolha, reais, telefoneNaTela } from "@/components/crm-simples/pecas";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { CampoDeData } from "@/components/motor/CalendarioDePeriodo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { SeletorDaFormaDePagamento } from "@/components/vendas/SeletorDaFormaDePagamento";
import { useUser } from "@/hooks/auth/AuthProvider";
import { useClientesSimples, useRecarregarOCrmSimples } from "@/hooks/crm/useClientesSimples";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { apiClient } from "@/lib/api/client";
import { combinaComABusca } from "@/lib/crm/clientes-simples";
import {
  corpoDaVenda,
  pagamentosDaVenda,
  parcelasAoEditar,
  parcelasVivas,
  problemasDaVenda,
  totalDosItens,
  type VendaDoFormulario,
} from "@/lib/crm/venda-simples";
import { gerarParcelas, type Venda } from "@/lib/vendas";

const FORMAS = [
  { id: "pix", nome: "Pix" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "cartao_debito", nome: "Débito" },
  { id: "cartao_credito", nome: "Crédito" },
] as const;

function formularioInicial(venda: Venda | undefined, hoje: string): VendaDoFormulario {
  const vivas = venda ? parcelasVivas(venda) : [];
  const aberta = vivas.find((p) => p.status === "prevista");
  return {
    itens: (venda?.itens ?? []).map((i) => ({
      product_id: i.product_id,
      nome: i.product_name,
      centavos: i.amount_cents,
      quantidade: i.quantity,
    })),
    dia: venda ? (venda.expected_close_date ?? vivas[0]?.paid_on ?? hoje) : hoje,
    modo: vivas.length > 1 ? "parcelado" : aberta ? "depois" : "pago",
    forma: venda?.payment_method ?? "",
    vencimento: aberta?.due_on ?? "",
    parcelas: Math.max(2, vivas.length),
    entradaPaga: true,
    responsavel: venda?.responsavel_id ?? "",
    observacao: venda?.notes ?? "",
  };
}

/**
 * REGISTRAR (ou editar) UMA VENDA do CRM simples: cliente, o que foi feito, dia e pagamento — a
 * mesma venda do CRM completo por baixo, sem mostrar oportunidade nem funil. Monte só quando
 * aberto: o formulário nasce de `cliente` e `venda`.
 */
export function RegistrarVenda({
  cliente: clienteInicial,
  venda,
  hoje,
  aoFechar,
}: {
  /** Já escolhido (veio da linha ou da ficha dele). */
  cliente?: ClienteEscolhido;
  venda?: Venda;
  hoje: string;
  aoFechar: () => void;
}) {
  const user = useUser();
  const { recursos } = useModeloDeCrm();
  const membros = useAssignableMembers(true);
  const recarregar = useRecarregarOCrmSimples();
  const [cliente, setCliente] = useState<ClienteEscolhido | null>(clienteInicial ?? null);
  const [novo, setNovo] = useState<{ nome: string; telefone: string } | null>(null);
  const [form, setForm] = useState(() => formularioInicial(venda, hoje));
  const [salvando, setSalvando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const mudar = (parte: Partial<VendaDoFormulario>) => setForm((f) => ({ ...f, ...parte }));

  // Quem atendeu nasce preenchido com quem está registrando (se for da equipe).
  const equipe = membros.data ?? [];
  const souDaEquipe = equipe.some((m) => m.user_id === user.id);
  const dados: VendaDoFormulario = {
    ...form,
    responsavel: form.responsavel || (souDaEquipe ? user.id : ""),
  };

  const parcelado = venda ? parcelasVivas(venda).length > 1 || venda.is_recurring : false;
  const total = totalDosItens(dados.itens);
  const problemas = [
    ...(cliente || (novo && novo.nome.trim().length >= 2) ? [] : ["Escolha o cliente."]),
    // Venda já parcelada: o pagamento de cada parcela se mexe na lista, não aqui.
    ...problemasDaVenda(
      parcelado ? { ...dados, modo: "depois", vencimento: dados.vencimento || hoje } : dados,
    ),
  ];

  async function salvar() {
    setTentou(true);
    if (problemas.length > 0 || salvando) return;
    setSalvando(true);
    try {
      let quem = cliente;
      if (!quem && novo) {
        quem = await criarCliente(novo.nome, novo.telefone);
        // Se a venda falhar agora, tentar de novo não cria a pessoa duas vezes.
        setCliente(quem);
        setNovo(null);
      }
      if (!quem) return;
      if (!venda) {
        await apiClient.post("/api/v1/vendas", {
          contact_id: quem.id,
          currency: "BRL",
          aproveitar_aberta: true,
          ...corpoDaVenda(dados, pagamentosDaVenda(dados)),
        });
      } else {
        const { pagamentos, ...corpo } = corpoDaVenda(
          dados,
          parcelado ? parcelasAoEditar(venda, total, hoje) : pagamentosDaVenda(dados),
        );
        const mexeNasParcelas = !parcelado || (!venda.is_recurring && total !== venda.amount_cents);
        await apiClient.patch(`/api/v1/vendas/${venda.id}`, {
          ...corpo,
          ...(mexeNasParcelas ? { pagamentos } : {}),
        });
        // A forma também mora na parcela: trocar na venda troca nela.
        const unica = parcelasVivas(venda)[0];
        if (!parcelado && unica?.id && dados.forma && dados.forma !== venda.payment_method) {
          await apiClient.patch(`/api/v1/vendas/parcelas/${unica.id}`, {
            acao: "forma",
            forma: dados.forma,
          });
        }
      }
      await recarregar();
      toast.success(venda ? "Venda atualizada." : `Venda registrada para ${quem.nome}.`);
      aoFechar();
    } catch (e) {
      showApiError(e);
    } finally {
      setSalvando(false);
    }
  }

  const recebeAgora = dados.modo === "pago" || (dados.modo === "parcelado" && dados.entradaPaga);
  const formaDaLista = FORMAS.some((f) => f.id === dados.forma);
  const previa =
    dados.modo === "parcelado" && total > 0 && dados.vencimento
      ? gerarParcelas(total, dados.parcelas, dados.vencimento)
      : [];

  return (
    <Dialog open onOpenChange={(v) => (!v ? aoFechar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{venda ? "Editar venda" : "Registrar venda"}</DialogTitle>
          <DialogDescription>
            {cliente ? `Cliente: ${cliente.nome}` : "Quem veio, o que fez e como pagou."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          {!cliente ? (
            novo ? (
              <div className="grid gap-3 rounded-xl border border-dashed p-3">
                <CamposDoCliente {...novo} aoMudar={setNovo} />
                <button
                  type="button"
                  onClick={() => setNovo(null)}
                  className="min-h-11 w-fit rounded-xl px-2 text-sm font-medium text-primary hover:bg-secondary"
                >
                  Escolher alguém da lista
                </button>
              </div>
            ) : (
              <BuscarCliente
                aoEscolher={setCliente}
                aoCriar={(nome) => setNovo({ nome, telefone: "" })}
              />
            )
          ) : null}

          <EscolherItens itens={dados.itens} aoMudar={(itens) => mudar({ itens })} />

          <div className="grid gap-1.5">
            <p className="text-sm font-medium">Dia do atendimento</p>
            <CampoDeData
              valor={dados.dia}
              aoMudar={(dia) => mudar({ dia })}
              rotulo="Dia do atendimento"
              max={hoje}
              limpavel={false}
              className="min-h-11"
            />
          </div>

          {parcelado ? (
            <p className="rounded-xl bg-secondary/60 p-3 text-sm text-muted-foreground">
              Esta venda é parcelada. Marque cada parcela como paga na lista de pagamentos do
              cliente.
            </p>
          ) : (
            <div className="grid gap-3">
              <p className="text-sm font-medium">Pagamento</p>
              {recursos.a_prazo ? (
                <div className="grid grid-cols-3 gap-2">
                  <BotaoDeEscolha
                    ativo={dados.modo === "pago"}
                    aoClicar={() => mudar({ modo: "pago" })}
                  >
                    Já pagou
                  </BotaoDeEscolha>
                  <BotaoDeEscolha
                    ativo={dados.modo === "depois"}
                    aoClicar={() => mudar({ modo: "depois" })}
                  >
                    Paga depois
                  </BotaoDeEscolha>
                  <BotaoDeEscolha
                    ativo={dados.modo === "parcelado"}
                    aoClicar={() =>
                      mudar({ modo: "parcelado", vencimento: dados.vencimento || dados.dia })
                    }
                  >
                    Parcelado
                  </BotaoDeEscolha>
                </div>
              ) : null}

              {dados.modo === "parcelado" ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1.5 text-sm">
                    Em quantas vezes
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={2}
                      max={48}
                      value={dados.parcelas || ""}
                      onChange={(e) =>
                        mudar({ parcelas: Math.min(48, Number(e.target.value) || 0) })
                      }
                      onBlur={() => mudar({ parcelas: Math.max(2, dados.parcelas) })}
                    />
                  </label>
                  <div className="grid gap-1.5 text-sm">
                    <span>1ª parcela em</span>
                    <CampoDeData
                      valor={dados.vencimento}
                      aoMudar={(vencimento) => mudar({ vencimento })}
                      rotulo="Dia da primeira parcela"
                      limpavel={false}
                      className="min-h-11"
                    />
                  </div>
                  <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={dados.entradaPaga}
                      onChange={(e) => mudar({ entradaPaga: e.target.checked })}
                    />
                    A primeira parcela já foi paga
                  </label>
                  {previa.length > 0 ? (
                    <p className="col-span-2 text-sm text-muted-foreground">
                      {previa.length} parcelas de {reais(previa[previa.length - 1]!.amount_cents)}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {dados.modo === "depois" ? (
                <div className="grid gap-1.5 text-sm">
                  <span>Vai pagar em</span>
                  <CampoDeData
                    valor={dados.vencimento}
                    aoMudar={(vencimento) => mudar({ vencimento })}
                    rotulo="Dia combinado para pagar"
                    limpavel={false}
                    className="min-h-11"
                  />
                </div>
              ) : null}

              {recebeAgora ? (
                <div className="grid gap-2">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FORMAS.map((f) => (
                      <BotaoDeEscolha
                        key={f.id}
                        ativo={dados.forma === f.id}
                        aoClicar={() => mudar({ forma: f.id })}
                      >
                        {f.nome}
                      </BotaoDeEscolha>
                    ))}
                  </div>
                  <div className="grid gap-1.5 text-sm text-muted-foreground">
                    <span>Outra forma</span>
                    <SeletorDaFormaDePagamento
                      valor={formaDaLista ? "" : dados.forma}
                      aoEscolher={(forma) => mudar({ forma })}
                      className="min-h-11"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {recursos.quem_atendeu || (membros.isSuccess && !dados.responsavel) ? (
            <div className="grid gap-1.5">
              <p className="text-sm font-medium">Quem atendeu</p>
              <SeletorEmPopup
                rotulo="Quem atendeu"
                className="min-h-11 text-base md:text-sm"
                valor={dados.responsavel}
                aoEscolher={(responsavel) => mudar({ responsavel })}
                opcoes={equipe.map((m) => ({
                  id: m.user_id,
                  rotulo: m.full_name?.trim() || "Sem nome",
                }))}
              />
            </div>
          ) : null}

          <label className="grid gap-1.5 text-sm font-medium">
            Observação (opcional)
            <Input
              value={dados.observacao}
              maxLength={2000}
              placeholder="Ex.: prefere máquina 2 na lateral"
              onChange={(e) => mudar({ observacao: e.target.value })}
            />
          </label>

          {tentou && problemas.length > 0 ? (
            <ul
              role="alert"
              className="grid gap-1 rounded-xl bg-error-bg p-3 text-sm text-error-fg"
            >
              {problemas.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : null}
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            disabled={salvando}
            onClick={() => void salvar()}
          >
            {salvando ? "Salvando…" : total > 0 ? `Salvar · ${reais(total)}` : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Acha o cliente digitando; se ele não existe, oferece criar com o que foi digitado. */
function BuscarCliente({
  aoEscolher,
  aoCriar,
}: {
  aoEscolher: (c: ClienteEscolhido) => void;
  aoCriar: (nome: string) => void;
}) {
  const lista = useClientesSimples();
  const [busca, setBusca] = useState("");
  const achados = useMemo(
    () =>
      busca.trim().length < 2
        ? []
        : (lista.data?.clientes ?? []).filter((c) => combinaComABusca(c, busca)).slice(0, 6),
    [busca, lista.data],
  );
  return (
    <div className="grid gap-2">
      <label className="grid gap-1.5 text-sm font-medium">
        Cliente
        <Input
          type="search"
          autoComplete="off"
          placeholder="Digite o nome ou o telefone"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </label>
      {achados.length > 0 ? (
        <ul className="grid gap-1">
          {achados.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => aoEscolher({ id: c.id, nome: c.nome })}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 rounded-xl border bg-card px-3 py-2 text-left text-sm hover:bg-secondary"
              >
                <span className="min-w-0 font-medium break-words">{c.nome}</span>
                {c.telefone ? (
                  <span className="text-muted-foreground">{telefoneNaTela(c.telefone)}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button
        type="button"
        onClick={() => aoCriar(/\d{4}/.test(busca) ? "" : busca.trim())}
        className="min-h-11 w-fit rounded-xl px-2 text-left text-sm font-medium text-primary hover:bg-secondary"
      >
        {busca.trim() && achados.length === 0 && !/\d{4}/.test(busca)
          ? `+ Criar “${busca.trim()}”`
          : "+ Cliente novo"}
      </button>
    </div>
  );
}
