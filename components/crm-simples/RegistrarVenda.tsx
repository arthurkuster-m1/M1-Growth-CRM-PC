"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EscolherItens } from "@/components/crm-simples/EscolherItens";
import {
  CamposDoCliente,
  criarCliente,
  type ClienteEscolhido,
} from "@/components/crm-simples/NovoCliente";
import { BotaoDeEscolha, dataBr, reais, telefoneNaTela } from "@/components/crm-simples/pecas";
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
import { usePodeVerFinancas } from "@/hooks/auth/usePodeVerFinancas";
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
  recebeAgora as entraDinheiroAgora,
  totalDosItens,
  type VendaDoFormulario,
} from "@/lib/crm/venda-simples";
import { gerarParcelas, type Venda } from "@/lib/vendas";
import { MAXIMO_DE_MESES } from "@/lib/vendas-contrato";
import { CheckCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const FORMAS = [
  { id: "pix", nome: "Pix" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "cartao_debito", nome: "Débito" },
  { id: "cartao_credito", nome: "Crédito" },
] as const;

/** O que cada escolha de pagamento faz, dito antes de salvar. */
const EXPLICACAO = {
  pago: "O dinheiro já entrou: a venda vai para o Financeiro como paga.",
  depois: "Fechou, mas ainda vai pagar: entra no Financeiro como prevista, no dia combinado.",
  parcelado: "Cada parcela entra no Financeiro no mês dela.",
  mensal: "Contrato: o cliente paga este valor todo mês.",
} as const;
const PRAZOS = [3, 6, 12] as const;

/** A oportunidade que está virando venda: aproveita o que já se sabe dela. */
const daOportunidade = (
  o: Venda,
  hoje: string,
  modo: VendaDoFormulario["modo"],
): VendaDoFormulario => ({
  ...formularioInicial(undefined, hoje),
  itens: (o.itens ?? []).map((i) => ({
    product_id: i.product_id,
    nome: i.product_name,
    // Interesse sem valor combinado: quem fecha a venda diz quanto foi.
    centavos: i.amount_cents > 0 ? i.amount_cents : null,
    quantidade: i.quantity,
  })),
  modo,
  responsavel: o.responsavel_id ?? "",
});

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
    meses: 6,
    responsavel: venda?.responsavel_id ?? "",
    observacao: venda?.notes ?? "",
  };
}

/**
 * NOVA VENDA, a mesma em todo o app: cliente, o que foi vendido, dia e pagamento, com o "ok" dito em
 * palavras (já pagou, vai pagar, parcelou, paga todo mês). Só grava no botão e vai direto para o
 * Financeiro. No CRM simples também serve para editar (no completo quem edita é o `DialogoDaVenda`).
 * Monte só quando aberto: o formulário nasce de `cliente`, `venda` e `oportunidade`.
 */
