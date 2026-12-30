"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import type { ClienteDaLista } from "@/app/api/v1/clientes/route";
import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { ComentarioRapido } from "@/components/clientes/ComentarioRapido";
import { CompromissosDoLead } from "@/components/agenda/CompromissosDoLead";
import { BotaoWhatsApp } from "@/components/clientes/BotaoWhatsApp";
import { MenuDaFichaUnica } from "@/components/clientes/MenuDaFichaUnica";
import { RegistrarAcaoEmMassaDialog } from "@/components/clientes/RegistrarAcaoEmMassaDialog";
import { ResultadoRapidoDaLigacao } from "@/components/clientes/ResultadoRapidoDaLigacao";
import { AnotacoesDoLead } from "@/components/contacts/ficha/AnotacoesDoLead";
import {
  AvisoDeNaoSalvoProvider,
  useSairComAviso,
} from "@/components/contacts/ficha/AvisoDeNaoSalvo";
import { BlocoDaFicha, CampoLido, EstiloDosBlocos } from "@/components/contacts/ficha/BlocoDaFicha";
import { CadastroDoLead } from "@/components/contacts/ficha/CadastroDoLead";
import { CampoInline } from "@/components/contacts/ficha/CampoInline";
import { CamposPersonalizadosDoLead } from "@/components/contacts/ficha/CamposPersonalizadosDoLead";
import { TagsDoLead } from "@/components/contacts/ficha/TagsDoLead";
import { UltimasAcoesDoLead } from "@/components/contacts/ficha/UltimasAcoesDoLead";
import { PropostasDeDado } from "@/components/contacts/PropostasDeDado";
import { TimelineView } from "@/components/contacts/TimelineView";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { AbrirConversaDoLead } from "@/components/kanban/AbrirConversaDoLead";
import { telefoneE164 } from "@/components/leads/FichaDoLead";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NumeroQueCabe } from "@/components/ui/NumeroQueCabe";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { TarefasDaOportunidade } from "@/components/vendas/BlocosDaOportunidade";
import { DialogoDaVenda, type PartesDaOportunidade } from "@/components/vendas/DialogoDaVenda";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useContact } from "@/hooks/contacts/useContact";
import { useHierarquiaDoAnuncio } from "@/hooks/contacts/useHierarquiaDoAnuncio";
import { useUpdateContact } from "@/hooks/contacts/useUpdateContact";
import { useT } from "@/hooks/i18n/useT";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useDefaultPipeline } from "@/hooks/pipelines/useDefaultPipeline";
import { abrirNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { apiClient } from "@/lib/api/client";
import { ROLE_RANK } from "@/lib/auth/types";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { COR_DO_CICLO, ehCicloDeVida, ROTULO_DO_CICLO } from "@/lib/ciclo-de-vida";
import { criarNegocio } from "@/lib/clientes/criar-negocio";
import { parcelasVivas } from "@/lib/crm/venda-simples";
import { pedirNovaVenda, pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";
import { negocioAtual } from "@/lib/clientes/negocio-atual";
import { copyToClipboard } from "@/lib/clipboard";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";
import { origemDoContato } from "@/lib/leads/origem-do-contato";
import { moedaDoNumero } from "@/lib/marketing/produtos-csv";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import type { ResultadoDaProspeccao } from "@/lib/leads/config-de-prospeccao";
import type { Contact } from "@/lib/types/contacts";
import { ATALHO_ANTERIOR, ATALHO_PROXIMO, direcaoDoAtalho } from "@/lib/ui/atalho-de-navegacao";
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  ChatCircle,
  CheckSquare,
  Copy,
  CurrencyDollar,
  NotePencil,
  PencilSimple,
  Phone,
  Plus,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  nomeDaVenda,
  valorPagoDaVenda,
  valorPrevistoDaVenda,
  type StatusDaVenda,
  type Venda,
} from "@/lib/vendas";
import { servidorDeVideo } from "@/lib/video/jitsi";

export type AbaDaFicha = "atendimento" | "vendas" | "dados" | "historico";
const ABAS: ReadonlyArray<{ id: AbaDaFicha; rotulo: string }> = [
  { id: "atendimento", rotulo: "Atendimento" },
  { id: "vendas", rotulo: "Vendas" },
  { id: "dados", rotulo: "Dados" },
  { id: "historico", rotulo: "Histórico" },
];

const ROTULO_DA_VENDA: Record<StatusDaVenda, string> = {
  interesse: "Possível venda",
  comprometida: "Previsto",
  concluida: "Pago",
  recorrencia_ativa: "Recorrência ativa",
  recorrencia_encerrada: "Recorrência encerrada",
  cancelada: "Cancelado",
};
const COR_DA_VENDA: Record<StatusDaVenda, CorDaOpcao> = {
  interesse: "blue",
  comprometida: "yellow",
  concluida: "green",
  recorrencia_ativa: "blue",
  recorrencia_encerrada: "brown",
  cancelada: "gray",
};

const reais = (centavos: number) => moedaDoNumero(centavos / 100);
const dia = (iso: string | null | undefined) =>
  iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—";
const BOTAO =
  "inline-flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border bg-card px-2 text-sm font-medium hover:bg-secondary sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3";

const SETA =
  "grid size-11 place-items-center rounded-xl border bg-card text-foreground hover:bg-secondary disabled:opacity-40";

interface Props {
  /** O cliente como a lista o vê (já traz negócios, tentativas, LTV…): a ficha acompanha a lista. */
  cliente: ClienteDaLista;
  /** O negócio em que a ficha abre; sem ele, o atual do cliente. */
  negocioInicial?: string | null;
  abaInicial?: AbaDaFicha;
  /** Os selos que a lista já calculou para cada negócio. */
  radarDe: (leadId: string) => { rotulo: string; cor: CorDaOpcao } | null;
  cadenciaDe: (leadId: string) => string | null;
  nomeDaCampanha: (id: string | null) => string;
  /** Os botões de resultado da ligação, como estão em "Configurar a prospecção". */
  resultadosDaLigacao: readonly ResultadoDaProspeccao[];
  etapasDoFunil: (funilId: string) => ReadonlyArray<{ id: string; rotulo: string }>;
  /** O lugar deste cliente na lista da tela, para ir ao próximo e voltar sem fechar a ficha. */
  navegacao?: {
    posicao: number;
    total: number;
    aoIr: (passo: 1 | -1, aba: AbaDaFicha) => void;
  };
  aoFechar: () => void;
}

/**
 * A FICHA ÚNICA DO CLIENTE: um pop-up largo com tudo da pessoa e do negócio dela, em quatro abas —
 * Atendimento (o dia a dia), Vendas (o dinheiro), Dados (o cadastro) e Histórico. Quem tem um
 * negócio só nem percebe que ele existe; com dois ou mais, um seletor no alto troca de negócio.
 *
 * Os campos do negócio são os do `DialogoDaVenda` (mesmas contas, mesma gravação automática), só
 * que distribuídos pelas abas.
 */
export function FichaUnica(props: Props) {
  return (
    <AvisoDeNaoSalvoProvider>
      <FichaAberta {...props} />
    </AvisoDeNaoSalvoProvider>
  );
}

function FichaAberta(props: Props) {
  const { cliente, negocioInicial = null, abaInicial = "atendimento", navegacao, aoFechar } = props;
  const t = useT();
  const queryClient = useQueryClient();
  const sairComAviso = useSairComAviso();
  const contactId = cliente.contact_id;
  const contato = useContact(contactId);
  const [aba, setAba] = useState<AbaDaFicha>(abaInicial);
  const [escolhido, setEscolhido] = useState<string | null>(negocioInicial);
  /** Sobe quando os dados mudaram por fora do formulário: ele é montado de novo com os atuais. */
  const [versao, setVersao] = useState(0);
  const vendas = useQuery({
    queryKey: ["vendas-do-cliente", contactId],
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: Venda[] } }>(`/api/v1/vendas?contato=${contactId}`))
        .data.vendas,
  });
  const lista = vendas.data ?? [];
  const atual = negocioAtual(cliente.participacoes);
  const venda =
    lista.find((v) => v.id === escolhido) ??
    lista.find((v) => v.id === atual?.lead_id) ??
    lista[0] ??
    null;

  async function recarregar() {
    await queryClient.invalidateQueries({ queryKey: ["vendas-do-cliente", contactId] });
    await queryClient.invalidateQueries();
    setVersao((v) => v + 1);
  }
  async function novoNegocio(proximaAba?: AbaDaFicha) {
    try {
      // Com um negócio anterior, o novo herda a origem e o responsável dele.
      const base = venda ?? lista[0];
      const id = base
        ? (
            await apiClient.post<{ data: { lead_id: string } }>(
              `/api/v1/leads/${base.id}/venda-adicional`,
              {},
            )
          ).data.lead_id
        : await criarNegocio({
            contactId,
            nome: cliente.nome,
            responsavelId: cliente.dono_user_id,
          });
      await recarregar();
      setEscolhido(id);
      if (proximaAba) setAba(proximaAba);
      toast.success(t("Negócio novo aberto"));
    } catch (e) {
      showApiError(e);
    }
  }
  async function mudarDono(id: string) {
    try {
      await apiClient.post("/api/v1/clientes/lote", {
        action: "dono",
        contact_ids: [contactId],
        user_id: id || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["contato-ciclo", contactId] });
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      showApiError(e);
    }
  }

  const caixa = useRef<HTMLDivElement>(null);
  const irPara = (passo: 1 | -1) => {
    if (!navegacao) return;
    const { posicao, total, aoIr } = navegacao;
    if (posicao + passo < 1 || posicao + passo > total) return;
    // Sair do campo grava o que foi digitado neste cliente, antes de trocar para o outro.
    const campo = document.activeElement;
    if (campo instanceof HTMLElement && caixa.current?.contains(campo)) campo.blur();
    sairComAviso(() => aoIr(passo, aba));
  };
  const irParaRef = useRef(irPara);
  useEffect(() => {
    irParaRef.current = irPara;
  });
  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => {
      const direcao = direcaoDoAtalho(e);
      if (direcao === 0) return;
      e.preventDefault();
      // Outra janela por cima da ficha (nova venda, reunião, uma lista aberta): ela vem primeiro.
      const janela = (e.target as HTMLElement | null)?.closest?.(
        "[role='dialog'], [role='alertdialog']",
      );
      if (janela && janela !== caixa.current) return;
      if (!janela && document.querySelectorAll("[role='dialog'], [role='alertdialog']").length > 1)
        return;
      irParaRef.current(direcao);
    };
    document.addEventListener("keydown", aoTecla);
    return () => document.removeEventListener("keydown", aoTecla);
  }, []);

  const contact = contato.data?.data;
  const corpo = (partes: PartesDaOportunidade | null) =>
    contact ? (
      <Corpo
        {...props}
        contact={contact}
        venda={venda}
        vendas={lista}
        partes={partes}
        aba={aba}
        aoMudarAba={setAba}
        aoEscolherNegocio={(id) => setEscolhido(id)}
        aoRecarregar={recarregar}
        aoCriarNegocio={novoNegocio}
        aoMudarDono={mudarDono}
      />
    ) : null;

  return (
    <Dialog open onOpenChange={(a) => !a && sairComAviso(aoFechar)}>
      <DialogContent
        ref={caixa}
        // Abre para ler: sem foco no primeiro campo, que levantaria o teclado no celular.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex h-[94dvh] max-h-[94dvh] w-[calc(100vw-1rem)] max-w-5xl flex-col gap-0 overflow-hidden bg-background p-0 sm:w-[calc(100vw-3rem)] [&>button]:z-40"
      >
        <DialogTitle className="sr-only">{cliente.nome}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("Tudo do cliente: atendimento, vendas, dados e histórico.")}
        </DialogDescription>
        {navegacao ? (
          <div
            role="group"
            aria-label={t("Trocar de cliente")}
            className="absolute top-1.5 right-12 z-40 flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => irPara(-1)}
              disabled={navegacao.posicao <= 1}
              aria-label={t("Cliente anterior")}
              title={`${t("Cliente anterior")} (${ATALHO_ANTERIOR})`}
              aria-keyshortcuts={ATALHO_ANTERIOR}
              className={SETA}
            >
              <ArrowLeft size={16} weight="bold" aria-hidden />
            </button>
            <span className="min-w-12 text-center text-sm text-muted-foreground tabular-nums max-sm:hidden">
              {navegacao.posicao} {t("de")} {navegacao.total}
            </span>
            <button
              type="button"
              onClick={() => irPara(1)}
              disabled={navegacao.posicao >= navegacao.total}
              aria-label={t("Próximo cliente")}
              title={`${t("Próximo cliente")} (${ATALHO_PROXIMO})`}
              aria-keyshortcuts={ATALHO_PROXIMO}
              className={SETA}
            >
              <ArrowRight size={16} weight="bold" aria-hidden />
            </button>
          </div>
        ) : null}
        {contato.isError || vendas.isError ? (
          <div className="m-4 rounded-2xl border bg-card p-4 pr-12 text-sm text-error-fg">
            {t("Não foi possível abrir a ficha. Feche e tente de novo.")}
          </div>
        ) : !contact || vendas.isLoading ? (
          <div className="grid gap-3 p-4 pt-14" aria-busy="true" aria-label={t("Carregando")}>
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-12 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
          </div>
        ) : venda ? (
          <DialogoDaVenda
            key={`${venda.id}:${versao}`}
            venda={venda}
            contatoInicial={{ contact_id: contactId, nome: cliente.nome }}
            clientes={[]}
            aoSalvar={async () => true}
            aoFechar={() => void recarregar()}
            // Um responsável só: enquanto houver um negócio, quem cuida dele cuida da pessoa.
            aoTrocarResponsavel={(id) => {
              if (cliente.participacoes.length <= 1) void mudarDono(id);
            }}
            embutir={corpo}
          />
        ) : (
          corpo(null)
        )}
      </DialogContent>
    </Dialog>
  );
}

