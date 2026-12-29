"use client";

import { SeletorDeHora } from "@/components/motor/SeletorDeHora";
import { CampoDeData } from "@/components/motor/CalendarioDePeriodo";
import { TituloDaOportunidade } from "@/components/vendas/TituloDaOportunidade";
import { OrigemEmCascata, type ValorDaOrigem } from "@/components/contacts/ficha/OrigemEmCascata";
import { corpoDaOrigem, valorDaOrigemDoCard } from "@/components/contacts/ficha/origem-do-card";
import type { DadosDoLead } from "@/components/leads/FichaDoLead";
import type { CampanhaOpcao } from "@/lib/marketing/origem-opcoes";
import { CustomFieldsEditor, type CustomFieldDef } from "@/components/contacts/CustomFieldsEditor";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { ehComprouSemPagamento, pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";
import { useT } from "@/hooks/i18n/useT";
import { cn } from "@/lib/utils";
import { MAXIMO_DE_MESES, parcelasDoContrato } from "@/lib/vendas-contrato";
import { somarMesesNaData } from "@/lib/vendas-recorrentes";
import { PrazoDoContrato } from "@/components/vendas/PrazoDoContrato";
import { useCatalogoDeProdutos } from "@/hooks/vendas/useCatalogoDeProdutos";
import { centavosDaMoeda, textoDaMoeda } from "@/lib/moeda-digitada";
import { Field, Input, Segmented, Switch, Textarea, ValorInput } from "@/components/financas/kit";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { usePodeVerFinancas } from "@/hooks/auth/usePodeVerFinancas";
import { ComentarioRapido } from "@/components/clientes/ComentarioRapido";
import { ResumoDaVenda } from "@/components/vendas/ResumoDaVenda";
import { parcelasVivas } from "@/lib/crm/venda-simples";
import { SeletorDaFormaDePagamento } from "@/components/vendas/SeletorDaFormaDePagamento";
import { useTaxasDePagamento } from "@/hooks/financeiro/useTaxasDePagamento";
import { taxaDoRecebimento } from "@/lib/financeiro/taxas";
import { CirculoDeRecebida } from "@/components/vendas/CirculoDeRecebida";
import { Bell, Plus, Trash } from "@/lib/ui/icons";
import { ConfirmarDataDaProximaAcao } from "@/components/clientes/ConfirmarDataDaProximaAcao";
import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { MenuDeOpcoes, Tag } from "@/components/agenda/CamposDoCompromisso";
import {
  ClienteDaOportunidade,
  CompromissosDaOportunidade,
  ScoreDaOportunidade,
  AtividadeDaOportunidade,
  TagsDoCliente,
  TarefasDaOportunidade,
} from "@/components/vendas/BlocosDaOportunidade";
import { Funnel } from "@/lib/ui/icons";
import { RegistrarAcaoEmMassaDialog } from "@/components/clientes/RegistrarAcaoEmMassaDialog";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LoseLeadDialog } from "@/components/kanban/LoseLeadDialog";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import { AnotacoesDoLead } from "@/components/contacts/ficha/AnotacoesDoLead";
import { corDaEtapa as corDaEtapaDoFunil, hexDaCor } from "@/lib/funil/cores-da-etapa";
import { faltaParaPagar, mensagemDaFalta } from "@/lib/vendas-pagamento";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import {
  type StatusDaVenda,
  nomeDaVenda,
  ajustarParcelasAoTotal,
  gerarParcelas,
  redistribuirAposEditar,
  type FormaDePagamento,
  type ParcelaDaVenda,
  type Venda,
} from "@/lib/vendas";

const CAMPO =
  "h-10 w-full rounded-xl border bg-card px-3 text-sm outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

export interface ClienteOpcao {
  contact_id: string;
  nome: string;
  telefone: string | null;
}

export interface DadosDaVenda {
  id?: string;
  contact_id: string;
  // Status, itens e pagamento só vão de quem os mudou: a oportunidade não mexe no dinheiro.
  status?: "interesse" | "comprometida" | "concluida" | "recorrencia_ativa" | "cancelada";
  itens?: Array<{ product_id: string; quantity: number; amount_cents: number }>;
  pagamentos?: Array<{
    number: number;
    due_on: string;
    paid_on: string | null;
    amount_cents: number;
    status: "prevista" | "recebida";
  }>;
  payment_method?: string;
  is_recurring?: boolean;
  recurrence_active?: boolean;
  reference?: string;
  notes?: string;
  /** Previsão de fechamento e descrição: campos da venda (o card do funil). */
  expected_close_date?: string | null;
  description?: string;
  /** O nome dado à venda (vazio = os produtos juntados). */
  name?: string;
  /** Assinatura: quantos meses de parcelas previstas o sistema mantém à frente (1 a 12). */
  recurrence_ahead?: number;
  /** Contrato com prazo: o total de meses (null = sem prazo). */
  recurrence_months?: number | null;
  /** Quem da equipe é o responsável pela venda (só vem quando mudou). */
  responsavel_id?: string | null;
  /** Oportunidade nova: o funil em que ela entra. */
  pipeline_id?: string;
}

const hoje = () => new Date().toISOString().slice(0, 10);
const centavos = (texto: string) => centavosDaMoeda(texto) ?? 0;
const textoDe = (cents: number) => textoDaMoeda(cents);
/** O valor da venda como ela abre no formulário: a soma dos produtos ou, sem eles, o dela. */
const somaDosItens = (v: Venda | null | undefined) =>
  v?.itens && v.itens.length > 0
    ? v.itens.reduce((s, i) => s + i.amount_cents, 0)
    : (v?.amount_cents ?? 0);
const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const BARRAS = {
  blue: "border-l-blue-500",
  purple: "border-l-purple-500",
  orange: "border-l-orange-500",
  green: "border-l-green-500",
  yellow: "border-l-yellow-500",
  gray: "border-l-gray-400",
  pink: "border-l-pink-500",
} as const;

/** Os blocos da oportunidade, já ligados ao mesmo formulário (e à mesma gravação automática). */
export interface PartesDaOportunidade {
  titulo: ReactNode;
  funil: string | null;
  etapa: ReactNode;
  score: ReactNode;
  motivoDaPerda: ReactNode;
  responsavel: ReactNode;
  proximoPasso: ReactNode;
  compromissos: ReactNode;
  previsao: ReactNode;
  lembrete: ReactNode;
  comentarios: ReactNode;
  produtos: ReactNode;
  /** Como está a venda, com os botões de lançar e de editar (o dinheiro se gere no Financeiro). */
  venda: ReactNode;
  numeros: ReactNode;
  origem: ReactNode;
  camposDoFunil: ReactNode;
  datas: ReactNode;
  /** O que falta para gravar o pagamento e os erros. */
  avisos: ReactNode;
  /** "Salvando…", "Salvo automaticamente"… */
  situacao: ReactNode;
  /** Grava já o que ainda esperava a pausa da digitação. */
  gravarPendente: () => Promise<void>;
  marcarPerdida: () => void;
  apagar: () => void;
}