export function RegistrarVenda({
  cliente: clienteInicial,
  venda,
  oportunidade,
  modoInicial = "pago",
  hoje,
  aoFechar,
  aoGravar,
}: {
  /** Já escolhido (veio da linha ou da ficha dele). */
  cliente?: ClienteEscolhido;
  venda?: Venda;
  /** A oportunidade aberta (ainda sem parcela) que esta venda fecha. */
  oportunidade?: Venda;
  modoInicial?: VendaDoFormulario["modo"];
  hoje: string;
  aoFechar: () => void;
  aoGravar?: () => void;
}) {
  const user = useUser();
  const qc = useQueryClient();
  const { recursos, tipo } = useModeloDeCrm();
  const completo = tipo === "completo";
  const podeVerFinancas = usePodeVerFinancas();
  const membros = useAssignableMembers(true);
  const recarregar = useRecarregarOCrmSimples();
  const [cliente, setCliente] = useState<ClienteEscolhido | null>(clienteInicial ?? null);
  const [novo, setNovo] = useState<{ nome: string; telefone: string } | null>(null);
  const [form, setForm] = useState<VendaDoFormulario>(() => {
    if (venda) return formularioInicial(venda, hoje);
    const partida = oportunidade
      ? daOportunidade(oportunidade, hoje, modoInicial)
      : { ...formularioInicial(undefined, hoje), modo: modoInicial };
    // No balcão a primeira costuma ser paga na hora; no contrato, quem marca é a pessoa.
    return { ...partida, entradaPaga: !completo };
  });
  /** Gravou: em vez de sumir, a janela confirma e oferece o Financeiro. */
  const [lancada, setLancada] = useState<ClienteEscolhido | null>(null);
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
    ).map((p) =>
      completo ? p.replace("quem atendeu", "quem vendeu").replace("do atendimento", "da venda") : p,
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
        const { notes, ...corpo } = corpoDaVenda(dados, pagamentosDaVenda(dados));
        await apiClient.post("/api/v1/vendas", {
          contact_id: quem.id,
          currency: "BRL",
          ...(oportunidade ? { lead_id: oportunidade.id } : { aproveitar_aberta: true }),
          is_recurring: false,
          recurrence_months: null,
          ...corpo,
          // Sem observação, o comentário que a oportunidade já tinha continua lá.
          ...(notes ? { notes } : {}),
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
      await (completo ? qc.invalidateQueries() : recarregar());
      aoGravar?.();
      if (completo && !venda) {
        setLancada(quem);
        return;
      }
      toast.success(venda ? "Venda atualizada." : `Venda registrada para ${quem.nome}.`);
      aoFechar();
    } catch (e) {
      showApiError(e);
    } finally {
      setSalvando(false);
    }
  }

  const recebeAgora = entraDinheiroAgora(dados);
  const formaDaLista = FORMAS.some((f) => f.id === dados.forma);
  const previa =
    dados.modo === "parcelado" && total > 0 && dados.vencimento
      ? gerarParcelas(total, dados.parcelas, dados.vencimento)
      : [];

  const textoDoBotao = venda
    ? "Salvar"
    : !completo
      ? "Salvar"
      : dados.modo === "pago"
        ? "Lançar como paga"
        : dados.modo === "depois"
          ? "Lançar como prevista"
          : dados.modo === "parcelado"
            ? "Lançar parcelada"
            : "Lançar contrato";
  const opcoes = [
    { id: "pago", nome: "Já pagou" },
    { id: "depois", nome: completo ? "Prevista" : "Paga depois" },
    { id: "parcelado", nome: "Parcelado" },
    ...(completo ? [{ id: "mensal", nome: "Todo mês" } as const] : []),
  ] as const;

  if (lancada) {
    const quando = dados.modo === "pago" ? dados.dia : dados.vencimento;
    return (
      <Dialog open onOpenChange={(v) => (!v ? aoFechar() : undefined)}>
        <DialogContent className="sm:max-w-md" data-testid="venda-lancada">
          <div className="grid justify-items-center gap-3 pt-2 text-center">
            <CheckCircle size={48} weight="fill" className="text-success-fg" aria-hidden />
            <DialogTitle className="text-xl font-semibold">Venda lançada</DialogTitle>
            <DialogDescription className="text-base">
              {lancada.nome} · {reais(total)}
              {dados.modo === "mensal" ? " por mês" : ""}
              <br />
              {dados.modo === "pago"
                ? `Paga em ${dataBr(quando)}`
                : dados.modo === "depois"
                  ? `Prevista para ${dataBr(quando)}`
                  : `${
                      dados.modo === "parcelado"
                        ? `Em ${dados.parcelas} vezes`
                        : dados.meses
                          ? `Contrato de ${dados.meses} meses`
                          : "Contrato sem prazo"
                    }, a partir de ${dataBr(quando)}`}
            </DialogDescription>
          </div>
          <div className="grid gap-2">
            {podeVerFinancas ? (
              <Button asChild className="min-h-12 w-full text-base">
                <Link href={`/app/financas/clientes?cliente=${lancada.id}`} onClick={aoFechar}>
                  Ver no Financeiro
                </Link>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="min-h-12 w-full text-base"
              onClick={aoFechar}
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(v) => (!v ? aoFechar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {venda ? "Editar venda" : completo ? "Nova venda" : "Registrar venda"}
          </DialogTitle>
          <DialogDescription>
            {cliente
              ? `Cliente: ${cliente.nome}`
              : completo
                ? "Quem comprou, o quê e como vai pagar."
                : "Quem veio, o que fez e como pagou."}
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
            <p className="text-sm font-medium">
              {completo ? "Dia da venda" : "Dia do atendimento"}
            </p>
            <CampoDeData
              valor={dados.dia}
              aoMudar={(dia) => mudar({ dia })}
              rotulo={completo ? "Dia da venda" : "Dia do atendimento"}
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
              {recursos.a_prazo || completo ? (
                <div className={cn("grid gap-2", completo ? "grid-cols-2" : "grid-cols-3")}>
                  {opcoes.map((o) => (
                    <BotaoDeEscolha
                      key={o.id}
                      ativo={dados.modo === o.id}
                      aoClicar={() =>
                        mudar({
                          modo: o.id,
                          ...(o.id !== "pago" && (completo || o.id !== "depois")
                            ? { vencimento: dados.vencimento || dados.dia }
                            : {}),
                        })
                      }
                    >
                      {o.nome}
                    </BotaoDeEscolha>
                  ))}
                </div>
              ) : null}
              {completo ? (
                <p className="text-sm text-muted-foreground">{EXPLICACAO[dados.modo]}</p>
              ) : null}

              {dados.modo === "mensal" ? (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
                  <div className="grid gap-1.5 text-sm">
                    <span>Por quantos meses</span>
                    <div className="grid grid-cols-[1fr_1fr_1fr_1.6fr] gap-2">
                      {PRAZOS.map((n) => (
                        <BotaoDeEscolha
                          key={n}
                          ativo={dados.meses === n}
                          aoClicar={() => mudar({ meses: n })}
                        >
                          {n}
                        </BotaoDeEscolha>
                      ))}
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAXIMO_DE_MESES}
                        placeholder="Outro"
                        aria-label="Outra quantidade de meses"
                        value={
                          dados.meses && !PRAZOS.some((n) => n === dados.meses) ? dados.meses : ""
                        }
                        onChange={(e) =>
                          mudar({
                            meses: Math.min(MAXIMO_DE_MESES, Number(e.target.value) || 0) || null,
                          })
                        }
                      />
                    </div>
                    <BotaoDeEscolha ativo={!dados.meses} aoClicar={() => mudar({ meses: null })}>
                      Sem prazo para acabar
                    </BotaoDeEscolha>
                  </div>
                  <div className="grid gap-1.5 text-sm">
                    <span>1ª cobrança em</span>
                    <CampoDeData
                      valor={dados.vencimento}
                      aoMudar={(vencimento) => mudar({ vencimento })}
                      rotulo="Dia da primeira cobrança"
                      limpavel={false}
                      className="min-h-11"
                    />
                  </div>
                  <PrimeiraPaga
                    marcada={dados.entradaPaga}
                    aoMudar={(entradaPaga) => mudar({ entradaPaga })}
                    texto="O primeiro mês já foi pago"
                  />
                  {dados.meses && total > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {dados.meses} × {reais(total)} = {reais(total * dados.meses)}
                    </p>
                  ) : null}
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
                  <PrimeiraPaga
                    marcada={dados.entradaPaga}
                    aoMudar={(entradaPaga) => mudar({ entradaPaga })}
                    texto="A primeira parcela já foi paga"
                  />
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

              {recebeAgora || completo ? (
                <div className="grid gap-2">
                  {completo ? (
                    <p className="text-sm">
                      Forma de pagamento{recebeAgora ? "" : " (se já souber)"}
                    </p>
                  ) : null}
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

          {completo || recursos.quem_atendeu || (membros.isSuccess && !dados.responsavel) ? (
            <div className="grid gap-1.5">
              <p className="text-sm font-medium">{completo ? "Quem vendeu" : "Quem atendeu"}</p>
              <SeletorEmPopup
                rotulo={completo ? "Quem vendeu" : "Quem atendeu"}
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
              placeholder={
                completo ? "Ex.: o que foi combinado" : "Ex.: prefere máquina 2 na lateral"
              }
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
            {salvando
              ? "Salvando…"
              : total > 0
                ? `${textoDoBotao} · ${reais(total)}`
                : textoDoBotao}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PrimeiraPaga({
  marcada,
  aoMudar,
  texto,
}: {
  marcada: boolean;
  aoMudar: (v: boolean) => void;
  texto: string;
}) {
  return (
    <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-5 accent-primary"
        checked={marcada}
        onChange={(e) => aoMudar(e.target.checked)}
      />
      {texto}
    </label>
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