function Cartao({
  titulo,
  acao,
  children,
}: {
  titulo: string;
  acao?: ReactNode;
  children: ReactNode;
}) {
  return (
    <EstiloDosBlocos.Provider value="cartao">
      <BlocoDaFicha titulo={titulo} acao={acao}>
        {children}
      </BlocoDaFicha>
    </EstiloDosBlocos.Provider>
  );
}

function Corpo({
  cliente,
  contact,
  venda,
  vendas,
  partes,
  aba,
  aoMudarAba,
  aoEscolherNegocio,
  aoRecarregar,
  aoCriarNegocio,
  aoMudarDono,
  radarDe,
  cadenciaDe,
  nomeDaCampanha,
  resultadosDaLigacao,
  etapasDoFunil,
  navegacao,
}: Props & {
  contact: Contact;
  venda: Venda | null;
  vendas: Venda[];
  partes: PartesDaOportunidade | null;
  aba: AbaDaFicha;
  aoMudarAba: (aba: AbaDaFicha) => void;
  aoEscolherNegocio: (id: string) => void;
  aoRecarregar: () => Promise<void>;
  aoCriarNegocio: (aba?: AbaDaFicha) => Promise<void>;
  aoMudarDono: (id: string) => Promise<void>;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { user, activeOrg } = useAuth();
  const contactId = contact.id;
  const temInbox = usePlanoAbre("/app/inbox");
  const posto = activeOrg ? ROLE_RANK[activeOrg.role] : 0;
  const plataforma = user.is_platform_admin && !user.support;
  const soLeitura = contact.is_anonymized || user.support?.access_mode === "support_readonly";
  const podeEditar = !soLeitura && posto >= ROLE_RANK.agent;
  const podeGerir = !soLeitura && (plataforma || posto >= ROLE_RANK.manager);
  const ehAdmin = !soLeitura && (plataforma || posto >= ROLE_RANK.admin);

  const atualizar = useUpdateContact(contactId);
  const membros = useAssignableMembers(true);
  const [acaoAberta, setAcaoAberta] = useState(false);
  const [pedidoDeTarefa, setPedidoDeTarefa] = useState(0);
  const [pedidoDeNota, setPedidoDeNota] = useState(false);
  const [comentario, setComentario] = useState("");
  // Aba já visitada fica montada (escondida): o que foi digitado não se perde ao trocar.
  const [visitadas, setVisitadas] = useState<ReadonlySet<AbaDaFicha>>(new Set([aba]));
  const [agora] = useState(() => Date.now());
  const rolagem = useRef<HTMLDivElement>(null);
  const inicioDasAbas = useRef<HTMLDivElement>(null);

  const irPara = (nova: AbaDaFicha) => {
    setVisitadas((v) => new Set([...v, nova]));
    aoMudarAba(nova);
    // No celular o alto da ficha ocupa a tela: tocar numa aba já leva ao conteúdo dela.
    const rolo = rolagem.current;
    if (rolo && rolo.clientWidth < 640 && inicioDasAbas.current) {
      const alvo = inicioDasAbas.current.offsetTop - 56;
      if (rolo.scrollTop < alvo) rolo.scrollTo({ top: alvo, behavior: "smooth" });
    }
  };
  /** Vai para a aba e rola até o bloco pedido por um dos botões do alto. */
  const irParaBloco = (nova: AbaDaFicha, id: string) => {
    irPara(nova);
    setTimeout(
      () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      60,
    );
  };

  const p = cliente.participacoes.find((x) => x.lead_id === venda?.id) ?? null;
  const aberto = p ? p.status === "open" : (venda?.lead_status ?? null) === "open";
  const abertos = cliente.participacoes.filter((x) => x.status === "open").length;
  const radar = p && aberto ? radarDe(p.lead_id) : null;
  const cadencia = p ? cadenciaDe(p.lead_id) : null;
  const nome = contact.name ?? contact.display_name ?? cliente.nome;
  const telefone = contact.phone_number;
  const instagram = contact.custom_fields?.link_instagram;

  const pipeline = useDefaultPipeline(Boolean(activeOrg));
  const camposDefinidos = camposDoFunil(pipeline.data?.pipeline.settings ?? null);
  const metadata = (contact.source_metadata ?? {}) as Record<string, unknown>;
  const temAnuncio = typeof metadata.ad_id === "string" && metadata.ad_id.trim() !== "";
  const hierarquia = useHierarquiaDoAnuncio(
    contactId,
    temAnuncio && typeof metadata.campaign_name !== "string",
  );
  const origem = origemDoContato(
    hierarquia.data
      ? { ...(contact.source_metadata ?? {}), ...hierarquia.data }
      : contact.source_metadata,
    contact.source,
  );
  const melhorHorario = useQuery({
    queryKey: ["melhor-horario", contactId],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { melhor: { faixa: string; base: number } | null } }>(
          `/api/v1/contacts/${contactId}/melhor-horario`,
        )
      ).data.melhor,
  });

  /** O comentário mora no negócio: quem ainda não tem um ganha o primeiro (como na lista). */
  async function comentarSemNegocio() {
    if (!comentario.trim()) return;
    try {
      const id = await criarNegocio({
        contactId,
        nome,
        responsavelId: cliente.dono_user_id,
      });
      await apiClient.patch(`/api/v1/vendas/${id}`, { notes: comentario.trim() });
      await aoRecarregar();
    } catch (e) {
      showApiError(e);
    }
  }
  async function gravarContato(corpo: Record<string, unknown>): Promise<boolean> {
    try {
      await atualizar.mutateAsync(corpo);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      return true;
    } catch {
      return false; // o hook já avisou
    }
  }
  async function alternarMql() {
    try {
      await apiClient.put(`/api/v1/contacts/${contactId}/qualificacao`, {
        is_mql: !cliente.is_mql,
      });
      await queryClient.invalidateQueries({ queryKey: ["qualificacao-do-lead", contactId] });
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      showApiError(e);
    }
  }
  async function copiar(texto: string, aviso: string) {
    if (await copyToClipboard(texto)) toast.success(aviso);
    else toast.error(t("Não consegui copiar. Selecione o texto e copie à mão."));
  }
  const copiador = (texto: string, rotulo: string, aviso: string) => (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={() => void copiar(texto, aviso)}
      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground sm:size-8"
    >
      <Copy size={15} aria-hidden />
    </button>
  );

  const horasSemResposta =
    p && aberto
      ? Math.max(
          0,
          Math.floor((agora - new Date(p.ultima_atividade ?? p.criado_em).getTime()) / 3_600_000),
        )
      : null;
  const tempo = (horas: number) =>
    horas < 48 ? `${horas}h` : `${Math.floor(horas / 24)} ${t("dias")}`;
  const horasNaEtapa = p?.entrou_na_etapa_em
    ? Math.max(0, Math.floor((agora - new Date(p.entrou_na_etapa_em).getTime()) / 3_600_000))
    : null;

  // As contas da pessoa inteira (todos os negócios), as mesmas da lista.
  const pagas = vendas.filter((v) => {
    const parcelas = (v.parcelas ?? []).filter((x) => x.status !== "cancelada");
    if (parcelas.length === 0) return v.status === "concluida";
    return parcelas.some((x) => x.status === "recebida");
  });
  const ticket =
    pagas.length > 0 ? Math.round(pagas.reduce((s, v) => s + v.amount_cents, 0) / pagas.length) : 0;
  // Venda ainda em interesse não é dinheiro a receber.
  const aReceber = vendas
    .filter((v) => v.status !== "interesse")
    .reduce((s, v) => s + valorPrevistoDaVenda(v), 0);
  const nomeDoNegocio = (v: Venda) => nomeDaVenda(v) || v.funil || t("Negócio");

  /** "Venda": fecha o negócio aberto que ainda não tem venda; nos outros casos, lança uma nova. */
  const lancarVenda = async () => {
    await partes?.gravarPendente();
    const aoGravar = () => void aoRecarregar();
    if (venda && aberto && parcelasVivas(venda).length === 0)
      pedirPagamentoDaOportunidade(venda.id, undefined, aoGravar);
    else pedirNovaVenda({ cliente: { id: contactId, nome }, aoGravar });
  };
  const convite = (texto: string) => (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{texto}</p>
      {podeEditar ? (
        <button
          type="button"
          onClick={() => void aoCriarNegocio()}
          className="inline-flex h-11 w-fit items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          <Plus size={15} weight="bold" aria-hidden />
          {venda ? t("Abrir negócio novo") : t("Definir próxima ação")}
        </button>
      ) : null}
    </div>
  );

  const painel = (id: AbaDaFicha, conteudo: () => ReactNode) =>
    visitadas.has(id) || aba === id ? (
      <div
        role="tabpanel"
        aria-label={t(ABAS.find((a) => a.id === id)!.rotulo)}
        hidden={aba !== id}
        className={cn("min-w-0 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:p-6", aba === id && "grid")}
        data-testid={`ficha-${id}`}
      >
        {conteudo()}
      </div>
    ) : null;

  return (
    <div
      ref={rolagem}
      className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      data-testid="ficha-unica"
    >
      {/* O nome fica sempre à vista; o X do pop-up mora no canto desta faixa. */}
      <div
        className={cn(
          "sticky top-0 z-30 flex h-14 items-center gap-2 bg-background pr-12 pl-4 sm:pl-6",
          navegacao && "pr-38 sm:pr-56",
        )}
      >
        <CampoInline
          valor={nome}
          placeholder={t("Adicionar nome")}
          rotulo={t("Nome")}
          podeEditar={podeEditar}
          classeDoTexto="text-lg font-bold text-foreground"
          className="max-w-full min-w-0"
          aoSalvar={(novo) => (novo ? gravarContato({ name: novo }) : false)}
        />
        {contact.is_blocked ? <Etiqueta cor="red">{t("Bloqueado")}</Etiqueta> : null}
        {contact.is_personal ? <Etiqueta cor="gray">{t("Pessoal")}</Etiqueta> : null}
        {contact.is_anonymized ? <Etiqueta cor="red">{t("Anonimizado")}</Etiqueta> : null}
        <span className="ml-auto max-sm:hidden">{partes?.situacao}</span>
      </div>

      <div className="grid gap-3 px-4 pb-4 sm:px-6">
        <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-2 sm:p-4">
          <div className="grid min-w-0 content-start gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <CampoInline
                valor={telefone ? phoneForDisplay(telefone) : ""}
                placeholder={t("Adicionar telefone")}
                rotulo={t("Telefone")}
                type="tel"
                inputMode="tel"
                podeEditar={podeEditar}
                className="max-w-52"
                aoSalvar={(novo) => {
                  const fone = telefoneE164(novo);
                  return fone ? gravarContato({ phone_number: fone }) : false;
                }}
              />
              {telefone
                ? copiador(phoneForDisplay(telefone), t("Copiar telefone"), t("Telefone copiado"))
                : null}
            </div>
            <div className="flex min-w-0 items-center gap-1.5">
              <CampoInline
                valor={contact.email ?? ""}
                placeholder={t("Adicionar e-mail")}
                rotulo={t("E-mail")}
                type="email"
                inputMode="email"
                podeEditar={podeEditar}
                classeDoTexto="break-all"
                className="max-w-72"
                aoSalvar={(novo) => (novo ? gravarContato({ email: novo }) : false)}
              />
              {contact.email
                ? copiador(contact.email, t("Copiar e-mail"), t("E-mail copiado"))
                : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {ehCicloDeVida(cliente.ciclo_de_vida) ? (
                <span title={cliente.ciclo_motivo ?? undefined}>
                  <Etiqueta ponto cor={COR_DO_CICLO[cliente.ciclo_de_vida]}>
                    {t(ROTULO_DO_CICLO[cliente.ciclo_de_vida])}
                  </Etiqueta>
                </span>
              ) : null}
              {cliente.is_mql ? (
                <Etiqueta ponto cor="green">
                  MQL
                </Etiqueta>
              ) : null}
              {radar ? (
                <Etiqueta ponto cor={radar.cor}>
                  {t("Radar")}: {t(radar.rotulo)}
                </Etiqueta>
              ) : null}
              <Etiqueta cor="gray">
                {abertos === 1
                  ? t("1 negócio aberto")
                  : `${abertos === 0 ? t("Nenhum") : abertos} ${
                      abertos === 0 ? t("negócio aberto") : t("negócios abertos")
                    }`}
              </Etiqueta>
            </div>
          </div>

          <div className="grid min-w-0 content-start gap-2 max-sm:grid-cols-2">
            {vendas.length > 1 && venda ? (
              <label className="col-span-full grid gap-1 text-sm text-muted-foreground">
                {t("Negócio")}
                <SeletorEmPopup
                  rotulo={t("Negócio")}
                  valor={venda.id}
                  opcoes={vendas.map((v) => ({
                    id: v.id,
                    rotulo: `${nomeDoNegocio(v)}${v.etapa ? ` · ${v.etapa}` : ""}`,
                  }))}
                  aoEscolher={(id) => id && aoEscolherNegocio(id)}
                />
              </label>
            ) : null}
            {partes ? (
              <div className="grid min-w-0 content-start justify-items-start gap-1">
                <span className="text-sm text-muted-foreground">
                  {t("Etapa")}
                  {partes.funil ? ` · ${partes.funil}` : ""}
                </span>
                {partes.etapa}
              </div>
            ) : null}
            <label className="grid min-w-0 content-start gap-1 text-sm text-muted-foreground">
              {t("Responsável")}
              {partes ? (
                partes.responsavel
              ) : (
                <SeletorEmPopup
                  rotulo={t("Responsável")}
                  valor={cliente.dono_user_id ?? ""}
                  desabilitado={!podeEditar}
                  rotuloVazio={t("Sem responsável")}
                  opcoes={(membros.data ?? []).map((m) => ({
                    id: m.user_id,
                    rotulo: m.full_name?.trim() || t("Sem nome"),
                  }))}
                  aoEscolher={(id) => void aoMudarDono(id)}
                />
              )}
            </label>
          </div>

          {/* Como está este lead, numa linha, sempre à vista. */}
          <div className="min-w-0 sm:col-span-2">
            {partes ? (
              partes.comentarios
            ) : (
              <ComentarioRapido
                valor={comentario}
                aoMudar={setComentario}
                aoSair={() => void comentarSemNegocio()}
                desabilitado={!podeEditar}
              />
            )}
          </div>
        </div>

        {soLeitura ? null : (
          <PropostasDeDado
            contactId={contactId}
            podeDecidir={podeEditar}
            aoDecidir={() => void aoRecarregar()}
          />
        )}

        <div
          className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap"
          role="group"
          aria-label={t("Ações")}
        >
          {telefone ? (
            <a href={`tel:${telefone}`} className={BOTAO}>
              <Phone size={18} aria-hidden />
              {t("Ligar")}
            </a>
          ) : null}
          {telefone ? (
            <BotaoWhatsApp
              telefone={telefone}
              dados={{
                nome,
                produto: p?.produtos ?? "",
                campanha: nomeDaCampanha(p?.campanha_id ?? null),
                responsavel:
                  (membros.data ?? [])
                    .find((m) => m.user_id === (p?.responsavel_id ?? cliente.dono_user_id))
                    ?.full_name?.trim() ?? "",
              }}
              className="mx-0 h-14 sm:h-10 [&>a]:h-full [&>a]:flex-1 [&>a]:justify-center [&>a]:rounded-l-xl [&>a]:bg-card [&>a]:text-sm [&>a]:max-sm:flex-col [&>a]:max-sm:gap-0.5 [&>a]:max-sm:px-1 [&>button]:h-full [&>button]:rounded-r-xl [&>button]:bg-card"
            />
          ) : null}
          {!temInbox ? null : contact.conversa ? (
            <Link href={`/app/inbox?id=${contact.conversa.id}`} className={BOTAO}>
              <ChatCircle size={18} aria-hidden />
              <span>Inbox{contact.conversa.unread > 0 ? ` (${contact.conversa.unread})` : ""}</span>
            </Link>
          ) : telefone ? (
            <span className="grid [&_button]:mt-0 [&_button]:h-14 [&_button]:w-full [&_button]:justify-center [&_button]:rounded-xl [&_button]:border [&_button]:bg-card [&_button]:px-2 [&_button]:text-sm [&_button]:font-medium sm:[&_button]:h-10 sm:[&_button]:px-3">
              <AbrirConversaDoLead contactId={contactId} phone={telefone} variante="botao" />
            </span>
          ) : null}
          {podeEditar ? (
            <>
              <button type="button" className={BOTAO} onClick={() => setAcaoAberta(true)}>
                <PencilSimple size={18} aria-hidden />
                {t("Ação")}
              </button>
              <button
                type="button"
                className={BOTAO}
                onClick={() => {
                  setPedidoDeNota(true);
                  irParaBloco("atendimento", "ficha-anotacoes");
                }}
              >
                <NotePencil size={18} aria-hidden />
                {t("Anotação")}
              </button>
              <button
                type="button"
                className={BOTAO}
                onClick={() => abrirNovoCompromisso({ contactId, leadId: venda?.id ?? null })}
              >
                <CalendarBlank size={18} aria-hidden />
                {t("Reunião")}
              </button>
              <button
                type="button"
                className={BOTAO}
                onClick={() => {
                  setPedidoDeTarefa((n) => n + 1);
                  irParaBloco("atendimento", "ficha-tarefas");
                }}
              >
                <CheckSquare size={18} aria-hidden />
                {t("Tarefa")}
              </button>
              <button type="button" className={BOTAO} onClick={() => void lancarVenda()}>
                <CurrencyDollar size={18} aria-hidden />
                {t("Venda")}
              </button>
            </>
          ) : null}
          {soLeitura ? null : (
            <MenuDaFichaUnica
              contact={contact}
              nome={nome}
              podeEditar={podeEditar}
              podeGerir={podeGerir}
              ehAdmin={ehAdmin}
              isMql={cliente.is_mql}
              aoAlternarMql={() => void alternarMql()}
              instagram={
                typeof instagram === "string" && /^https?:\/\//i.test(instagram) ? instagram : null
              }
              conversaParaVideo={
                temInbox && servidorDeVideo() ? (contact.conversa?.id ?? null) : null
              }
              aoCriarNegocio={() => void aoCriarNegocio()}
              aoPerder={partes && aberto ? partes.marcarPerdida : undefined}
              aoExcluirNegocio={partes?.apagar}
              classeDoBotao={BOTAO}
            />
          )}
        </div>
      </div>

      <div ref={inicioDasAbas} />
      <div
        role="tablist"
        aria-label={t("Partes da ficha")}
        className="sticky top-14 z-20 flex border-b bg-background px-2 sm:px-6"
      >
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            onClick={() => irPara(a.id)}
            className={cn(
              "-mb-px h-12 min-w-0 flex-1 border-b-2 px-1 text-sm font-medium sm:flex-none sm:px-4",
              aba === a.id
                ? "border-primary font-bold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(a.rotulo)}
          </button>
        ))}
      </div>

      {partes?.avisos ? (
        <div className="grid gap-2 px-4 pt-4 empty:hidden sm:px-6">{partes.avisos}</div>
      ) : null}

      {painel("atendimento", () => (
        <>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
              <Cartao titulo={t("Próxima ação")}>
                {partes && aberto ? (
                  <div className="grid gap-3">
                    <div>{partes.proximoPasso}</div>
                    {/* O que ainda não foi gravado vai antes: o resultado escreve por cima. */}
                    <div
                      className="grid gap-1.5 border-t pt-3 [&_button]:h-10 [&_button]:text-sm"
                      onClickCapture={() => void partes.gravarPendente()}
                    >
                      <span className="text-sm text-muted-foreground">
                        {t("Resultado da ligação")}
                        {p && p.tentativas > 0
                          ? ` · ${p.tentativas} ${
                              p.tentativas === 1 ? t("tentativa") : t("tentativas")
                            }${p.ultima_tentativa ? `, ${t("última em")} ${dia(p.ultima_tentativa)}` : ""}`
                          : ` · ${t("nenhuma tentativa ainda")}`}
                      </span>
                      <ResultadoRapidoDaLigacao
                        leadId={venda!.id}
                        contactId={contactId}
                        aberta
                        podeEditar={podeEditar}
                        resultados={resultadosDaLigacao}
                        etapas={p ? etapasDoFunil(p.funil_id) : []}
                        aoPerder={partes.marcarPerdida}
                        aoFeito={() => void aoRecarregar()}
                      />
                    </div>
                  </div>
                ) : (
                  convite(
                    venda
                      ? t("Este negócio já foi encerrado. Se o cliente voltou, abra um novo.")
                      : t("Nada combinado com este cliente ainda."),
                  )
                )}
              </Cartao>
              <Cartao titulo={t("Compromissos")}>
                <CompromissosDoLead contactId={contactId} semBotao />
              </Cartao>
              <div id="ficha-tarefas">
                <Cartao titulo={t("Tarefas")}>
                  <TarefasDaOportunidade
                    contactId={contactId}
                    leadDaNova={venda?.id ?? null}
                    podeEditar={podeEditar}
                    semBotao
                    abrirCriacao={pedidoDeTarefa}
                  />
                </Cartao>
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
              <div id="ficha-anotacoes">
                <Cartao titulo={t("Anotações")}>
                  <AnotacoesDoLead
                    contactId={contactId}
                    podeEditar={podeEditar}
                    semBloco
                    semNova={!pedidoDeNota}
                    aoAdicionar={() => setPedidoDeNota(false)}
                  />
                </Cartao>
              </div>
              <EstiloDosBlocos.Provider value="cartao">
                <TagsDoLead
                  contact={contact}
                  podeEditar={podeEditar}
                  podeGerirCategorias={podeGerir}
                />
                <UltimasAcoesDoLead contactId={contactId} aoVerTodas={() => irPara("historico")} />
              </EstiloDosBlocos.Provider>
            </div>
          </div>
          {partes ? (
            <>
              <BlocoRecolhivel titulo={t("Lembrete e previsão de fechamento")}>
                <div className="grid gap-4 sm:grid-cols-2">
                  {partes.lembrete}
                  <div className="grid content-start gap-1">
                    <span className="text-sm text-muted-foreground">
                      {t("Previsão de fechamento")}
                    </span>
                    {partes.previsao}
                  </div>
                </div>
              </BlocoRecolhivel>
            </>
          ) : null}
          <BlocoRecolhivel titulo={t("Ritmo do contato")}>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <CampoLido
                rotulo={t("Sem resposta há")}
                valor={horasSemResposta === null ? "—" : tempo(horasSemResposta)}
              />
              <CampoLido
                rotulo={t("Melhor horário para ligar")}
                valor={melhorHorario.data?.faixa ?? t("Ainda sem dados")}
              />
              <CampoLido
                rotulo={t("Última atividade")}
                valor={dia(p?.ultima_atividade ?? cliente.ultima_atividade)}
              />
              <CampoLido
                rotulo={t("Cadência")}
                valor={cadencia ? t(cadencia) : t("Fora de cadência")}
              />
            </dl>
          </BlocoRecolhivel>
        </>
      ))}

      {painel("vendas", () =>
        partes && venda ? (
          <>
            <div className="grid gap-1 rounded-2xl border bg-card p-3 sm:p-4">
              <span className="text-sm text-muted-foreground">{t("Nome do negócio")}</span>
              {partes.titulo}
            </div>
            {aberto ? null : (
              <Cartao titulo={t("Negócio encerrado")}>
                {partes.motivoDaPerda}
                {convite(t("Para vender de novo a este cliente, abra um negócio novo."))}
              </Cartao>
            )}
            {partes.numeros}
            {partes.produtos}
            {partes.venda}
            <BlocoRecolhivel
              titulo={t("Andamento do negócio")}
              resumo={t(ROTULO_DA_VENDA[venda.status] ?? venda.status)}
            >
              <div className="grid gap-4">
                {partes.score}
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <CampoLido
                    rotulo={t("Tempo na etapa")}
                    valor={horasNaEtapa === null ? "—" : tempo(horasNaEtapa)}
                  />
                  <CampoLido rotulo={t("Próximo pagamento")} valor={dia(p?.proximo_pagamento)} />
                  <CampoLido rotulo={t("Último pagamento")} valor={dia(p?.ultimo_pagamento)} />
                  <CampoLido
                    rotulo={t("Funis do cliente")}
                    valor={[...new Set(vendas.map((v) => v.funil).filter(Boolean))].join(", ")}
                  />
                </dl>
              </div>
            </BlocoRecolhivel>
            {partes.camposDoFunil ? (
              <BlocoRecolhivel titulo={t("Campos deste funil")}>
                {partes.camposDoFunil}
              </BlocoRecolhivel>
            ) : null}
            <BlocoRecolhivel titulo={t("Origem deste negócio")}>{partes.origem}</BlocoRecolhivel>
          </>
        ) : (
          <Cartao titulo={t("Vendas")}>
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                {t("Este cliente ainda não tem nenhuma venda.")}
              </p>
              {podeEditar ? (
                <button
                  type="button"
                  onClick={() => void lancarVenda()}
                  className="inline-flex h-11 w-fit items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  <Plus size={15} weight="bold" aria-hidden />
                  {t("Nova venda")}
                </button>
              ) : null}
            </div>
          </Cartao>
        ),
      )}

      {painel("dados", () => {
        const cadastro = {
          contact,
          origem,
          podeEditar,
          camposDefinidos,
          clientesLigado: activeOrg?.cliente_pela_agenda === true,
          podeGerirCategorias: podeGerir,
        };
        return (
          <>
            <Cartao titulo={t("De onde veio")}>
              <dl className="grid gap-4 sm:grid-cols-2">
                <CampoLido rotulo={t("Origem")} valor={origem.origem} />
                <CampoLido
                  rotulo={t("Campanha")}
                  valor={origem.campanha ?? nomeDaCampanha(p?.campanha_id ?? null)}
                />
              </dl>
            </Cartao>
            <BlocoRecolhivel titulo={t("Campos personalizados")}>
              <div className="grid gap-3">
                <CamposPersonalizadosDoLead
                  contact={contact}
                  camposDefinidos={camposDefinidos}
                  podeEditar={podeEditar}
                />
              </div>
            </BlocoRecolhivel>
            <EstiloDosBlocos.Provider value="toggle">
              <CadastroDoLead {...cadastro} blocos={["cadastro"]} />
              <CadastroDoLead {...cadastro} blocos={["origem"]} />
            </EstiloDosBlocos.Provider>
            <BlocoRecolhivel titulo={t("Datas")}>
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <CampoLido rotulo={t("Dia que entrou")} valor={dia(cliente.entrou_em)} />
                <CampoLido
                  rotulo={t("Primeira abordagem")}
                  valor={dia(cliente.primeira_abordagem)}
                />
                <CampoLido rotulo={t("Entrou no funil em")} valor={dia(p?.criado_em)} />
                <CampoLido rotulo={t("Negócio fechado em")} valor={dia(p?.fechado_em)} />
              </dl>
            </BlocoRecolhivel>
            <BlocoRecolhivel titulo={t("Contato pessoal e LGPD")}>
              <dl className="grid gap-4 sm:grid-cols-2">
                <CampoLido
                  rotulo={t("Contato pessoal")}
                  valor={contact.is_personal ? t("Sim: fora da operação") : t("Não")}
                />
                <CampoLido
                  rotulo={t("Dados apagados (LGPD)")}
                  valor={
                    contact.is_anonymized
                      ? `${t("Sim, em")} ${dia(contact.anonymized_at)}`
                      : t("Não")
                  }
                />
              </dl>
            </BlocoRecolhivel>
          </>
        );
      })}

      {painel("historico", () => (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [
                  t("LTV (já pagou)"),
                  reais(vendas.reduce((soma, v) => soma + valorPagoDaVenda(v), 0)),
                ],
                [t("A receber"), reais(aReceber)],
              ] as const
            ).map(([rotulo, valor]) => (
              <div key={rotulo} className="min-w-0 rounded-2xl border bg-card p-3">
                <p className="text-sm text-muted-foreground">{rotulo}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  <NumeroQueCabe>{valor}</NumeroQueCabe>
                </p>
              </div>
            ))}
          </div>
          <Cartao titulo={t("Negócios e vendas")}>
            {vendas.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("Este cliente ainda não tem nenhum negócio.")}
              </p>
            ) : (
              <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
                {vendas.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => {
                        aoMudarAba("vendas");
                        aoEscolherNegocio(v.id);
                        setVisitadas((x) => new Set([...x, "vendas"]));
                      }}
                      className="grid w-full min-w-0 gap-1.5 rounded-xl border bg-card px-3 py-2.5 text-left hover:bg-secondary/50 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-3"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {nomeDoNegocio(v)}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {[v.funil, v.etapa, dia(v.created_at)].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">
                        {reais(v.amount_cents)}
                      </span>
                      <span>
                        <Etiqueta ponto cor={COR_DA_VENDA[v.status] ?? "gray"}>
                          {t(ROTULO_DA_VENDA[v.status] ?? v.status)}
                        </Etiqueta>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
          <BlocoRecolhivel titulo={t("Resumo das compras")}>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <CampoLido rotulo={t("Quantidade de compras")} valor={String(pagas.length)} />
              <CampoLido rotulo={t("Ticket médio")} valor={reais(ticket)} />
              <CampoLido rotulo={t("Em interesse")} valor={reais(cliente.interesse_cents)} />
              <CampoLido rotulo={t("Primeira compra")} valor={dia(cliente.primeira_compra)} />
              <CampoLido rotulo={t("Última compra")} valor={dia(cliente.ultima_compra)} />
              <CampoLido rotulo={t("Ativo até")} valor={dia(cliente.ativo_ate)} />
            </dl>
          </BlocoRecolhivel>
          <Cartao titulo={t("Linha do tempo")}>
            <TimelineView contactId={contactId} />
          </Cartao>
        </>
      ))}

      {acaoAberta ? (
        <RegistrarAcaoEmMassaDialog
          aberto
          contatoIds={[contactId]}
          leadId={venda?.id}
          aoFechar={() => setAcaoAberta(false)}
          aoConcluir={() => void aoRecarregar()}
        />
      ) : null}
    </div>
  );
}