export function Fase({
  titulo,
  cor: _cor,
  acao,
  children,
}: {
  titulo: string;
  cor: keyof typeof BARRAS;
  /** Um botão no canto direito do título (ex.: "Registro de ação"). */
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border border-border bg-card/50 p-3 sm:p-4">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

const agoraEmMs = () => Date.now();

/**
 * A OPORTUNIDADE e, em `modo="venda"`, a EDIÇÃO DA VENDA (produtos, forma de pagamento e parcelas).
 *
 * O dinheiro só se muda em `modo="venda"`, e só no botão Salvar. Na oportunidade ele aparece num
 * resumo (`ResumoDaVenda`): lançar é na "Nova venda" (`RegistrarVenda`) e gerir é no Financeiro.
 * Por isso a oportunidade nunca manda parcelas para o servidor: um formulário aberto há tempo
 * apagaria o que foi dado baixa por lá.
 */
export function DialogoDaVenda({
  venda,
  contatoInicial,
  clientes,
  titulo,
  aoFechar,
  aoSalvar,
  aoApagar,
  negocio: negocioProp,
  funis,
  funilInicial,
  modo = "oportunidade",
  abrirComStatus,
  embutir,
  aoTrocarResponsavel,
}: {
  /**
   * FICHA ÚNICA: em vez do pop-up, devolve os blocos soltos para quem os distribui nas abas. O
   * formulário, as contas e a gravação automática são os mesmos. Aqui `aoFechar` quer dizer "os
   * dados mudaram por fora do formulário: recarregue".
   */
  embutir?: (partes: PartesDaOportunidade) => ReactNode;
  /** Avisa quem abriu que o responsável mudou (a gravação daqui continua sozinha). */
  aoTrocarResponsavel?: (id: string) => void;
  /**
   * "venda" é a EDIÇÃO DA VENDA: só o título (o mesmo da oportunidade), quem vendeu, os produtos, o
   * pagamento e as anotações — tudo o que é da oportunidade (funil, cliente, origem, previsão…) fica
   * na página dela. Os campos que as duas páginas têm (título, anotações) são o MESMO dado.
   */
  modo?: "oportunidade" | "venda";
  /** Abre já escolhendo este status (ex.: "Pago" pelo compromisso; "Cancelado" pede o motivo). */
  abrirComStatus?: StatusDaVenda;
  /** Oportunidade nova: os funis para escolher onde ela entra. */
  funis?: Array<{ id: string; nome: string }>;
  funilInicial?: string | null;
  /** Quando a venda é o card de um funil: a etapa (editável) e o atalho para a ficha do lead. */
  negocio?: {
    etapas: Array<{ id: string; nome: string; cor?: CorDaOpcao }>;
    etapaId: string | null;
    aoMoverEtapa: (etapaId: string) => Promise<void>;
    fichaHref?: string;
    /** O que era do "negócio": responsável e campos personalizados do funil. */
    responsaveis?: Array<{ id: string; nome: string }>;
    responsavelId?: string | null;
    camposDoFunil?: CustomFieldDef[];
    camposValores?: Record<string, unknown>;
    aoSalvarExtras?: (x: {
      owner_user_id?: string | null;
      custom_fields?: Record<string, unknown>;
    }) => Promise<void>;
  };
  venda: Venda | null;
  contatoInicial?: { contact_id: string; nome: string } | null;
  clientes: ClienteOpcao[];
  titulo?: string;
  aoFechar: () => void;
  /** Devolver `false` = não salvou (a janela fica aberta para corrigir). */
  aoSalvar: (v: DadosDaVenda) => Promise<void | boolean>;
  aoApagar?: () => Promise<void>;
}) {
  const t = useT();
  const ehVenda = modo === "venda";
  const [busca, setBusca] = useState("");
  const [funilNovo, setFunilNovo] = useState(funilInicial ?? funis?.[0]?.id ?? "");
  const [contato, setContato] = useState(venda?.contact_id ?? contatoInicial?.contact_id ?? "");
  // O dinheiro mora nas PARCELAS (previsto, pago, cancelado); a oportunidade só tem a etapa
  // do funil. O pagamento aparece sempre: a primeira parcela recebida leva a etapa a Comprou.
  const { produtos } = useCatalogoDeProdutos();
  const [itens, setItens] = useState<Array<{ produtoId: string; valor: string }>>(() => {
    if (venda?.itens && venda.itens.length > 0) {
      return venda.itens.map((i) => ({ produtoId: i.product_id, valor: textoDe(i.amount_cents) }));
    }
    return [
      { produtoId: "", valor: venda && venda.amount_cents > 0 ? textoDe(venda.amount_cents) : "" },
    ];
  });
  const [forma, setForma] = useState<string>(venda?.payment_method ?? "pix");
  const [recorrente, setRecorrente] = useState(venda?.is_recurring ?? false);
  const [recorrenciaAtiva, setRecorrenciaAtiva] = useState(venda?.recurrence_active ?? true);
  const [mesesAFrente, setMesesAFrente] = useState(venda?.recurrence_ahead ?? 1);
  // Rascunho da recorrência: só vale (e gera as parcelas) quando clicar em "Aplicar".
  const [mesesRascunho, setMesesRascunho] = useState(venda?.recurrence_ahead ?? 1);
  const [valorRascunho, setValorRascunho] = useState<string | null>(null);
  // Contrato com prazo ("fechei 6 meses"): o total de meses. Venda que já era recorrente e não tem
  // prazo continua sem prazo; marcar Recorrente agora começa pelo contrato.
  const [mesesDoContrato, setMesesDoContrato] = useState(venda?.recurrence_months ?? null);
  const [comPrazo, setComPrazo] = useState(
    !venda?.is_recurring || (venda.recurrence_months ?? null) !== null,
  );
  const [mesesTexto, setMesesTexto] = useState(String(venda?.recurrence_months ?? ""));
  const [referencia, setReferencia] = useState(venda?.reference ?? "");
  // Comentários e descrição são um bloco só: o que havia nos dois vira um texto.
  const [notas, setNotas] = useState(
    [venda?.description, venda?.notes].filter((x) => x && x.trim()).join("\n\n"),
  );
  const [proximoPasso, setProximoPasso] = useState(venda?.proxima_acao ?? "");
  const [proximoPassoEm, setProximoPassoEm] = useState(venda?.proxima_acao_em ?? "");
  const [confirmandoPasso, setConfirmandoPasso] = useState<string | null>(null);
  const [previsao, setPrevisao] = useState(venda?.expected_close_date ?? "");
  const [nomeDaVendaTexto, setNomeDaVendaTexto] = useState(venda?.name ?? "");
  const [etapaId, setEtapaId] = useState(negocioProp?.etapaId ?? "");
  const responsavelInicial = venda?.responsavel_id ?? negocioProp?.responsavelId ?? "";
  const [responsavel, setResponsavel] = useState(responsavelInicial);
  // A equipe da empresa: quem pode ser o responsável por esta venda.
  const equipeConsulta = useQuery({
    queryKey: ["team", "assignable", "venda"],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: Array<{ user_id: string; full_name: string | null }>;
        }>("/api/v1/team/assignable")
      ).data,
  });
  const equipe = (equipeConsulta.data ?? []).map((p) => ({
    id: p.user_id,
    nome: p.full_name?.trim() || t("Membro da equipe"),
  }));
  // Sem nome dado, a oportunidade se chama "Nome do Cliente | Produto" (é o que aparece como sugestão no campo).
  const nomesDosProdutos = itens
    .map((it) => produtos.find((p) => p.id === it.produtoId)?.nome ?? "")
    .filter(Boolean)
    .join(" + ");
  const nomeDoClienteDaOportunidade = venda?.cliente?.nome ?? contatoInicial?.nome ?? "";
  const nomePadrao = nomeDaVenda({
    name: "",
    product_name: nomesDosProdutos,
    cliente: nomeDoClienteDaOportunidade ? { nome: nomeDoClienteDaOportunidade } : null,
  });
  const [camposEditados, setCamposDoNegocio] = useState<Record<string, unknown> | null>(null);
  // ── Origem da venda (o mesmo modelo do lead): fonte + campanha → conjunto → anúncio → página ──
  const queryClient = useQueryClient();
  const [virandoTarefa, setVirandoTarefa] = useState(false);
  /** O próximo passo, quando é trabalho de verdade, vira uma tarefa do lead (com a mesma data). */
  async function virarTarefa() {
    if (!venda?.lead_id) return;
    setVirandoTarefa(true);
    try {
      await apiClient.post("/api/v1/tasks", {
        title: proximoPasso.trim(),
        due_date: proximoPassoEm ? new Date(`${proximoPassoEm}T09:00:00`).toISOString() : null,
        lead_id: venda.lead_id,
        contact_id: venda.contact_id,
        priority: "medium",
      });
      void queryClient.invalidateQueries({ queryKey: ["crm_tasks"] });
      toast.success(t("Tarefa criada."));
    } catch (e) {
      showApiError(e);
    } finally {
      setVirandoTarefa(false);
    }
  }
  const leadDaVenda = venda?.lead_id ?? null;
  const origemDoCard = useQuery({
    queryKey: ["ficha-do-lead", leadDaVenda],
    enabled: Boolean(leadDaVenda),
    staleTime: 10_000,
    queryFn: async () =>
      (await apiClient.get<{ data: DadosDoLead }>(`/api/v1/leads/${leadDaVenda}/origem`)).data,
  });
  const opcoesDeOrigem = useQuery({
    queryKey: ["origem-opcoes"],
    enabled: Boolean(leadDaVenda),
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: { campanhas: CampanhaOpcao[]; posicionamentos: string[]; fontes: string[] };
        }>("/api/v1/marketing/origem-opcoes")
      ).data,
  });
  // O MESMO painel em qualquer porta de entrada: etapa, funil, responsável e campos do funil vêm
  // da própria oportunidade, não de quem abriu o painel.
  const [perdendo, setPerdendo] = useState(false);
  const [registrandoAcao, setRegistrandoAcao] = useState(false);
  const dadosDoLead = origemDoCard.data;
  async function recarregarTudo() {
    await queryClient.invalidateQueries();
  }
  async function moverEtapaDaOportunidade(novaEtapaId: string) {
    const d = dadosDoLead;
    if (!d || !leadDaVenda) return;
    const alvo = (d.negocio.etapas ?? []).find((e) => e.id === novaEtapaId);
    // Etapa de perda pede o motivo; a de ganho fecha como venda. A etapa É o resultado.
    if (alvo?.perdido) {
      setPerdendo(true);
      return;
    }
    try {
      if (alvo?.ganho && d.negocio.status === "open") {
        await apiClient.post(`/api/v1/leads/${leadDaVenda}/win`, {});
      } else {
        await apiClient.post(`/api/v1/leads/${leadDaVenda}/move`, {
          stage_id: novaEtapaId,
          position_in_stage: agoraEmMs(),
          expected_updated_at: d.sistema.atualizado_em,
        });
      }
      await recarregarTudo();
    } catch (e) {
      // Comprou sem pagamento: abre a venda para lançar, e a etapa volta à que está gravada.
      setEtapaId("");
      if (ehComprouSemPagamento(e)) {
        await gravarPendente();
        pedirPagamentoDaOportunidade(leadDaVenda, undefined, embutir ? aoFechar : undefined);
      } else showApiError(e);
    }
  }
  const negocio: typeof negocioProp =
    dadosDoLead && leadDaVenda
      ? {
          etapas: (dadosDoLead.negocio.etapas ?? []).map((e) => ({
            id: e.id,
            nome: e.nome,
            cor: corDaEtapaDoFunil({
              name: e.nome,
              color: e.color,
              is_won: e.ganho,
              is_lost: e.perdido,
            }),
          })),
          etapaId: dadosDoLead.negocio.etapa_id ?? null,
          aoMoverEtapa: moverEtapaDaOportunidade,
          fichaHref: venda ? `/app/contacts/${venda.contact_id}` : undefined,
          responsavelId: dadosDoLead.sistema.dono_id ?? null,
          camposDoFunil: dadosDoLead.negocio.field_defs ?? [],
          camposValores: dadosDoLead.custom_fields ?? {},
          aoSalvarExtras: async (x) => {
            try {
              if (Object.keys(x).length > 0)
                await apiClient.patch(`/api/v1/leads/${leadDaVenda}`, x);
              await recarregarTudo();
            } catch (e) {
              showApiError(e);
            }
          },
        }
      : negocioProp;
  const camposDoNegocio = camposEditados ?? negocio?.camposValores ?? {};
  const etapaAtualId = etapaId || negocio?.etapaId || "";

  const origemInicial: ValorDaOrigem | null = origemDoCard.data
    ? valorDaOrigemDoCard(origemDoCard.data)
    : null;
  const [origemEditada, setOrigemEditada] = useState<ValorDaOrigem | null>(null);
  const origemAtual = origemEditada ?? origemInicial;
  const origemMudou =
    origemEditada !== null && JSON.stringify(origemEditada) !== JSON.stringify(origemInicial);

  // Lembrete da venda: vira uma tarefa com data e hora (a de Tarefas avisa na hora certa).
  const [lembreteAtivo, setLembreteAtivo] = useState(false);
  const [lembreteDia, setLembreteDia] = useState("");
  const [lembreteHora, setLembreteHora] = useState("09:00");
  const [tarefaDoLembrete, setTarefaDoLembrete] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [parcelas, setParcelas] = useState<
    Array<{
      number: number;
      due_on: string;
      valor: string;
      recebida: boolean;
      paid_on: string | null;
    }>
  >(() => {
    const existentes = (venda?.parcelas ?? [])
      .filter((p) => p.status !== "cancelada")
      .map((p) => ({
        number: p.number,
        due_on: p.due_on,
        valor: textoDe(p.amount_cents),
        recebida: p.status === "recebida",
        paid_on: p.paid_on,
      }));
    // Uma parcela só, aberta já como paga (ou de volta a prevista): vem marcada, à espera do Salvar.
    if (existentes.length === 1 && !venda?.is_recurring) {
      const pago = abrirComStatus === "concluida";
      if (pago || abrirComStatus === "comprometida") {
        return existentes.map((p) => ({
          ...p,
          recebida: pago,
          paid_on: pago ? (p.paid_on ?? hoje()) : null,
        }));
      }
    }
    // Venda marcada como concluída sem parcelas: uma parcela única, já recebida hoje.
    if (existentes.length === 0 && venda?.status === "concluida") {
      return [
        {
          number: 1,
          due_on: hoje(),
          valor: textoDe(venda.amount_cents),
          recebida: true,
          paid_on: hoje(),
        },
      ];
    }
    // Aberta para registrar o pagamento: a parcela única já vem pronta, na situação pedida.
    const valor = somaDosItens(venda);
    if (
      existentes.length === 0 &&
      valor > 0 &&
      !venda?.is_recurring &&
      (abrirComStatus === "comprometida" || abrirComStatus === "concluida")
    ) {
      const pago = abrirComStatus === "concluida";
      return [
        {
          number: 1,
          due_on: venda?.expected_on ?? hoje(),
          valor: textoDe(valor),
          recebida: pago,
          paid_on: pago ? hoje() : null,
        },
      ];
    }
    return existentes;
  });
  const [qtd, setQtd] = useState(String(Math.max(2, venda?.installments ?? 2)));
  const [parcelado, setParcelado] = useState((venda?.installments ?? 1) > 1);
  // À vista e ainda sem valor: a situação escolhida espera a parcela nascer.
  const [pagoAoGerar, setPagoAoGerar] = useState(false);
  // Oportunidade ainda sem parcela é só interesse: abrir ou editar outro campo não cria dinheiro
  // previsto nas Finanças. Vira venda quando se escolhe Previsto, Pago, parcelas ou contrato.
  const [soInteresse, setSoInteresse] = useState(
    !ehVenda || (Boolean(venda) && parcelas.length === 0),
  );
  const [confirmandoSemContrato, setConfirmandoSemContrato] = useState(false);
  const [primeiro, setPrimeiro] = useState(venda?.expected_on ?? hoje());
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const id = venda?.id;
    const cid = venda?.contact_id;
    if (!id || !cid) return;
    let vivo = true;
    void apiClient
      .get<{
        data: { tasks: Array<{ id: string; due_date: string | null; description: string | null }> };
      }>(`/api/v1/tasks?contact_id=${cid}&aberto=true`)
      .then((r) => {
        if (!vivo) return;
        const t = r.data.tasks.find((x) => (x.description ?? "").includes(`[venda:${id}]`));
        if (!t) return;
        setTarefaDoLembrete(t.id);
        setLembreteAtivo(true);
        if (t.due_date) {
          const d = new Date(t.due_date);
          const dois = (n: number) => String(n).padStart(2, "0");
          setLembreteDia(`${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`);
          setLembreteHora(`${dois(d.getHours())}:${dois(d.getMinutes())}`);
        }
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [venda?.id, venda?.contact_id]);

  const total = itens.reduce((s, i) => s + centavos(i.valor), 0);
  const emParcelas = !recorrente && (parcelado || parcelas.length > 1);
  const umaVez = !recorrente && !emParcelas;
  /** Um produto só, sem contrato: o valor se digita uma vez, no bloco Pagamento. */
  const valorNoPagamento = ehVenda && itens.length === 1 && !recorrente;
  const semParcela = soInteresse && parcelas.length === 0;
  const pago = parcelas[0] ? parcelas[0].recebida : pagoAoGerar;
  const rotuloDaData = umaVez ? (pago ? "Recebido em" : "Vence em") : "Primeira parcela em";
  const podeVerFinancas = usePodeVerFinancas();
  const taxasDePagamento = useTaxasDePagamento();
  // O que a taxa da forma escolhida custa nesta venda, e quanto sobra líquido.
  const resumoDaTaxa = (() => {
    const cfg = (taxasDePagamento.data ?? []).find((x) => x.forma === forma);
    if (!cfg || total <= 0) return null;
    const r = taxaDoRecebimento(cfg, total, emParcelas ? Number(qtd) || 1 : 1);
    if (r.taxa_cents <= 0) return null;
    return cfg.payer === "client"
      ? `${t("Taxa de")} ${reais(r.taxa_cents)} ${t("paga pelo cliente final")}`
      : `${t("Taxa de")} ${reais(r.taxa_cents)} · ${t("líquido")} ${reais(r.liquido_cents)}`;
  })();
  const somaParcelas = parcelas.reduce((s, p) => s + centavos(p.valor), 0);
  const diferenca = parcelas.length > 0 ? total - somaParcelas : 0;
  const termo = busca.trim().toLowerCase();
  const sugestoes = useMemo(
    () =>
      termo
        ? clientes
            .filter((c) => `${c.nome} ${c.telefone ?? ""}`.toLowerCase().includes(termo))
            .slice(0, 8)
        : [],
    [clientes, termo],
  );
  const clienteEscolhido =
    clientes.find((c) => c.contact_id === contato) ??
    (contatoInicial && contatoInicial.contact_id === contato
      ? { ...contatoInicial, telefone: null }
      : null);

  /** Marcar ou desmarcar uma parcela como recebida. */
  function marcarParcelaNoFormulario(i: number, recebida: boolean) {
    const proximas = parcelas.map((x, k) =>
      k === i ? { ...x, recebida, paid_on: recebida ? (x.paid_on ?? hoje()) : null } : x,
    );
    setParcelas(proximas);
  }

  /** O campo grande do bloco Pagamento: o valor da venda ou, no contrato, o de cada mês. */
  function mudarValor(cents: number) {
    const texto = textoDe(cents);
    if (recorrente) {
      setValorRascunho(texto);
      return;
    }
    setItens((l) => (l.length === 1 ? [{ ...l[0]!, valor: texto }] : l));
    // Venda de uma parcela só: corrigir o valor corrige a parcela, paga ou não.
    setParcelas((l) => (umaVez && l.length === 1 ? [{ ...l[0]!, valor: texto }] : l));
  }
  function mudarSituacao(nova: "interesse" | "previsto" | "pago") {
    const recebida = nova === "pago";
    setPagoAoGerar(recebida);
    setSoInteresse(nova === "interesse");
    if (nova === "interesse") {
      setParcelas([]);
      return;
    }
    if (!parcelas[0]) {
      if (total > 0) gerar(1, recebida);
      return;
    }
    // Venda nova com data que já passou: foi nesse dia que o dinheiro entrou.
    if (recebida && !venda && parcelas[0].due_on < hoje()) {
      setParcelas([{ ...parcelas[0], recebida, paid_on: parcelas[0].due_on }]);
    } else marcarParcelaNoFormulario(0, recebida);
  }
  function mudarData(dia: string) {
    if (umaVez && parcelas[0]?.recebida) {
      if (dia) setParcelas([{ ...parcelas[0], paid_on: dia }]);
      return;
    }
    setPrimeiro(dia);
    if (umaVez && dia) setParcelas((l) => (l.length === 1 ? [{ ...l[0]!, due_on: dia }] : l));
    if (recorrente && comPrazo && dia && !parcelas.some((p) => p.recebida))
      aplicarContrato(mesesDoContrato, dia);
  }
  function mudarContrato(liga: boolean) {
    if (liga) {
      setRecorrente(true);
      // De partida, o valor da venda é o de cada mês.
      if (total > 0) setValorRascunho(textoDe(total));
    }
    // Contrato já gravado tem parcelas previstas nas Finanças: não some num toque sem querer.
    else if (venda?.is_recurring && parcelas.some((p) => !p.recebida))
      setConfirmandoSemContrato(true);
    else tirarContrato();
  }
  function tirarContrato() {
    setConfirmandoSemContrato(false);
    setRecorrente(false);
    setParcelado(false);
    setValorRascunho(null);
    dividirEm(1);
  }

  /** O valor da última parcela (é o que a próxima copia), no formato do campo. */
  const valorMensal =
    parcelas.length > 0 ? parcelas[parcelas.length - 1]!.valor : total > 0 ? textoDe(total) : "";
  /** O produto sem preço (ou com o preço do mês anterior) acompanha o valor por mês combinado. */
  function acompanharNoProduto(cents: number) {
    setItens((l) =>
      l.length === 1 && [0, centavos(valorMensal)].includes(centavos(l[0]!.valor))
        ? [{ ...l[0]!, valor: textoDe(cents) }]
        : l,
    );
  }
  /**
   * O contrato com prazo gera TODAS as parcelas na hora em que se escolhe os meses (ou muda o valor
   * por mês): cada uma já é um lançamento previsto nas Finanças quando a venda grava.
   */
  function aplicarContrato(meses: number | null, inicio?: string) {
    const valorCents = centavos(valorRascunho ?? valorMensal);
    if (!meses || valorCents <= 0) return;
    const n = Math.min(MAXIMO_DE_MESES, Math.max(1, Math.round(meses)));
    setMesesDoContrato(n);
    setMesesTexto(String(n));
    acompanharNoProduto(valorCents);
    setValorRascunho(null);
    setParcelas((l) =>
      parcelasDoContrato(
        // Mudou a data da primeira cobrança: as datas recomeçam dela.
        (inicio ? [] : l).map((p) => ({ ...p, amount_cents: centavos(p.valor) })),
        { meses: n, valorCents, inicio: inicio || primeiro || hoje() },
      ).map((p) => ({
        number: p.number,
        due_on: p.due_on,
        valor: textoDe(p.amount_cents),
        recebida: p.recebida,
        paid_on: p.paid_on,
      })),
    );
  }
  /**
   * APLICAR a recorrência: o valor mensal vale para todas as parcelas ainda não recebidas e as
   * parcelas previstas são geradas (ou aparadas) até `meses` à frente, na hora — a previsão e o
   * LTV previsto já aparecem abaixo, antes de salvar.
   */
  function aplicarRecorrencia() {
    const n = Math.min(12, Math.max(1, mesesRascunho));
    const base = centavos(valorRascunho ?? valorMensal);
    if (base <= 0) return;
    const novo = textoDe(base);
    setMesesAFrente(n);
    acompanharNoProduto(base);
    setValorRascunho(null);
    setParcelas((l) => {
      const recebidas = l.filter((x) => x.recebida);
      const abertas = l.filter((x) => !x.recebida);
      const manter = abertas.slice(0, n).map((x) => ({ ...x, valor: novo }));
      let ultima = manter[manter.length - 1] ??
        recebidas[recebidas.length - 1] ?? {
          number: 0,
          due_on: "",
          valor: novo,
          recebida: false,
          paid_on: null,
        };
      const novas = [...manter];
      for (let k = manter.length; k < n; k += 1) {
        ultima = {
          number: recebidas.length + novas.length + 1,
          // Sem nenhuma parcela ainda, a primeira vence na data de início escolhida.
          due_on: ultima.due_on === "" ? primeiro || hoje() : somarMesesNaData(ultima.due_on, 1),
          valor: novo,
          recebida: false,
          paid_on: null,
        };
        novas.push(ultima);
      }
      return [...recebidas, ...novas].map((x, i) => ({ ...x, number: i + 1 }));
    });
  }

  /** O previsto das parcelas abertas e o que já entrou (para o resumo da recorrência). */
  const recebidoCents = parcelas
    .filter((p) => p.recebida)
    .reduce((a2, p) => a2 + centavos(p.valor), 0);
  const previstoCents = parcelas
    .filter((p) => !p.recebida)
    .reduce((a2, p) => a2 + centavos(p.valor), 0);
  const abertasCont = parcelas.filter((p) => !p.recebida).length;

  /** Enter (ou sair do campo) no valor de uma parcela: as seguintes abertas absorvem a diferença. */
  function aplicarValorDaParcela(i: number) {
    // Recorrente: cada mês é uma parcela própria; mudar uma não redistribui nas outras.
    if (recorrente) return;
    const base = parcelas.map((x) => ({
      number: x.number,
      due_on: x.due_on,
      amount_cents: centavos(x.valor),
      recebida: x.recebida,
      paid_on: x.paid_on,
    }));
    const novas = redistribuirAposEditar(base, i, total);
    setParcelas((l) =>
      l.map((x, k) => ({ ...x, valor: textoDe(novas[k]?.amount_cents ?? centavos(x.valor)) })),
    );
  }

  const editouParcelaRef = useRef(false);
  const ultimoGeradoRef = useRef<string | null>(null);
  function gerar(
    n = emParcelas ? Math.min(120, Math.max(2, Number(qtd) || 2)) : 1,
    recebida = pagoAoGerar,
  ) {
    ultimoGeradoRef.current = `${total}|${primeiro}`;
    const lista = gerarParcelas(total, n, primeiro || hoje());
    setParcelas(
      lista.map((p: ParcelaDaVenda) => ({
        number: p.number,
        due_on: p.due_on,
        valor: textoDe(p.amount_cents),
        recebida: n === 1 && recebida,
        paid_on: n === 1 && recebida ? (p.due_on < hoje() ? p.due_on : hoje()) : null,
      })),
    );
  }

  // As parcelas nascem sozinhas: com valor e sem nenhuma recebida, a tabela já aparece (vencimento,
  // valor e recebida) e acompanha o total e a data da primeira parcela. Parou de acompanhar quando
  // a pessoa editou uma parcela na mão, para não apagar o que ela digitou.
  useEffect(() => {
    if (recorrente || soInteresse || total <= 0) return;
    if (parcelas.some((p) => p.recebida) || editouParcelaRef.current) return;
    const chave = `${total}|${primeiro}`;
    if (ultimoGeradoRef.current === null) {
      ultimoGeradoRef.current = chave;
      if (parcelas.length > 0) return;
    } else if (ultimoGeradoRef.current === chave) {
      return;
    }
    ultimoGeradoRef.current = chave;
    gerar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, primeiro, recorrente, soInteresse]);

  /**
   * Mudou o número de parcelas: elas são geradas na hora. As já recebidas ficam; o que falta é
   * dividido nas demais (nada faltando, nenhuma nova).
   */
  function dividirEm(vezes: number) {
    const n = Math.max(1, Math.min(120, Math.round(vezes)));
    if (n > 1) setQtd(String(n));
    setSoInteresse(false);
    if (total <= 0 || (!recorrente && parcelas.length === n)) return;
    editouParcelaRef.current = false;
    const recebidas = parcelas.filter((p) => p.recebida);
    if (recebidas.length === 0) {
      gerar(n);
      return;
    }
    const jaRecebido = recebidas.reduce((a2, p) => a2 + centavos(p.valor), 0);
    const falta = Math.max(0, total - jaRecebido);
    const novas =
      falta === 0
        ? []
        : gerarParcelas(falta, Math.max(1, n - recebidas.length), primeiro || hoje());
    setParcelas(
      [
        ...recebidas,
        ...novas.map((p: ParcelaDaVenda) => ({
          number: 0,
          due_on: p.due_on,
          valor: textoDe(p.amount_cents),
          recebida: false,
          paid_on: null as string | null,
        })),
      ].map((p, k) => ({ ...p, number: k + 1 })),
    );
  }

  // O status da venda vem das parcelas. Cancelar pede o motivo, e o que já foi pago continua no
  // faturamento. Aberta já para isso (pelo compromisso), a pergunta aparece na hora.
  const statusAtual: StatusDaVenda = venda?.status ?? "interesse";
  const [cancelandoStatus, setCancelandoStatus] = useState(
    Boolean(venda) &&
      (abrirComStatus === "cancelada" || abrirComStatus === "recorrencia_encerrada"),
  );

  // A oportunidade aberta em pop-up mostra a venda como está AGORA (lançada ou paga por cima dela).
  const consultaDaVenda = useQuery({
    queryKey: ["venda-da-oportunidade", venda?.id],
    enabled: Boolean(venda) && !ehVenda && !embutir,
    initialData: venda,
    staleTime: 10_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas?: Venda[] } }>(`/api/v1/vendas?lead=${venda!.id}`)).data
        .vendas?.[0] ?? null,
  });
  const vendaAtual = ehVenda || embutir ? venda : (consultaDaVenda.data ?? venda);
  const parcelasDaVenda = vendaAtual ? parcelasVivas(vendaAtual) : [];
  /** Já é venda: na oportunidade, os produtos dela só se mudam em "Editar a venda". */
  const vendaFechada = parcelasDaVenda.length > 0 || vendaAtual?.status === "concluida";
  const etapaDoFunil = (dadosDoLead?.negocio.etapas ?? []).find((e) => e.id === etapaAtualId);
  const oportunidadePerdida = dadosDoLead?.negocio.status === "lost";
  const hexDaEtapaTag = (e?: {
    nome?: string;
    color?: string | null;
    ganho?: boolean;
    perdido?: boolean;
  }) =>
    hexDaCor(
      corDaEtapaDoFunil({ name: e?.nome, color: e?.color, is_won: e?.ganho, is_lost: e?.perdido }),
    );
  const itensValidos = itens.filter((i) => i.produtoId !== "");
  // Pago exige produto, responsável e forma de pagamento (o servidor também recusa).
  const parcelasDaTela = parcelas.length === 0 || total <= 0 ? parcelas : parcelasAjustadas();
  const faltaParaPago =
    ehVenda && parcelasDaTela.some((p) => p.recebida)
      ? faltaParaPagar({
          itens: itensValidos.length,
          responsavelId: responsavel,
          forma: parcelasDaTela.length > 0 ? forma : "",
        })
      : [];
  const valido =
    contato !== "" &&
    (itensValidos.length > 0 || (Boolean(venda) && !ehVenda)) &&
    faltaParaPago.length === 0 &&
    (!ehVenda || parcelas.length === 0 || total > 0) &&
    (!lembreteAtivo || lembreteDia !== "");

  /**
   * As parcelas que vão para o servidor: se o total mudou (produto novo, valor novo), elas se
   * ajustam sozinhas — sem parcelas, uma à vista; sem nenhuma recebida, refeitas com o mesmo
   * número; com alguma recebida, a diferença vai para a última ainda aberta.
   */
  function parcelasAjustadas(): typeof parcelas {
    // Sem parcelas ainda é só uma oportunidade: o sistema não inventa compromisso.
    if (parcelas.length === 0 || total <= 0) return parcelas;
    // Venda recorrente: as parcelas (uma por mês, já pagas ou previstas) são o histórico e não
    // se ajustam ao valor da venda.
    if (recorrente) return parcelas;
    return ajustarParcelasAoTotal(
      parcelas.map((p) => ({
        number: p.number,
        due_on: p.due_on,
        amount_cents: centavos(p.valor),
        recebida: p.recebida,
        paid_on: p.paid_on,
      })),
      total,
      primeiro || hoje(),
      hoje(),
    ).map((p) => ({
      number: p.number,
      due_on: p.due_on,
      valor: textoDe(p.amount_cents),
      recebida: p.recebida,
      paid_on: p.paid_on,
    }));
  }

  /**
   * Apagar a oportunidade, de qualquer porta de entrada (tabela, ficha, quadro): o mesmo painel,
   * o mesmo botão. Com pagamento recebido o servidor recusa e o aviso explica.
   */
  async function apagarOportunidade() {
    if (!venda) return;
    try {
      // Nada do que esperava a pausa grava numa oportunidade que está saindo.
      apagada.current = true;
      if (aoApagar) await aoApagar();
      else await apiClient.delete(`/api/v1/vendas/${venda.id}`);
      await queryClient.invalidateQueries();
      aoFechar();
    } catch (e) {
      apagada.current = false;
      showApiError(e);
    }
  }

  /** Os campos da oportunidade, como estão na tela. O dinheiro não entra (ver `montarDados`). */
  function camposDaTela(): Partial<DadosDaVenda> {
    return {
      // Sem produto escolhido, ou já vendida: os itens gravados ficam como estão.
      ...(itensValidos.length === 0 || (!ehVenda && vendaFechada) ? {} : { itens: itensDaTela() }),
      reference: referencia.trim(),
      notes: notas.trim(),
      expected_close_date: previsao || null,
      name: nomeDaVendaTexto.trim(),
    };
  }
  const itensDaTela = () =>
    itensValidos.map((i) => ({
      product_id: i.produtoId,
      quantity: 1,
      amount_cents: centavos(i.valor),
    }));

  /** Tudo o que a venda leva para o servidor, como está na tela. */
  function montarDados(): DadosDaVenda {
    if (!ehVenda) {
      return {
        contact_id: contato,
        status: "interesse",
        ...camposDaTela(),
        ...(responsavel ? { responsavel_id: responsavel } : {}),
        ...(funilNovo ? { pipeline_id: funilNovo } : {}),
      };
    }
    const base = parcelasAjustadas();
    const todasRecebidas = base.length > 0 && base.every((p) => p.recebida);
    const pagos = base;
    return {
      ...(venda ? { id: venda.id } : {}),
      contact_id: contato,
      status:
        base.length === 0
          ? "interesse"
          : todasRecebidas
            ? recorrente && recorrenciaAtiva
              ? "recorrencia_ativa"
              : "concluida"
            : "comprometida",
      itens: itensDaTela(),
      pagamentos: pagos.map((p, k) => ({
        number: k + 1,
        due_on: p.due_on,
        paid_on: p.recebida ? (p.paid_on ?? hoje()) : null,
        amount_cents: centavos(p.valor),
        status: p.recebida ? ("recebida" as const) : ("prevista" as const),
      })),
      payment_method: base.length > 0 ? forma : "",
      is_recurring: recorrente,
      recurrence_active: recorrente && recorrenciaAtiva,
      // Escolheu os meses e não clicou em Aplicar? Vale a escolha (a rotina diária completa).
      recurrence_ahead: recorrente ? mesesRascunho : mesesAFrente,
      recurrence_months: recorrente && comPrazo ? mesesDoContrato : null,
      reference: referencia.trim(),
      notes: notas.trim(),
      expected_close_date: previsao || null,
      description: "",
      name: nomeDaVendaTexto.trim(),
      ...(responsavel !== responsavelInicial ? { responsavel_id: responsavel || null } : {}),
      ...(!venda && funilNovo ? { pipeline_id: funilNovo } : {}),
    };
  }

  // O título grava ao sair do campo (como na página do compromisso): quem edita o nome e fecha o
  // painel sem apertar "Salvar" não o perde. Os demais campos seguem no botão.
  const [nomeGravado, setNomeGravado] = useState((venda?.name ?? "").trim());
  async function gravarTitulo() {
    const novo = nomeDaVendaTexto.trim();
    if (!venda || ehVenda || novo === nomeGravado) return;
    try {
      await apiClient.patch(`/api/v1/vendas/${venda.id}`, { name: novo });
      setNomeGravado(novo);
      void queryClient.invalidateQueries();
      toast.success(t("Título salvo"));
    } catch (e) {
      showApiError(e);
    }
  }

  // ── Gravar sozinho ─────────────────────────────────────────────────────────────
  // Numa oportunidade que já existe, cada mudança (produto, responsável, previsão, notas, próximo
  // passo, campos do funil) grava ~1s depois, sem apertar "Salvar". O botão continua (e fecha o
  // painel). Vai só o campo que mudou: o resto pode ter sido alterado por fora, com a tela aberta.
  // A venda (dinheiro) e a oportunidade nova só gravam no botão.
  const [auto, setAuto] = useState<"ocioso" | "salvando" | "salvo" | "erro">("ocioso");
  const ultimoGravado = useRef<Partial<DadosDaVenda> | null>(null);
  const passoGravado = useRef({
    texto: (venda?.proxima_acao ?? "").trim(),
    em: venda?.proxima_acao_em ?? null,
  });
  const passoConfirmado = useRef(false);
  const camposGravados = useRef<string | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const responsavelGravado = useRef(responsavelInicial);
  const apagada = useRef(false);

  /** Os campos diferentes dos últimos gravados. */
  function oQueMudou(): Partial<DadosDaVenda> {
    const antes = ultimoGravado.current ?? {};
    const mudou = Object.fromEntries(
      Object.entries(camposDaTela()).filter(
        ([campo, valor]) =>
          JSON.stringify(valor) !== JSON.stringify(antes[campo as keyof DadosDaVenda]),
      ),
    ) as Partial<DadosDaVenda>;
    // O comentário já traz a descrição antiga junto: gravado, ela sai do campo dela.
    return mudou.notes !== undefined && venda?.description ? { ...mudou, description: "" } : mudou;
  }

  async function gravarSozinho() {
    temporizador.current = null;
    if (!venda || salvando || apagada.current) return;
    if (ultimoGravado.current === null) {
      ultimoGravado.current = camposDaTela();
      camposGravados.current = JSON.stringify(camposEditados);
      return;
    }
    const mudou = oQueMudou();
    const vendaMudou = Object.keys(mudou).length > 0;
    const responsavelMudou = responsavel !== responsavelGravado.current;
    const passoMudou =
      passoConfirmado.current &&
      (proximoPasso.trim() !== passoGravado.current.texto ||
        (proximoPassoEm || null) !== passoGravado.current.em);
    const camposMudaram =
      camposEditados !== null && JSON.stringify(camposEditados) !== camposGravados.current;
    if (!vendaMudou && !responsavelMudou && !passoMudou && !camposMudaram) return;
    setAuto("salvando");
    try {
      if (vendaMudou || responsavelMudou) {
        await apiClient.patch(`/api/v1/vendas/${venda.id}`, {
          ...mudou,
          ...(responsavelMudou ? { responsavel_id: responsavel || null } : {}),
        });
        ultimoGravado.current = { ...ultimoGravado.current, ...mudou };
        responsavelGravado.current = responsavel;
      }
      if (passoMudou && venda.lead_id) {
        await apiClient.put(`/api/v1/leads/${venda.lead_id}/proxima-acao`, {
          proxima_acao: proximoPasso.trim(),
          proxima_acao_em: proximoPassoEm || null,
        });
        passoGravado.current = { texto: proximoPasso.trim(), em: proximoPassoEm || null };
      }
      if (camposMudaram && venda.lead_id) {
        await apiClient.patch(`/api/v1/leads/${venda.lead_id}`, { custom_fields: camposEditados });
        camposGravados.current = JSON.stringify(camposEditados);
      }
      setAuto("salvo");
      void queryClient.invalidateQueries();
    } catch (e) {
      setAuto("erro");
      showApiError(e);
    }
  }
  const gravarSozinhoRef = useRef(gravarSozinho);
  useEffect(() => {
    gravarSozinhoRef.current = gravarSozinho;
  });
  const assinaturaDaTela = JSON.stringify([
    itens,
    responsavel,
    previsao,
    nomeDaVendaTexto,
    notas,
    referencia,
    proximoPassoEm,
    proximoPasso,
    camposEditados,
  ]);
  useEffect(() => {
    if (!venda || ehVenda) return;
    // A primeira passada só fotografa o estado de abertura.
    const t0 = setTimeout(
      () => void gravarSozinhoRef.current(),
      ultimoGravado.current === null ? 0 : 1000,
    );
    temporizador.current = t0;
    return () => clearTimeout(t0);
  }, [assinaturaDaTela, venda, ehVenda]);
  /** Grava já o que ainda esperava a pausa da digitação. */
  async function gravarPendente() {
    if (!temporizador.current) return;
    clearTimeout(temporizador.current);
    await gravarSozinhoRef.current();
  }
  // Na Ficha única não há botão de fechar daqui: sair da tela leva junto o que ainda não gravou.
  const embutido = Boolean(embutir);
  useEffect(() => {
    if (!embutido) return;
    return () => {
      if (temporizador.current) void gravarSozinhoRef.current();
    };
  }, [embutido]);
  /** Fechar leva junto o que ainda esperava o tempo de gravar. */
  function fechar() {
    if (temporizador.current) {
      clearTimeout(temporizador.current);
      void gravarSozinhoRef.current();
    }
    aoFechar();
  }

  /** O lembrete: cria, muda a data ou desliga a tarefa. */
  async function gravarLembrete() {
    const nome = itensValidos[0]
      ? (produtos.find((p) => p.id === itensValidos[0]!.produtoId)?.nome ?? "")
      : "";
    const quando = lembreteDia
      ? new Date(`${lembreteDia}T${lembreteHora || "09:00"}:00`).toISOString()
      : null;
    if (lembreteAtivo && quando) {
      if (tarefaDoLembrete) {
        await apiClient.patch(`/api/v1/tasks/${tarefaDoLembrete}`, {
          due_date: quando,
          status: "pending",
        });
      } else {
        const criada = await apiClient.post<{ data?: { task?: { id: string } } }>("/api/v1/tasks", {
          title: `${t("Lembrete da oportunidade")}${nome ? `: ${nome}` : ""}`,
          description: `${t("Lembrete da oportunidade")}${venda ? ` [venda:${venda.id}]` : ""}`,
          due_date: quando,
          contact_id: contato,
          lead_id: venda?.lead_id ?? null,
          priority: "medium",
        });
        setTarefaDoLembrete(criada?.data?.task?.id ?? null);
      }
    } else if (!lembreteAtivo && tarefaDoLembrete) {
      await apiClient.patch(`/api/v1/tasks/${tarefaDoLembrete}`, { status: "cancelled" });
    }
  }
  async function gravarOrigem() {
    if (!origemMudou || !origemEditada || !leadDaVenda) return;
    await apiClient.put(
      `/api/v1/leads/${leadDaVenda}/origem`,
      corpoDaOrigem(origemEditada, opcoesDeOrigem.data?.campanhas ?? []),
    );
    await queryClient.invalidateQueries();
  }
  /** Os botões "Salvar" do lembrete e da origem, na Ficha única. */
  async function gravarAgora(gravar: () => Promise<void>, feito: string) {
    try {
      await gravar();
      toast.success(feito);
      void queryClient.invalidateQueries({ queryKey: ["crm_tasks"] });
    } catch (e) {
      showApiError(e);
    }
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);
    // As parcelas vão como estão na tela; o status da venda é derivado delas no servidor. Da
    // oportunidade que já existe vai só o que mudou.
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
    const mudou =
      venda && !ehVenda
        ? {
            ...oQueMudou(),
            ...(responsavel !== responsavelGravado.current
              ? { responsavel_id: responsavel || null }
              : {}),
          }
        : null;
    const salvou =
      mudou === null
        ? await aoSalvar(montarDados())
        : Object.keys(mudou).length === 0 ||
          (await aoSalvar({ id: venda!.id, contact_id: contato, ...mudou }));
    if (salvou === false) {
      setSalvando(false);
      setErro(
        ehVenda
          ? t("Não consegui salvar a venda. Confira os campos e tente de novo.")
          : t("Não consegui salvar a oportunidade. Confira os campos e tente de novo."),
      );
      return;
    }
    if (ehVenda) {
      setSalvando(false);
      aoFechar();
      return;
    }
    try {
      await gravarLembrete();
    } catch {
      // O lembrete não derruba o salvar da venda.
    }
    if (origemMudou && origemEditada && leadDaVenda) {
      try {
        await gravarOrigem();
      } catch {
        setSalvando(false);
        setErro(t("A oportunidade foi salva, mas não consegui salvar a origem. Tente de novo."));
        return;
      }
    }
    if (
      venda?.lead_id &&
      (proximoPasso.trim() !== (venda.proxima_acao ?? "") ||
        (proximoPassoEm || null) !== (venda.proxima_acao_em ?? null))
    ) {
      try {
        await apiClient.put(`/api/v1/leads/${venda.lead_id}/proxima-acao`, {
          proxima_acao: proximoPasso.trim(),
          proxima_acao_em: proximoPassoEm || null,
        });
      } catch (e) {
        showApiError(e);
      }
    }
    if (negocio?.aoSalvarExtras) {
      await negocio.aoSalvarExtras({
        ...(negocio.camposDoFunil && negocio.camposDoFunil.length > 0
          ? { custom_fields: camposDoNegocio }
          : {}),
      });
    }
    setSalvando(false);
    aoFechar();
  }

  // ── Os blocos da página: o pop-up os empilha; a Ficha única (`embutir`) os distribui nas abas. ──
  const portais = (
    <>
      {registrandoAcao && venda?.lead_id ? (
        <RegistrarAcaoEmMassaDialog
          aberto
          contatoIds={[venda.contact_id]}
          leadId={venda.lead_id}
          aoFechar={() => setRegistrandoAcao(false)}
          aoConcluir={() => void queryClient.invalidateQueries({ queryKey: ["clientes"] })}
        />
      ) : null}
      {confirmandoPasso !== null ? (
        <ConfirmarDataDaProximaAcao
          texto={confirmandoPasso}
          dataAtual={proximoPassoEm || null}
          aoCancelar={() => {
            setConfirmandoPasso(null);
            setProximoPasso(passoGravado.current.texto);
          }}
          aoConfirmar={(data) => {
            setConfirmandoPasso(null);
            passoConfirmado.current = true;
            setProximoPassoEm(data ?? "");
          }}
        />
      ) : null}
      {(perdendo || cancelandoStatus) &&
      leadDaVenda &&
      (venda?.pipeline_id ?? dadosDoLead?.negocio.pipeline_id) ? (
        <LoseLeadDialog
          open
          leadId={leadDaVenda}
          pipelineId={(venda?.pipeline_id ?? dadosDoLead?.negocio.pipeline_id)!}
          onOpenChange={(aberta) => {
            if (aberta) return;
            const foiStatus = cancelandoStatus;
            setPerdendo(false);
            setCancelandoStatus(false);
            setEtapaId("");
            void queryClient.invalidateQueries().then(() => {
              if (foiStatus || embutir) aoFechar();
            });
          }}
        />
      ) : null}
    </>
  );
  const camposDoLembrete = (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={lembreteAtivo}
          onChange={(e) => setLembreteAtivo(e.target.checked)}
        />
        {t("Ativar um lembrete para esta oportunidade")}
      </label>
      {lembreteAtivo ? (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">{t("Data")}</span>
            <CampoDeData
              valor={lembreteDia}
              aoMudar={setLembreteDia}
              rotulo={t("Data do lembrete")}
              limpavel={false}
              className="w-full"
            />
          </div>
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">{t("Hora")}</span>
            <SeletorDeHora
              rotulo={t("Hora")}
              valor={lembreteHora}
              aoMudar={setLembreteHora}
              className="w-full justify-between"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              "Vira uma tarefa com este dia e hora, ligada ao lead — ela aparece em Tarefas e avisa na hora.",
            )}
          </p>
        </div>
      ) : null}
    </>
  );
  const tituloEditavel = (
    <TituloDaOportunidade
      valor={nomeDaVendaTexto}
      aoMudar={setNomeDaVendaTexto}
      aoSair={() => void gravarTitulo()}
      placeholder={nomePadrao || (venda ? t("Título da oportunidade") : t("Nova oportunidade"))}
    />
  );
  const seletorDeEtapa = negocio ? (
    <MenuDeOpcoes
      alinhar="start"
      gatilho={
        <Tag data-testid="etapa-da-oportunidade" hex={hexDaEtapaTag(etapaDoFunil)} editavel>
          {negocio.etapas.find((e) => e.id === etapaAtualId)?.nome ?? t("Escolher etapa")}
        </Tag>
      }
      opcoes={negocio.etapas.map((e) => ({
        id: e.id,
        rotulo: e.nome,
        hex: e.cor ? hexDaCor(e.cor) : null,
        desabilitado: e.id === etapaAtualId,
        aoEscolher: () => {
          setEtapaId(e.id);
          void negocio.aoMoverEtapa(e.id);
        },
      }))}
    />
  ) : null;
  const score = venda?.lead_id ? (
    <ScoreDaOportunidade
      pipelineId={venda.pipeline_id ?? dadosDoLead?.negocio.pipeline_id}
      etapaId={etapaAtualId}
      ganho={Boolean(etapaDoFunil?.ganho)}
      perdido={Boolean(etapaDoFunil?.perdido) || oportunidadePerdida}
    />
  ) : null;
  const motivoDaPerda = oportunidadePerdida ? (
    <p className="text-sm" data-testid="motivo-da-perda">
      <span className="text-xs font-medium text-muted-foreground">{t("Motivo da perda")}: </span>
      {dadosDoLead?.sistema.motivo_da_perda?.trim() || t("Não informado")}
    </p>
  ) : null;
  const seletorDeResponsavel = (
    <SeletorEmPopup
      rotulo={t("Responsável pela oportunidade")}
      valor={responsavel}
      opcoes={equipe.map((p) => ({ id: p.id, rotulo: p.nome }))}
      rotuloVazio={t("Sem responsável")}
      aoEscolher={(id) => {
        setResponsavel(id);
        aoTrocarResponsavel?.(id);
      }}
    />
  );
  const proximoPassoEditavel = (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <input
          value={proximoPasso}
          maxLength={300}
          onChange={(e) => setProximoPasso(e.target.value)}
          // Escreveu a ação: confirma a data (a atual já vem escolhida).
          onBlur={() => {
            if (proximoPasso.trim() !== passoGravado.current.texto) {
              setConfirmandoPasso(proximoPasso.trim());
            }
          }}
          placeholder={t("Ex.: Ligar na terça com a proposta")}
          aria-label={t("Próximos passos")}
          className={CAMPO}
        />
        <CampoDeData
          valor={proximoPassoEm}
          aoMudar={(v) => {
            passoConfirmado.current = true;
            setProximoPassoEm(v);
          }}
          rotulo={t("Próxima ação em")}
          className="w-full"
        />
      </div>
      {venda?.lead_id && proximoPasso.trim() ? (
        <button
          type="button"
          disabled={virandoTarefa}
          onClick={() => void virarTarefa()}
          className="mt-2 text-sm font-medium text-primary hover:underline disabled:opacity-50"
        >
          {t("Transformar em tarefa")}
        </button>
      ) : null}
    </>
  );
  const compromissos = venda?.lead_id ? (
    <CompromissosDaOportunidade
      contactId={venda.contact_id}
      leadId={venda.lead_id}
      vendeu={["comprometida", "concluida", "recorrencia_ativa", "recorrencia_encerrada"].includes(
        statusAtual,
      )}
    />
  ) : null;
  const previsaoEditavel = (
    <CampoDeData
      valor={previsao}
      aoMudar={setPrevisao}
      rotulo={t("Previsão de fechamento")}
      className="w-full"
    />
  );
  const produtosDaVenda =
    !ehVenda && vendaFechada && vendaAtual ? (
      <Fase titulo={t("Produtos e serviços")} cor="orange">
        <ul className="grid gap-1 text-sm">
          {(vendaAtual.itens ?? []).map((i, k) => (
            <li key={i.id ?? k} className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{i.product_name}</span>
              <strong className="shrink-0 tabular-nums">{reais(i.amount_cents)}</strong>
            </li>
          ))}
        </ul>
      </Fase>
    ) : (
      <Fase titulo={ehVenda ? t("O que foi vendido") : t("Produtos e serviços")} cor="orange">
        {itens.map((it, i) => (
          <div
            key={i}
            className={cn(
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2",
              !valorNoPagamento && "sm:grid-cols-[1fr_9rem_auto]",
            )}
          >
            <SeletorEmPopup
              className={valorNoPagamento ? undefined : "col-span-2 sm:col-span-1"}
              rotulo={`${t("Produto")} ${i + 1}`}
              valor={it.produtoId}
              opcoes={produtos.map((p) => ({ id: p.id, rotulo: p.nome }))}
              placeholder={t("Escolha o produto cadastrado")}
              aoEscolher={(novo) => {
                const p = produtos.find((x) => x.id === novo);
                setItens((l) =>
                  l.map((x, k) =>
                    k === i
                      ? {
                          ...x,
                          produtoId: novo,
                          // O preço de tabela entra de partida; pode mudar (desconto, negociação).
                          valor:
                            x.valor === "" && p && p.valor > 0
                              ? textoDe(Math.round(p.valor * 100))
                              : x.valor,
                        }
                      : x,
                  ),
                );
              }}
            />
            {/* Um produto só: o valor dele é o do lançamento, no bloco Pagamento. */}
            {valorNoPagamento ? null : (
              <CampoDeMoeda
                valor={it.valor}
                aoMudar={(v) =>
                  setItens((l) => l.map((x, k) => (k === i ? { ...x, valor: v } : x)))
                }
                ariaLabel={`${t("Valor")} ${i + 1}`}
                className={CAMPO}
              />
            )}
            <button
              type="button"
              aria-label={t("Tirar item")}
              disabled={itens.length === 1}
              onClick={() => setItens((l) => l.filter((_, k) => k !== i))}
              className="grid h-9 w-9 grid-cols-1 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-error-fg disabled:opacity-30"
            >
              <Trash size={14} aria-hidden />
            </button>
          </div>
        ))}
        {produtos.length === 0 ? (
          <p className="rounded-lg bg-warning-bg px-3 py-2 text-xs text-warning-fg">
            {t(
              "Nenhum produto cadastrado ainda. Cadastre em Marketing › Produtos e ofertas: toda oportunidade é de um produto do catálogo.",
            )}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setItens((l) => [...l, { produtoId: "", valor: "" }])}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-secondary"
          >
            <Plus size={14} weight="bold" aria-hidden />
            {t("Vendeu mais alguma coisa?")}
          </button>
          {ehVenda && itensValidos.length > 1 ? (
            <p className="text-sm text-muted-foreground">
              {t("Ticket médio por produto")}:{" "}
              <strong className="tabular-nums">
                {reais(Math.round(total / itensValidos.length))}
              </strong>
            </p>
          ) : null}
          <p className="text-sm">
            {recorrente && parcelas.length > 0 ? t("Total (soma das parcelas)") : t("Total")}:{" "}
            <strong className="tabular-nums">
              {reais(
                recorrente && parcelas.length > 0
                  ? parcelas.reduce((a2, p) => a2 + centavos(p.valor), 0)
                  : total,
              )}
            </strong>
          </p>
        </div>
      </Fase>
    );
  const pagamentoDaVenda = (
    <Fase titulo={t("Pagamento")} cor="green">
      <div className="fi-raiz fi-stack" style={{ gap: 14 }} data-testid="lancamento-da-venda">
        <Field
          label={recorrente ? "Valor por mês" : "Valor da venda"}
          hint={!recorrente && itens.length > 1 ? "É a soma dos produtos acima." : undefined}
        >
          <ValorInput
            value={recorrente ? centavos(valorRascunho ?? valorMensal) : total}
            onChange={mudarValor}
            readOnly={!recorrente && itens.length > 1}
            disabled={recorrente && !recorrenciaAtiva}
            onBlur={() => {
              if (recorrente && comPrazo && valorRascunho !== null)
                aplicarContrato(mesesDoContrato);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !recorrente) return;
              e.preventDefault();
              if (comPrazo) aplicarContrato(mesesDoContrato);
              else aplicarRecorrencia();
            }}
          />
        </Field>

        <div className="fi-row fi-row--between">
          <span className="fi-label">É um contrato (paga todo mês)</span>
          <Switch
            checked={recorrente}
            onChange={mudarContrato}
            label="É um contrato (paga todo mês)"
          />
        </div>
        {confirmandoSemContrato ? (
          <div
            role="alert"
            className="grid gap-2 rounded-xl bg-warning-bg p-3 text-sm text-warning-fg"
          >
            <p>
              Deixar de ser contrato tira as parcelas previstas dos próximos meses, aqui e nas
              Finanças. As já recebidas ficam.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="fi-btn fi-btn--secondary"
                onClick={() => setConfirmandoSemContrato(false)}
              >
                Manter o contrato
              </button>
              <button type="button" className="fi-btn fi-btn--danger" onClick={tirarContrato}>
                Tirar o contrato
              </button>
            </div>
          </div>
        ) : null}

        {recorrente ? (
          <div
            className={`grid gap-3 rounded-xl border border-l-4 px-3 py-3 text-sm ${
              recorrenciaAtiva
                ? "border-l-emerald-500 bg-emerald-500/5"
                : "border-l-slate-400 bg-secondary/50"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {recorrenciaAtiva ? "Contrato ativo" : "Contrato encerrado"}
              </span>
              {recorrenciaAtiva ? (
                <button
                  type="button"
                  onClick={() => {
                    // Encerra: o histórico recebido fica; as parcelas ainda previstas saem.
                    setRecorrenciaAtiva(false);
                    setParcelas((l) => l.filter((p) => p.recebida));
                  }}
                  className="min-h-11 rounded-lg border border-red-500/50 bg-red-500/10 px-3 text-sm font-medium text-red-700! hover:bg-red-500/20 dark:text-red-300!"
                >
                  Encerrar contrato
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRecorrenciaAtiva(true)}
                  className="min-h-11 rounded-lg border px-3 text-sm font-medium hover:bg-secondary"
                >
                  Reativar contrato
                </button>
              )}
            </div>
            {recorrenciaAtiva ? (
              <Segmented
                block
                value={comPrazo ? "com" : "sem"}
                onChange={(v) => setComPrazo(v === "com")}
                options={[
                  { value: "com", label: "Com prazo" },
                  { value: "sem", label: "Sem prazo" },
                ]}
              />
            ) : null}
            <p className="text-sm text-muted-foreground">
              {recorrenciaAtiva
                ? comPrazo
                  ? "Todas as parcelas do prazo são criadas agora como previstas e já aparecem nas Finanças."
                  : "Todo mês o sistema cria a próxima parcela como prevista e avisa na véspera do vencimento."
                : "As parcelas já recebidas ficam no histórico. Nenhuma parcela nova é criada nem cobrada."}
            </p>
            {recorrenciaAtiva && comPrazo ? (
              <PrazoDoContrato
                texto={mesesTexto}
                aoDigitar={setMesesTexto}
                aoAplicar={aplicarContrato}
                escolhido={mesesDoContrato}
                parcelas={parcelas.map((p) => ({ ...p, cents: centavos(p.valor) }))}
              />
            ) : null}
            {recorrenciaAtiva && !comPrazo ? (
              <>
                <div className="grid gap-2">
                  <label className="grid gap-1">
                    <span className="text-sm text-muted-foreground">
                      {t("Manter quantos meses de previsão à frente")}
                    </span>
                    <SeletorEmPopup
                      rotulo={t("Meses à frente")}
                      valor={String(mesesRascunho)}
                      opcoes={Array.from({ length: 12 }, (_, k) => k + 1).map((n) => ({
                        id: String(n),
                        rotulo: n === 1 ? t("1 mês (a próxima parcela)") : `${n} ${t("meses")}`,
                      }))}
                      aoEscolher={(v) => setMesesRascunho(Number(v))}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={aplicarRecorrencia}
                  className="min-h-11 w-full rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white! hover:bg-emerald-700 sm:w-fit"
                >
                  {t("Aplicar e gerar as parcelas")}
                </button>
                {mesesRascunho !== mesesAFrente || valorRascunho !== null ? (
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    {t(
                      "Mudou os meses ou o valor? Clique em Aplicar para ver as parcelas e a previsão.",
                    )}
                  </p>
                ) : null}
                <p className="rounded-lg bg-background/70 px-3 py-2 text-sm">
                  <strong className="tabular-nums">{reais(previstoCents)}</strong> {t("a receber")}{" "}
                  ({abertasCont} {abertasCont === 1 ? t("parcela") : t("parcelas")}) ·{" "}
                  {t("já recebido")}{" "}
                  <strong className="tabular-nums">{reais(recebidoCents)}</strong>
                </p>
              </>
            ) : null}
          </div>
        ) : (
          <>
            <Segmented
              block
              value={emParcelas ? "parcelado" : "avista"}
              onChange={(v) => {
                setParcelado(v === "parcelado");
                dividirEm(v === "parcelado" ? Math.max(2, Number(qtd) || 2) : 1);
              }}
              options={[
                { value: "avista", label: "À vista" },
                { value: "parcelado", label: "Parcelado" },
              ]}
            />
            {emParcelas ? (
              <Field label="Número de parcelas" hint="De 2 a 120">
                <Input
                  inputMode="numeric"
                  value={qtd}
                  onChange={(e) => setQtd(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  onBlur={() => dividirEm(Math.max(2, Number(qtd) || 2))}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    dividirEm(Math.max(2, Number(qtd) || 2));
                  }}
                />
              </Field>
            ) : null}
          </>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="fi-field">
            <span className="fi-label">{rotuloDaData}</span>
            <CampoDeData
              valor={
                umaVez && parcelas[0]
                  ? ((pago ? parcelas[0].paid_on : null) ?? parcelas[0].due_on)
                  : primeiro
              }
              aoMudar={mudarData}
              rotulo={rotuloDaData}
              className="h-11 w-full"
            />
          </div>
          <div className="fi-field">
            <span className="fi-label">{t("Forma de pagamento")}</span>
            <SeletorDaFormaDePagamento valor={forma} aoEscolher={setForma} className="h-11" />
            {resumoDaTaxa ? <span className="fi-hint">{resumoDaTaxa}</span> : null}
          </div>
        </div>

        {umaVez ? (
          <div className="fi-field">
            <span className="fi-label">Situação</span>
            <Segmented
              block
              value={semParcela ? "interesse" : pago ? "pago" : "previsto"}
              onChange={mudarSituacao}
              options={[
                { value: "pago", label: "Pago" },
                { value: "previsto", label: "Previsto" },
                ...(semParcela ? [{ value: "interesse" as const, label: "Possível" }] : []),
              ]}
            />
            {semParcela && statusAtual !== "cancelada" ? (
              <span className="fi-hint">
                Possível venda, ainda não fechou: nada vai para as Finanças. Quando fechar, escolha
                Previsto ou Pago.
              </span>
            ) : null}
          </div>
        ) : parcelas.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-max text-sm max-sm:[&_:is(td,th):first-child]:pl-2 max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
              <thead className="bg-secondary/60 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">#</th>
                  <th className="px-3 py-2 text-left font-medium">{t("Vence em")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("Valor")}</th>
                  <th className="px-3 py-2 text-center font-medium">{t("Recebida")}</th>
                </tr>
              </thead>
              <tbody>
                {parcelas.map((p, i) => (
                  <tr key={i} className="border-t">
                    <td className="px-3 py-1 tabular-nums">{i + 1}</td>
                    <td className="px-2 py-1">
                      <CampoDeData
                        valor={p.due_on}
                        rotulo={`${t("Vencimento da parcela")} ${i + 1}`}
                        aoMudar={(dia) => {
                          editouParcelaRef.current = true;
                          setParcelas((l) =>
                            l.map((x, k) => (k === i ? { ...x, due_on: dia } : x)),
                          );
                        }}
                        className="h-11 max-sm:px-2 sm:h-9 max-sm:[&_svg]:hidden!"
                      />
                    </td>
                    <td className="px-2 py-1 text-right">
                      <CampoDeMoeda
                        valor={p.valor}
                        ariaLabel={`${t("Valor da parcela")} ${i + 1}`}
                        aoMudar={(v) => {
                          editouParcelaRef.current = true;
                          setParcelas((l) => l.map((x, k) => (k === i ? { ...x, valor: v } : x)));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            aplicarValorDaParcela(i);
                          }
                        }}
                        onBlur={() => aplicarValorDaParcela(i)}
                        className="fi-input w-28! px-2! text-right tabular-nums sm:w-32!"
                      />
                    </td>
                    <td className="px-3 py-1 text-center">
                      <CirculoDeRecebida
                        className="mx-auto size-6"
                        marcado={p.recebida}
                        rotulo={`${t("Parcela recebida")} ${i + 1}`}
                        aoMudar={(v) => marcarParcelaNoFormulario(i, v)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {recorrente
              ? "As parcelas aparecem aqui, cada uma com o vencimento e a marca de recebida."
              : "Informe o valor para as parcelas aparecerem aqui."}
          </p>
        )}
        {!recorrente && parcelas.length > 0 && Math.abs(diferenca) > 1 ? (
          <p role="alert" className="rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning-fg">
            {t("A soma das parcelas difere do total em")} {reais(Math.abs(diferenca))}.{" "}
            {t("As parcelas serão ajustadas ao total ao salvar.")}
          </p>
        ) : null}

        <Field label="Anotação (opcional)">
          <Textarea
            rows={2}
            autoAjuste
            maxLength={2000}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ex.: o que foi combinado sobre o pagamento"
          />
        </Field>

        {venda && podeVerFinancas ? (
          <a
            href={`/app/financas/clientes?cliente=${venda.contact_id}`}
            className="fi-btn fi-btn--secondary fi-btn--block"
          >
            Ver este cliente nas Finanças
          </a>
        ) : null}
      </div>
    </Fase>
  );
  const resumoDaVenda = (
    <ResumoDaVenda
      venda={vendaAtual}
      parcelas={parcelasDaVenda}
      antesDeAbrir={gravarPendente}
      // Na Ficha única, "fechar" recarrega; no pop-up, a consulta acima já traz a venda nova.
      aoMudar={embutir ? aoFechar : () => undefined}
    />
  );
  const somaDas = (status: ParcelaDaVenda["status"]) =>
    parcelasDaVenda.filter((p) => p.status === status).reduce((s, p) => s + p.amount_cents, 0);
  const numerosDaVenda = (
    <div className="grid grid-cols-3 gap-2 text-center" data-testid="numeros-da-oportunidade">
      {[
        [t("Valor pago"), reais(somaDas("recebida"))],
        [t("Em interesse"), reais(vendaFechada ? 0 : total)],
        [t("Valor previsto"), reais(somaDas("prevista"))],
      ].map(([r, v]) => (
        <div key={r} className="rounded-2xl border border-border bg-card/50 px-2 py-3">
          <div className="text-[11px] text-muted-foreground">{r}</div>
          <div className="text-sm font-semibold tabular-nums sm:text-base">{v}</div>
        </div>
      ))}
    </div>
  );
  const origemEditavel = (
    <>
      {origemAtual ? (
        <>
          <p className="text-xs text-muted-foreground">
            {t(
              "De onde veio esta oportunidade. É isto que leva o valor para a análise de landing pages e criativos.",
            )}
          </p>
          <OrigemEmCascata
            valor={origemAtual}
            aoMudar={setOrigemEditada}
            campanhas={opcoesDeOrigem.data?.campanhas ?? []}
            posicionamentos={opcoesDeOrigem.data?.posicionamentos ?? []}
            fontes={opcoesDeOrigem.data?.fontes ?? []}
            carregando={opcoesDeOrigem.isLoading}
          />
        </>
      ) : (
        <div className="h-16 animate-pulse rounded-lg bg-secondary" />
      )}
    </>
  );
  const camposDoFunilEditaveis =
    negocio?.camposDoFunil && negocio.camposDoFunil.length > 0 ? (
      <CustomFieldsEditor
        fields={negocio.camposDoFunil}
        value={camposDoNegocio}
        onChange={setCamposDoNegocio}
        mode="lead"
      />
    ) : null;
  const datasDaVenda = venda ? (
    <dl className="grid gap-x-4 gap-y-1 text-xs text-muted-foreground sm:col-span-2 sm:grid-cols-3">
      <div>
        <dt className="uppercase">{t("Criada em")}</dt>
        <dd className="text-sm text-foreground">
          {venda.created_at ? venda.created_at.slice(0, 10).split("-").reverse().join("/") : "—"}
        </dd>
      </div>
      <div>
        <dt className="uppercase">{t("Fechada em")}</dt>
        <dd className="text-sm text-foreground">
          {venda.closed_on ? venda.closed_on.slice(0, 10).split("-").reverse().join("/") : "—"}
        </dd>
      </div>
      <div>
        <dt className="uppercase">{t("Último pagamento")}</dt>
        <dd className="text-sm text-foreground">
          {venda.paid_on ? venda.paid_on.slice(0, 10).split("-").reverse().join("/") : "—"}
        </dd>
      </div>
    </dl>
  ) : null;
  const situacaoDoSalvar = (
    <span className="self-center text-xs text-muted-foreground" aria-live="polite">
      {auto === "salvando"
        ? t("Salvando…")
        : auto === "salvo"
          ? t("Salvo automaticamente")
          : auto === "erro"
            ? t("Não consegui salvar a última alteração")
            : ""}
    </span>
  );
  const avisos = (
    <>
      {faltaParaPago.length > 0 ? (
        <p
          role="alert"
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          {t(mensagemDaFalta(faltaParaPago))}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">
          {erro}
        </p>
      ) : null}
    </>
  );

  if (embutir) {
    return (
      <>
        {portais}
        {/* As partes só leem o rascunho guardado dentro dos cliques, nunca enquanto desenham. */}
        {/* eslint-disable-next-line react-hooks/refs */}
        {embutir({
          titulo: tituloEditavel,
          funil: venda?.funil ?? null,
          etapa: seletorDeEtapa,
          score,
          motivoDaPerda,
          responsavel: seletorDeResponsavel,
          proximoPasso: proximoPassoEditavel,
          compromissos,
          previsao: previsaoEditavel,
          lembrete: (
            <div className="grid gap-3">
              {camposDoLembrete}
              {lembreteAtivo || tarefaDoLembrete ? (
                <button
                  type="button"
                  disabled={lembreteAtivo && !lembreteDia}
                  onClick={() => void gravarAgora(gravarLembrete, t("Lembrete salvo"))}
                  className="h-11 w-fit rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {t("Salvar lembrete")}
                </button>
              ) : null}
            </div>
          ),
          comentarios: (
            <ComentarioRapido
              valor={notas}
              aoMudar={setNotas}
              aoSair={() => void gravarPendente()}
            />
          ),
          produtos: produtosDaVenda,
          venda: resumoDaVenda,
          numeros: numerosDaVenda,
          origem: (
            <div className="grid gap-3">
              {origemEditavel}
              {origemMudou ? (
                <button
                  type="button"
                  onClick={() => void gravarAgora(gravarOrigem, t("Origem salva"))}
                  className="h-11 w-fit rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {t("Salvar origem")}
                </button>
              ) : null}
            </div>
          ),
          camposDoFunil: camposDoFunilEditaveis,
          datas: datasDaVenda,
          avisos,
          situacao: situacaoDoSalvar,
          gravarPendente,
          marcarPerdida: () => setPerdendo(true),
          apagar: () => {
            if (
              window.confirm(
                t("Apagar este negócio? O cliente continua, e os totais dele serão recalculados."),
              )
            )
              void apagarOportunidade();
          },
        })}
      </>
    );
  }

  return (
    <>
      {portais}
      <Dialog open onOpenChange={(a) => !a && fechar()}>
        <DialogContent
          // Venda/oportunidade existente abre só para ler: sem foco no título, que levantaria o teclado.
          onOpenAutoFocus={venda ? (e) => e.preventDefault() : undefined}
          className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-3xl grid-cols-[minmax(0,1fr)] gap-4 overflow-x-hidden overflow-y-auto rounded-3xl bg-background p-4 sm:rounded-3xl sm:p-6"
        >
          {ehVenda ? (
            <div className="flex items-start justify-between gap-2 pr-8">
              <DialogTitle className="sr-only">
                {titulo ??
                  (venda ? nomeDaVenda(venda) || t("Editar oportunidade") : t("Nova oportunidade"))}
              </DialogTitle>
              {/* O título, editável em cima — o MESMO da oportunidade e da venda (muda um, muda o outro). */}
              {tituloEditavel}
            </div>
          ) : (
            <>
              <DialogTitle className="sr-only">
                {titulo ??
                  (venda ? nomeDaVenda(venda) || t("Editar oportunidade") : t("Nova oportunidade"))}
              </DialogTitle>
              {/* 1.1 · lembrete e lixeira no canto, acima do título (o X do painel vem logo depois). */}
              <div className="flex min-h-9 items-center justify-end gap-1 pr-9">
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label={t("Lembrete")}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-secondary ${
                        lembreteAtivo ? "border-primary/60 bg-primary/10 text-primary" : ""
                      }`}
                    >
                      <Bell size={14} aria-hidden />
                      {lembreteAtivo && lembreteDia
                        ? lembreteDia.split("-").reverse().join("/")
                        : t("Lembrete")}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-80 space-y-3 p-3">
                    {camposDoLembrete}
                  </PopoverContent>
                </Popover>
                {venda ? (
                  <button
                    type="button"
                    aria-label={t("Apagar oportunidade")}
                    title={t("Apagar oportunidade")}
                    onClick={() => {
                      if (
                        window.confirm(
                          t("Apagar esta oportunidade? Os totais do cliente serão recalculados."),
                        )
                      ) {
                        void apagarOportunidade();
                      }
                    }}
                    className="grid h-9 w-9 place-items-center rounded-lg text-error-fg hover:bg-error-bg"
                  >
                    <Trash size={16} aria-hidden />
                  </button>
                ) : null}
              </div>
              {/* 1 · o título (Cliente + Produto): o MESMO da oportunidade e da venda. */}
              {tituloEditavel}
            </>
          )}
          <DialogDescription className={ehVenda ? "text-sm text-muted-foreground" : "sr-only"}>
            {titulo
              ? titulo
              : ehVenda
                ? t("Mude o que precisar e toque em Salvar. O Financeiro acompanha.")
                : t("Os produtos de interesse e o andamento desta oportunidade.")}
          </DialogDescription>

          {ehVenda ? (
            <>
              <Fase titulo={t("Quem vendeu")} cor="purple">
                {seletorDeResponsavel}
              </Fase>
            </>
          ) : null}

          {ehVenda ? null : (
            <>
              {/* 2 · o cliente: um toggle com celular, e-mail e campos; atalhos de ícone no fim do campo. */}
              <div className="grid grid-cols-1 gap-1">
                {venda || (contatoInicial && contato === contatoInicial.contact_id) ? (
                  <ClienteDaOportunidade
                    contactId={venda?.contact_id ?? contatoInicial!.contact_id}
                    nome={venda?.cliente?.nome ?? contatoInicial?.nome ?? ""}
                  />
                ) : (
                  <>
                    <span className="text-xs text-muted-foreground">{t("Cliente")}</span>
                    {clienteEscolhido ? (
                      <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm">
                        <span>{clienteEscolhido.nome}</span>
                        <button
                          type="button"
                          className="text-xs text-primary underline"
                          onClick={() => setContato("")}
                        >
                          {t("Trocar")}
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          value={busca}
                          onChange={(e) => setBusca(e.target.value)}
                          placeholder={t("Buscar cliente por nome ou telefone")}
                          aria-label={t("Buscar cliente")}
                          className={CAMPO}
                        />
                        {sugestoes.length > 0 ? (
                          <ul className="grid grid-cols-1 gap-1 rounded-xl border p-1">
                            {sugestoes.map((c) => (
                              <li key={c.contact_id}>
                                <button
                                  type="button"
                                  onClick={() => setContato(c.contact_id)}
                                  className="flex w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-secondary"
                                >
                                  <span className="truncate">{c.nome}</span>
                                  <span className="shrink-0 text-xs text-muted-foreground">
                                    {c.telefone}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    )}
                  </>
                )}
              </div>

              {/* 3 · funil, etapa (tag colorida e editável), score e, se perdida, o motivo. */}
              <Fase
                titulo={t("Funil e status")}
                cor="blue"
                acao={
                  venda?.lead_id ? (
                    <button
                      type="button"
                      onClick={() => setRegistrandoAcao(true)}
                      data-testid="registro-de-acao"
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-medium whitespace-nowrap hover:bg-secondary"
                    >
                      <Plus size={14} aria-hidden />
                      {t("Registro de ação")}
                    </button>
                  ) : null
                }
              >
                {!venda && funis && funis.length > 0 ? (
                  <div className="grid gap-1">
                    <span className="text-xs text-muted-foreground">{t("Funil")}</span>
                    <SeletorEmPopup
                      rotulo={t("Funil")}
                      valor={funilNovo}
                      opcoes={funis.map((f) => ({ id: f.id, rotulo: f.nome }))}
                      aoEscolher={setFunilNovo}
                    />
                  </div>
                ) : null}
                {venda?.funil || negocio ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Funnel size={14} aria-hidden />
                      {venda?.funil ?? "—"}
                    </span>
                    {seletorDeEtapa}
                  </div>
                ) : null}
                {score}
                {motivoDaPerda}
              </Fase>

              {/* 4 · o responsável. */}
              <Fase titulo={t("Responsável")} cor="purple">
                {seletorDeResponsavel}
              </Fase>

              {/* 4b · próximos passos e a data (entre o responsável e os compromissos). */}
              <Fase titulo={t("Próximos passos")} cor="purple">
                {proximoPassoEditavel}
              </Fase>

              {/* 5 e 6 · compromissos e tarefas, como no Início; o que nasce aqui já leva cliente e oportunidade. */}
              {venda?.lead_id ? (
                <>
                  <Fase titulo={t("Compromissos")} cor="blue">
                    {compromissos}
                  </Fase>
                  <Fase titulo={t("Tarefas")} cor="yellow">
                    <TarefasDaOportunidade contactId={venda.contact_id} leadId={venda.lead_id} />
                  </Fase>
                </>
              ) : null}

              {/* 7 · previsão de fechamento (a venda — produtos, serviços e pagamento — vem logo abaixo). */}
              <Fase titulo={t("Previsão de fechamento")} cor="purple">
                {previsaoEditavel}
              </Fase>
            </>
          )}

          {produtosDaVenda}

          {/* Na venda, o mesmo formulário de uma entrada nas Finanças (cada parcela é um lançamento
              de entrada lá). Na oportunidade, só como ela está e onde se lança. */}
          {ehVenda ? pagamentoDaVenda : resumoDaVenda}

          {/* 7 · números principais da venda. */}
          {ehVenda ? null : numerosDaVenda}

          {ehVenda ? (
            venda?.lead_id ? (
              <Fase titulo={t("Anotações da oportunidade")} cor="gray">
                <AnotacoesDoLead
                  contactId={venda.contact_id}
                  leadId={venda.lead_id}
                  podeEditar
                  semBloco
                />
              </Fase>
            ) : null
          ) : (
            <>
              {/* 9 · anotações: as mesmas do perfil do lead, só desta oportunidade. */}
              {venda?.lead_id ? (
                <Fase titulo={t("Anotações")} cor="gray">
                  <AnotacoesDoLead
                    contactId={venda.contact_id}
                    leadId={venda.lead_id}
                    podeEditar
                    semBloco
                  />
                </Fase>
              ) : null}

              {/* 10 · tags: do cliente (o lead), com o mesmo editor do Inbox. */}
              {venda ? <TagsDoCliente contactId={venda.contact_id} /> : null}

              {/* 11 · origem, em toggle. */}
              {leadDaVenda ? (
                <BlocoRecolhivel titulo={t("Origem")}>
                  <div className="grid gap-3 p-4 pt-0">{origemEditavel}</div>
                </BlocoRecolhivel>
              ) : null}

              {negocio?.camposDoFunil && negocio.camposDoFunil.length > 0 ? (
                <BlocoRecolhivel titulo={t("Campos do funil")}>
                  <div className="p-4 pt-0">{camposDoFunilEditaveis}</div>
                </BlocoRecolhivel>
              ) : null}

              <BlocoRecolhivel titulo={t("Detalhes da oportunidade")}>
                <div className="p-4 pt-0">
                  <div className="grid gap-3 sm:grid-cols-2">{datasDaVenda}</div>
                </div>
              </BlocoRecolhivel>

              {/* Atividade: tudo o que aconteceu nesta oportunidade (o histórico, filtrado por ela). */}
              {venda?.lead_id ? (
                <AtividadeDaOportunidade leadId={venda.lead_id} contactId={venda.contact_id} />
              ) : null}
            </>
          )}

          {avisos}

          <div className="flex flex-wrap justify-between gap-2 pt-1">
            {ehVenda && venda?.lead_id && statusAtual !== "cancelada" ? (
              <button
                type="button"
                onClick={() => setCancelandoStatus(true)}
                className="h-11 rounded-xl px-3 text-sm font-medium text-error-fg hover:bg-error-bg"
              >
                {t("Cancelar a venda")}
              </button>
            ) : (
              situacaoDoSalvar
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={fechar}
                className="h-11 rounded-xl border px-4 text-sm font-medium hover:bg-secondary"
              >
                {ehVenda ? t("Voltar") : t("Cancelar")}
              </button>
              <button
                type="button"
                disabled={!valido || salvando}
                onClick={() => void salvar()}
                className="h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {salvando ? t("Salvando…") : ehVenda ? t("Salvar venda") : t("Salvar oportunidade")}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
