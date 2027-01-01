"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AbasDeVisualizacao } from "@/components/motor/AbasDeVisualizacao";
import { ConfigurarVisualizacao } from "@/components/motor/ConfigurarVisualizacao";
import { BarraDeConsulta, type CampoDaBarra } from "@/components/motor/BarraDeConsulta";
import { BuscaEmLupa } from "@/components/motor/BuscaEmLupa";
import { CelulaDeData } from "@/components/motor/CelulaDeData";
import { CelulaDePessoa } from "@/components/motor/CelulaDePessoa";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { EditorDeOpcoesDePropriedade } from "@/components/motor/EditorDeOpcoesDePropriedade";
import { MenuDaColuna } from "@/components/motor/MenuDaColuna";
import { NovaPropriedade } from "@/components/motor/NovaPropriedade";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { TabelaDoMotor, type ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import {
  LARGURA_DO_TIPO,
  iconeDoTipo,
  rotuloDoTipo,
} from "@/components/motor/tipos-de-propriedade";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useVisualizacao } from "@/hooks/motor/useVisualizacao";
import { useConsultaEmRascunho } from "@/hooks/motor/useConsultaEmRascunho";
import { useVisoesSalvas } from "@/hooks/motor/useVisoesSalvas";
import { abasNaOrdem, baseDaTabelaOculta, reordenarAbas } from "@/lib/motor/ordem-das-abas";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";

import { CelulaDeCliente } from "./CelulaDeCliente";
import { CelulaDoTimer } from "./CelulaDoTimer";
import { useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useModelosDeTarefa } from "@/hooks/tarefas/useModelosDeTarefa";
import { useOpcoesDeStatus } from "@/hooks/tarefas/useOpcoesDeStatus";
import { usePropriedadesDaTarefa } from "@/hooks/tarefas/usePropriedadesDaTarefa";
import { useTarefasDoMotor } from "@/hooks/tarefas/useTarefasDoMotor";
import {
  aplicarConsulta,
  consultaAtiva,
  filtrar,
  filtrosQueReprovam,
  valoresDeNascimento,
  type CampoConsultavel,
} from "@/lib/motor/consulta";
import { formatarDiaBr } from "@/lib/motor/calendario";
import { hojeNoFuso, rotuloDaData } from "@/lib/motor/datas-do-campo";
import {
  moverColuna,
  resolverColunas,
  type PreferenciasDaTabela,
  alternarVisibilidade,
} from "@/lib/motor/layout";
import type { TipoDeVisualizacao } from "@/lib/motor/visualizacoes";
import { alternarId, faixaEntre, podarSelecao } from "@/lib/motor/selecao";
import { opcaoDaTarefa, type CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import { metasDaTarefa } from "@/lib/tarefas/campos-da-tarefa";
import { tarefaDoModelo, type ModeloDeTarefa } from "@/lib/tarefas/modelos";
import { tarefaQueNasce } from "@/lib/tarefas/nascer-com-filtros";
import { modelosDeVisaoDeTarefas } from "@/lib/tarefas/modelos-de-visao";
import { TIPOS_COM_OPCOES } from "@/lib/tarefas/propriedades";
import {
  SITUACOES_DA_TAREFA,
  estaAtrasada,
  type EdicaoDaTarefa,
  type NovaTarefa,
  type PrioridadeDaTarefa,
  type Tarefa,
} from "@/lib/tarefas/tipos";
import {
  ArrowsClockwise,
  ListChecks,
  TreeStructure,
  CalendarBlank,
  CaretDown,
  Clock,
  DotsThree,
  Flag,
  Plus,
  Tag,
  TextAa,
  Trash,
  UserCircle,
} from "@/lib/ui/icons";

import { ExplicacaoDaTarefa } from "@/components/guia/ExplicacaoDaTarefa";

import { AcoesEmMassa } from "./AcoesEmMassa";
import { CelulaDePropriedade } from "./CelulaDePropriedade";
import { EditorDeOpcoesDeStatus } from "./EditorDeOpcoesDeStatus";
import { cn } from "@/lib/utils";
import { textoDaDescricao } from "@/lib/tarefas/descricao";
import { PainelDaTarefa } from "./PainelDaTarefa";
import { ModelosDeTarefa } from "./ModelosDeTarefa";
import { PlanosDeTarefa } from "@/app/app/tasks/planos/_client";
import { AplicarPlano } from "./AplicarPlano";
import type { PlanoDeTarefas } from "@/lib/tarefas/plano";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CalendarioDeTarefas } from "./CalendarioDeTarefas";
import { LinhaDoTempo } from "./LinhaDoTempo";
import { QuadroKanban } from "./QuadroKanban";

/** `2026-10-01` → "Outubro de 2026" (no idioma da pessoa). */
const rotuloDoMes = (chave: string, tag: string) => {
  const texto = new Intl.DateTimeFormat(tag, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${chave}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Busca sem acento e sem diferença de maiúscula. */
const normalizarBusca = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const SEM_IDS: ReadonlySet<string> = new Set();

/** O id da tarefa que ainda está sendo preenchida no pop-up (não existe no banco). */
const ID_DO_RASCUNHO = "__nova__";

/** O relógio fica fora do componente: é lido só quando a pessoa cria a tarefa, nunca ao desenhar a tela. */
const relogioEmSegundos = () => Date.now() / 1000;

interface Props {
  fuso: string;
  usuarioId: string;
  /** `agent` ou acima: edita, cria, apaga e reordena. */
  podeEditar: boolean;
  /** `manager` ou acima: edita as opções de status. */
  podeConfigurar: boolean;
  /** O instante em que o servidor pintou a tela — o mesmo "agora" do Início. */
  agoraIso: string;
  /** O nome da organização: é o "cliente" das tarefas internas ("Interno · Nome"). */
  nomeDaOrganizacao?: string;
  /**
   * Embutida na ficha de um lead: só as tarefas dele (as novas já nascem com ele), sem o título
   * da página e com o layout próprio ("tarefas-do-lead").
   */
  contatoFixo?: { id: string; nome: string };
  /** Modo agência: o quadro de um cliente não repete o título da página (ele vem uma vez, da agência). */
  semTitulo?: boolean;
  /** Abre esta tarefa no painel ao montar (vindo da Visão geral da ficha). */
  abrirInicial?: string | null;
  /**
   * Só o painel da tarefa, sem a tabela: é como o Início abre uma tarefa no lugar, com as MESMAS
   * propriedades e células da tela de Tarefas. `aoFecharPainel` avisa quando a pessoa fecha.
   */
  soPainel?: boolean;
  aoFecharPainel?: () => void;
  /** Com `soPainel`: abre como pop-up no meio da tela, em vez da gaveta da direita. */
  popup?: boolean;
  /** Com `soPainel`: o que vem logo depois do título (no Guia: o que fazer e onde). */
  topo?: ReactNode;
  /**
   * Com `soPainel`: em vez de abrir uma tarefa que existe, começa uma nova já preenchida. `aoCriar`
   * grava (quem chama decide por qual rota) e devolve se deu certo; o painel então fecha.
   */
  rascunhoInicial?: { tarefa: Partial<Tarefa>; aoCriar: (tarefa: Tarefa) => Promise<boolean> };
}

/** Uma tarefa que ainda não existe no banco, com o mínimo para as células desenharem. */
const tarefaEmBranco = (dados: Partial<Tarefa>): Tarefa => ({
  organization_id: "",
  title: "",
  description: null,
  due_date: null,
  start_date: null,
  priority: "medium",
  status: "pending",
  status_option_id: null,
  lead_id: null,
  contact_id: null,
  cliente_nome: null,
  assigned_to: null,
  created_by: null,
  created_at: "",
  updated_at: "",
  custom_fields: {},
  cronograma_lado: null,
  ...dados,
  id: ID_DO_RASCUNHO,
});

/**
 * TAREFAS — a tabela estilo Notion. Células que se editam no lugar, status com nome e cor
 * da organização, propriedades que se escolhem, linhas que se arrastam.
 *
 * Usa as MESMAS tarefas (`crm_tasks`) da tela de Tarefas atual e do Início: o que se
 * muda aqui aparece lá, e vice-versa. O que é novo é só a forma de editar.
 */
export function TarefasMotorClient({
  fuso,
  usuarioId,
  podeEditar,
  podeConfigurar,
  agoraIso,
  nomeDaOrganizacao = "",
  contatoFixo,
  semTitulo = false,
  abrirInicial = null,
  soPainel = false,
  aoFecharPainel,
  popup = false,
  topo,
  rascunhoInicial,
}: Props) {
  const t = useT();
  const tag = useTagDeIdioma();
  const agora = useMemo(() => new Date(agoraIso), [agoraIso]);

  const {
    tarefas: todasAsTarefas,
    carregando,
    falhou,
    reordenar,
    editarTarefa: editarTarefaBase,
    criarTarefa: criarTarefaBase,
    apagarTarefa,
    editarVarias,
    apagarVarias,
    iniciarTimer,
    pararTimer,
  } = useTarefasDoMotor();
  const usuarioDaSessao = useUsuarioSeguro();
  // Na ficha do lead: só as tarefas dele; as novas já nascem com ele como cliente.
  const tarefas = useMemo(
    () =>
      contatoFixo ? todasAsTarefas.filter((x) => x.contact_id === contatoFixo.id) : todasAsTarefas,
    [todasAsTarefas, contatoFixo],
  );
  const criarTarefa: typeof criarTarefaBase = (entrada) =>
    criarTarefaBase(contatoFixo ? { ...entrada, contact_id: contatoFixo.id } : entrada);
  // A tarefa que ainda está sendo preenchida no pop-up de "Nova tarefa" (ainda não existe no
  // banco). As MESMAS células editáveis da tabela servem a ela: editar a tarefa-rascunho muda o
  // rascunho, não o servidor — só "Criar tarefa" grava.
  const [rascunho, setRascunho] = useState<Tarefa | null>(() =>
    rascunhoInicial ? tarefaEmBranco(rascunhoInicial.tarefa) : null,
  );
  const [criandoRascunho, setCriandoRascunho] = useState(false);
  const editarTarefa: typeof editarTarefaBase = (id, enviar, local) => {
    if (id !== ID_DO_RASCUNHO) return editarTarefaBase(id, enviar, local);
    setRascunho((atual) => (atual ? ({ ...atual, ...enviar, ...local } as Tarefa) : atual));
    return Promise.resolve(undefined);
  };
  const { modelos, criarModelo, editarModelo, apagarModelo } = useModelosDeTarefa();
  const { opcoes, criarOpcao, editarOpcao, apagarOpcao } = useOpcoesDeStatus();
  const { propriedades, criarPropriedade, editarPropriedade, apagarPropriedade } =
    usePropriedadesDaTarefa();
  const membrosDaEquipe = useAssignableMembers(podeEditar);
  const membros = (membrosDaEquipe.data ?? []).map((m) => ({
    id: m.user_id,
    nome: m.full_name?.trim() || t("Sem nome"),
  }));

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const aoAbrirDoInicio = useSearchParams().get("abrir");
  // `?abrir=<id>` (o link da tela Início) abre a tarefa direto no painel.
  const [abertaId, setAbertaId] = useState<string | null>(abrirInicial ?? aoAbrirDoInicio);
  const [configurando, setConfigurando] = useState(false);
  const [modelosAberto, setModelosAberto] = useState(false);
  const [planosAberto, setPlanosAberto] = useState(false);
  // O plano que se está aplicando a um cliente (o popup de cliente e datas).
  const [planoEmAplicacao, setPlanoEmAplicacao] = useState<PlanoDeTarefas | null>(null);
  const planosQ = useQuery({
    queryKey: ["settings", "task-plans"],
    enabled: podeEditar,
    staleTime: 30_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { planos: PlanoDeTarefas[] } }>("/api/v1/settings/task-plans"))
        .data.planos,
  });
  const planos = planosQ.data ?? [];

  // A ação do cronograma de cada tarefa (migration 0693). Lê do mesmo cache do Cronograma e grava
  // pela rota dele — a lista de tarefas em si não depende da coluna nova.
  const queryClient = useQueryClient();
  const cronogramaQ = useQuery({
    queryKey: ["cronograma"],
    enabled: podeConfigurar,
    staleTime: 15_000,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: {
            itens: Array<{ id: string; acao: string; fase: string; arquivado: boolean }>;
            ligadas?: Array<{ id: string; item_id: string }>;
          };
        }>("/api/v1/marketing/cronograma")
      ).data,
  });
  const acaoDaTarefa = new Map((cronogramaQ.data?.ligadas ?? []).map((l) => [l.id, l.item_id]));
  const ligarAcao = async (tarefaId: string, itemId: string | null) => {
    try {
      await apiClient.patch(`/api/v1/marketing/cronograma/tarefas/${tarefaId}`, {
        item_id: itemId,
      });
    } catch (e) {
      showApiError(e);
    }
    await queryClient.invalidateQueries({ queryKey: ["cronograma"] });
    await queryClient.invalidateQueries({ queryKey: ["cronograma-semana"] });
  };
  const [modeloNovo, setModeloNovo] = useState(false);
  const [fixadas, setFixadas] = useState<{ chave: string; ids: ReadonlySet<string> }>({
    chave: "",
    ids: new Set(),
  });
  const [busca, setBusca] = useState("");
  const [apagarVisaoId, setApagarVisaoId] = useState<string | null>(null);
  const [apagarId, setApagarId] = useState<string | null>(null);
  const [apagarPropriedadeId, setApagarPropriedadeId] = useState<string | null>(null);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set());
  const [apagarVariasAberto, setApagarVariasAberto] = useState(false);
  const ultimoMarcado = useRef<string | null>(null);
  const ultimaPosicao = useRef(0);

  const titulosDosGrupos = {
    pending: t("A fazer"),
    in_progress: t("Em andamento"),
    done: t("Concluído"),
    cancelled: t("Cancelado"),
  };
  const prioridades: { id: PrioridadeDaTarefa; rotulo: string; cor: CorDaOpcao }[] = [
    { id: "low", rotulo: t("Baixa"), cor: "gray" },
    { id: "medium", rotulo: t("Média"), cor: "blue" },
    { id: "high", rotulo: t("Alta"), cor: "orange" },
    { id: "urgent", rotulo: t("Urgente"), cor: "red" },
  ];

  const colunasDeFabrica: ColunaDoMotor<Tarefa>[] = [
    {
      id: "titulo",
      titulo: t("Título"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 340,
      semOcultar: true,
      celula: (tarefa) => (
        <div className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1 max-md:[&_button]:text-base">
            <CelulaDeTexto
              valor={tarefa.title}
              rotulo={t("Título da tarefa")}
              caixaGrande
              podeEditar={podeEditar}
              riscado={tarefa.status === "done"}
              iniciarEditando={editandoId === tarefa.id}
              aoTerminarEdicao={() =>
                setEditandoId((atual) => (atual === tarefa.id ? null : atual))
              }
              aoSalvar={(title) => void editarTarefa(tarefa.id, { title }, { title })}
            />
          </div>
          {tarefa.id === ID_DO_RASCUNHO ? null : (
            <button
              type="button"
              data-abrir-tarefa
              aria-label={t("Abrir tarefa")}
              title={t("Abrir tarefa")}
              onClick={() => setAbertaId(tarefa.id)}
              className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase transition-opacity hover:bg-secondary hover:text-foreground focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
            >
              {t("Abrir")}
            </button>
          )}
        </div>
      ),
    },
    {
      id: "status",
      titulo: t("Status"),
      icone: <Tag size={14} aria-hidden />,
      largura: 190,
      celula: (tarefa) => {
        const atual = opcaoDaTarefa(tarefa, opcoes);
        return (
          <SeletorDeOpcao
            opcoes={opcoes.map((o) => ({ id: o.id, rotulo: o.name, cor: o.color, grupo: o.grupo }))}
            valorId={atual?.id}
            podeEditar={podeEditar}
            rotulo={t("Status da tarefa")}
            secoes={SITUACOES_DA_TAREFA.map((grupo) => ({
              grupo,
              titulo: titulosDosGrupos[grupo],
            }))}
            aoEscolher={(id) => {
              const escolhida = opcoes.find((o) => o.id === id);
              if (!escolhida) return;
              void editarTarefa(
                tarefa.id,
                { status_option_id: id },
                { status_option_id: id, status: escolhida.grupo },
              );
            }}
            renderizarEditor={
              podeConfigurar
                ? (voltar) => (
                    <EditorDeOpcoesDeStatus
                      opcoes={opcoes}
                      titulosDosGrupos={titulosDosGrupos}
                      voltar={voltar}
                      aoCriar={criarOpcao}
                      aoEditar={editarOpcao}
                      aoApagar={apagarOpcao}
                    />
                  )
                : undefined
            }
          >
            <Etiqueta ponto cor={atual?.color ?? "gray"}>
              {atual?.name ?? titulosDosGrupos[tarefa.status]}
            </Etiqueta>
          </SeletorDeOpcao>
        );
      },
    },
    {
      id: "prioridade",
      titulo: t("Prioridade"),
      icone: <Flag size={14} aria-hidden />,
      largura: 140,
      celula: (tarefa) => {
        const atual = prioridades.find((p) => p.id === tarefa.priority) ?? prioridades[1]!;
        return (
          <SeletorDeOpcao
            opcoes={prioridades}
            valorId={atual.id}
            podeEditar={podeEditar}
            rotulo={t("Prioridade da tarefa")}
            aoEscolher={(id) => {
              const priority = id as PrioridadeDaTarefa;
              void editarTarefa(tarefa.id, { priority }, { priority });
            }}
          >
            <Etiqueta cor={atual.cor}>{atual.rotulo}</Etiqueta>
          </SeletorDeOpcao>
        );
      },
    },
    {
      id: "inicio",
      titulo: t("Início"),
      icone: <CalendarBlank size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (tarefa) => (
        <CelulaDeData
          valor={tarefa.start_date ?? null}
          fuso={fuso}
          tag={tag}
          agora={agora}
          podeEditar={podeEditar}
          atrasada={false}
          rotulo={t("Início da tarefa")}
          aoSalvar={(start_date) => void editarTarefa(tarefa.id, { start_date }, { start_date })}
        />
      ),
    },
    {
      id: "prazo",
      titulo: t("Prazo"),
      icone: <CalendarBlank size={14} aria-hidden />,
      largura: 170,
      celula: (tarefa) => (
        <CelulaDeData
          valor={tarefa.due_date}
          fuso={fuso}
          tag={tag}
          agora={agora}
          podeEditar={podeEditar}
          atrasada={estaAtrasada(tarefa, agora, fuso)}
          rotulo={t("Prazo da tarefa")}
          aoSalvar={(due_date) => void editarTarefa(tarefa.id, { due_date }, { due_date })}
        />
      ),
    },
    {
      id: "responsavel",
      titulo: t("Responsável"),
      icone: <UserCircle size={14} aria-hidden />,
      largura: 180,
      celula: (tarefa) => (
        <CelulaDePessoa
          membros={membros}
          valorId={tarefa.assigned_to}
          podeEditar={podeEditar}
          rotulo={t("Responsável pela tarefa")}
          aoEscolher={(assigned_to) =>
            void editarTarefa(tarefa.id, { assigned_to }, { assigned_to })
          }
        />
      ),
    },
    {
      id: "cliente",
      titulo: t("Cliente"),
      icone: <UserCircle size={14} aria-hidden />,
      largura: 220,
      celula: (tarefa) => (
        <CelulaDeCliente
          contactId={tarefa.contact_id}
          nome={tarefa.cliente_nome}
          organizacao={nomeDaOrganizacao}
          podeEditar={podeEditar}
          aoEscolher={(c) =>
            // Mudar o cliente solta o negócio antigo (era de outro lead).
            void editarTarefa(
              tarefa.id,
              { contact_id: c.id, lead_id: null },
              { contact_id: c.id, lead_id: null, cliente_nome: c.nome },
            )
          }
        />
      ),
    },
    // A coluna do cronograma do cliente: só para a gestão. Escolher "Agência" ou "Cliente" põe a
    // tarefa na semana do prazo, no cronograma; limpar a tira de lá.
    ...(podeConfigurar
      ? [
          {
            id: "cronograma",
            titulo: t("Cronograma"),
            icone: <CalendarBlank size={14} aria-hidden />,
            largura: 160,
            celula: (tarefa: Tarefa) => {
              const lados = [
                { id: "agencia", rotulo: t("Agência"), cor: "blue" as CorDaOpcao },
                {
                  id: "cliente",
                  rotulo: nomeDaOrganizacao || t("Cliente"),
                  cor: "orange" as CorDaOpcao,
                },
              ];
              const atual = lados.find((l) => l.id === tarefa.cronograma_lado);
              return (
                <SeletorDeOpcao
                  opcoes={lados}
                  valorId={atual?.id}
                  podeEditar={podeEditar}
                  rotulo={t("Cronograma da tarefa")}
                  aoEscolher={(id) => {
                    const cronograma_lado = id as "agencia" | "cliente";
                    void editarTarefa(tarefa.id, { cronograma_lado }, { cronograma_lado });
                  }}
                  aoLimpar={() =>
                    void editarTarefa(
                      tarefa.id,
                      { cronograma_lado: null },
                      { cronograma_lado: null },
                    )
                  }
                >
                  {atual ? (
                    <Etiqueta cor={atual.cor}>{atual.rotulo}</Etiqueta>
                  ) : (
                    <span className="px-2 text-sm text-muted-foreground">{t("Vazio")}</span>
                  )}
                </SeletorDeOpcao>
              );
            },
          } satisfies ColunaDoMotor<Tarefa>,
        ]
      : []),
    // A ação do cronograma geral a que a tarefa pertence (liga a tarefa ao cronograma).
    ...(podeConfigurar
      ? [
          {
            id: "acao-do-cronograma",
            titulo: t("Ação do cronograma"),
            icone: <CalendarBlank size={14} aria-hidden />,
            largura: 230,
            celula: (tarefa: Tarefa) => {
              const acoes = (cronogramaQ.data?.itens ?? []).filter(
                (i) => !i.arquivado || i.id === acaoDaTarefa.get(tarefa.id),
              );
              const opcoes = acoes.map((i) => ({
                id: i.id,
                rotulo: i.fase.trim() ? `${i.fase.trim()} · ${i.acao}` : i.acao,
                cor: "purple" as CorDaOpcao,
              }));
              const atual = opcoes.find((o) => o.id === acaoDaTarefa.get(tarefa.id));
              return (
                <SeletorDeOpcao
                  opcoes={opcoes}
                  valorId={atual?.id}
                  podeEditar={podeEditar}
                  rotulo={t("Ação do cronograma")}
                  aoEscolher={(id) => void ligarAcao(tarefa.id, id)}
                  aoLimpar={() => void ligarAcao(tarefa.id, null)}
                >
                  {atual ? (
                    <Etiqueta cor="purple">{atual.rotulo}</Etiqueta>
                  ) : (
                    <span className="px-2 text-sm text-muted-foreground">{t("Vazio")}</span>
                  )}
                </SeletorDeOpcao>
              );
            },
          } satisfies ColunaDoMotor<Tarefa>,
        ]
      : []),
    {
      id: "descricao",
      titulo: t("Descrição"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 280,
      padrao: false,
      celula: (tarefa) => (
        <span
          className={cn(
            "block truncate px-2 py-1.5 text-sm",
            !tarefa.description && "text-text-subtle",
          )}
        >
          {textoDaDescricao(tarefa.description) || t("Vazio")}
        </span>
      ),
    },
    {
      id: "tempo",
      titulo: t("Tempo"),
      icone: <Clock size={14} aria-hidden />,
      largura: 170,
      celula: (tarefa) => (
        <CelulaDoTimer
          tarefa={tarefa}
          userId={usuarioDaSessao?.id ?? ""}
          podeEditar={podeEditar}
          aoIniciar={() => void iniciarTimer(tarefa.id)}
          aoParar={() => void pararTimer(tarefa.id)}
        />
      ),
    },
    {
      id: "criada",
      titulo: t("Criada em"),
      icone: <CalendarBlank size={14} aria-hidden />,
      largura: 150,
      padrao: false,
      celula: (tarefa) => (
        <span className="block truncate px-2 text-sm text-muted-foreground">
          {rotuloDaData(tarefa.created_at, fuso, tag, agora)}
        </span>
      ),
    },
  ];

  // As propriedades que a organização criou: uma coluna cada, depois das de fábrica. O id
  // da coluna é `prop:<uuid>` — o mesmo que o layout da pessoa guarda.
  const colunasPersonalizadas: ColunaDoMotor<Tarefa>[] = propriedades.map((p) => ({
    id: `prop:${p.id}`,
    titulo: p.name,
    icone: iconeDoTipo(p.type),
    largura: LARGURA_DO_TIPO[p.type],
    celula: (tarefa) => (
      <CelulaDePropriedade
        propriedade={p}
        valor={tarefa.custom_fields?.[p.id]}
        podeEditar={podeEditar}
        podeConfigurar={podeConfigurar}
        tag={tag}
        aoSalvar={(valor) => {
          const restantes = { ...tarefa.custom_fields };
          if (valor === null) delete restantes[p.id];
          else restantes[p.id] = valor;
          void editarTarefa(
            tarefa.id,
            { custom_fields: { [p.id]: valor } },
            { custom_fields: restantes },
          );
        }}
        aoMudarOpcoes={(options) => void editarPropriedade(p.id, { options })}
      />
    ),
  }));
  const colunas = [
    ...colunasDeFabrica.filter((c) => !(contatoFixo && c.id === "cliente")),
    ...colunasPersonalizadas,
  ];

  // O layout (ordem, largura, visibilidade) é da PESSOA e mora na conta dela.
  const chaveDaTela = contatoFixo ? "tarefas-do-lead" : "tarefas";
  const padrao = useVisualizacao(chaveDaTela);
  const { visoes, salvarConfig, criarVisao, editarVisao, apagarVisao, arquivarVisao } =
    useVisoesSalvas(chaveDaTela, podeEditar);
  const router = useRouter();
  const caminho = usePathname();
  const parametros = useSearchParams();
  // Já abriu: tira o `?abrir=` do endereço, para recarregar ou voltar não reabrir a tarefa.
  useEffect(() => {
    if (aoAbrirDoInicio) router.replace(caminho, { scroll: false });
    // Só na chegada à tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ID_DA_PADRAO = "padrao";
  // As abas na ordem da pessoa: a de fábrica guarda a posição dela nas preferências, as salvas em
  // `position` (arrastar uma aba renumera a fila).
  // A "Tabela" de fábrica pode ser apagada (fica só escondida) desde que sobre outra visão.
  const baseOculta = baseDaTabelaOculta(padrao.preferencias.oculta, visoes.length);
  const ordemDasAbas = abasNaOrdem([
    ...(baseOculta
      ? []
      : [{ id: ID_DA_PADRAO, posicao: padrao.preferencias.posicao ?? -1_000_000 }]),
    ...visoes.map((v) => ({ id: v.id, posicao: v.position })),
  ]);
  const abaPedida = parametros.get("v");
  const visaoAtiva =
    abaPedida === ID_DA_PADRAO && !baseOculta
      ? undefined
      : (visoes.find((v) => v.id === abaPedida) ??
        (abaPedida && abaPedida !== ID_DA_PADRAO
          ? undefined
          : visoes.find((v) => v.id === ordemDasAbas[0]?.id)));
  const ativaId = visaoAtiva?.id ?? ID_DA_PADRAO;
  const reordenarAbasNaTela = (id: string, antesDeId: string | null) => {
    for (const { id: alvo, posicao } of reordenarAbas(ordemDasAbas, id, antesDeId)) {
      if (alvo === ID_DA_PADRAO) padrao.atualizar((p) => ({ ...p, posicao }));
      else void editarVisao(alvo, { position: posicao });
    }
  };
  const preferenciasSalvas: PreferenciasDaTabela = visaoAtiva
    ? visaoAtiva.config
    : padrao.preferencias;
  const atualizar = (mudar: (atual: PreferenciasDaTabela) => PreferenciasDaTabela) => {
    if (visaoAtiva) salvarConfig(visaoAtiva.id, mudar(visaoAtiva.config));
    else padrao.atualizar(mudar);
  };
  // Filtro, ordem e agrupamento: rascunho sobre o salvo; "Reset" volta, "Salvar" vira o padrão.
  const { preferencias, mudarConsulta, salvamento } = useConsultaEmRascunho({
    ativaId,
    salvas: preferenciasSalvas,
    atualizar,
    podeSalvar: podeEditar && (visaoAtiva?.editavel ?? true),
  });
  function duplicarVisao(id: string) {
    const origem = visoes.find((v) => v.id === id);
    if (!origem) return;
    void criarVisao({
      name: `${t("Cópia de")} ${origem.name}`.slice(0, 60),
      type: origem.type,
      config: origem.config,
    }).then((v) => v && escolherAba(v.id));
  }
  // Apagou a última visão salva com a base escondida: a base volta, a tela nunca fica sem visão.
  const restaurarBaseSeUltima = (id: string) => {
    if (padrao.preferencias.oculta && visoes.every((v) => v.id === id)) {
      padrao.atualizar((p) => ({ ...p, oculta: false }));
    }
  };
  const escolherAba = (id: string) => router.replace(`${caminho}?v=${id}`, { scroll: false });
  // As visões prontas do "+": as de sempre, com o filtro já montado (a pessoa as edita e apaga depois).
  const modelosDeVisao = useMemo(
    () => modelosDeVisaoDeTarefas({ opcoes, usuarioId, comCronograma: podeConfigurar }),
    [opcoes, usuarioId, podeConfigurar],
  );
  const abas = ordemDasAbas.map((a) =>
    a.id === ID_DA_PADRAO
      ? {
          id: ID_DA_PADRAO,
          nome: padrao.preferencias.nome ?? t("Tabela"),
          tipo: "tabela" as TipoDeVisualizacao,
        }
      : {
          id: a.id,
          nome: visoes.find((v) => v.id === a.id)?.name ?? "",
          tipo: (visoes.find((v) => v.id === a.id)?.type ?? "tabela") as TipoDeVisualizacao,
        },
  );
  const resolvidas = resolverColunas(colunas, preferencias);
  const mostradas = resolvidas.filter((c) => c.visivel);
  const visualizacao: TipoDeVisualizacao = visaoAtiva?.type ?? "tabela";

  function moverColunaNoLayout(idMovido: string, idAlvo: string) {
    // A ordem completa, escondidas inclusive: esconder uma coluna não pode embaralhar as
    // outras quando ela voltar. A coluna fixa (o título) fica de fora, sempre primeira.
    const ordemAtual = resolvidas.filter((c) => !c.fixa).map((c) => c.id);
    atualizar((p) => ({ ...p, ordem: moverColuna(ordemAtual, idMovido, idAlvo) }));
  }

  function redimensionarColuna(id: string, largura: number) {
    atualizar((p) => ({ ...p, larguras: { ...p.larguras, [id]: largura } }));
  }

  function larguraPadrao(id: string) {
    atualizar((p) => ({
      ...p,
      larguras: Object.fromEntries(Object.entries(p.larguras ?? {}).filter(([k]) => k !== id)),
    }));
  }

  function alternarColuna(id: string) {
    const atual = resolvidas.find((c) => c.id === id);
    if (!atual || atual.fixa || atual.semOcultar) return;
    atualizar((p) => alternarVisibilidade(p, resolvidas, id));
  }

  // Calendário: as propriedades dentro de cada tarefa são uma escolha SÓ dele (esconder uma
  // coluna da tabela não pode mudar o calendário, nem o contrário). A ordem é a da tabela.
  const idsNoCalendario = new Set(preferencias.calendario?.propriedades ?? []);
  const colunasDoCalendario = resolvidas.filter(
    (c) => c.id !== "titulo" && c.id !== "descricao" && idsNoCalendario.has(c.id),
  );
  function alternarNoCalendario(id: string) {
    atualizar((p) => {
      const ids = new Set(p.calendario?.propriedades ?? []);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return { ...p, calendario: { propriedades: [...ids] } };
    });
  }

  // ── filtros, ordenação e agrupamento ────────────────────────────────────────────────
  // Os campos consultáveis moram em `lib/tarefas/campos-da-tarefa.ts`: a MESMA lista serve à
  // barra de filtros, ao motor de consulta e à regra "a tarefa nova nasce com os filtros".
  const metasDeCampo = metasDaTarefa({
    t,
    opcoes,
    prioridades,
    membros,
    propriedades,
    fuso,
    clientes: [
      ...new Map(
        tarefas
          .filter((x) => x.contact_id)
          .map((x) => [x.contact_id as string, x.cliente_nome ?? t("Lead")] as const),
      ),
    ].map(([id, nome]) => ({ id, nome })),
    interno: `${t("Interno")} · ${nomeDaOrganizacao}`,
    empresa: nomeDaOrganizacao,
    cronograma: podeConfigurar,
  });
  const camposConsultaveis: CampoConsultavel<Tarefa>[] = metasDeCampo.map((m) => ({
    id: m.id,
    tipo: m.tipo,
    valorDe: m.valorDe,
    rotuloDoValor: m.opcoes
      ? (v) => m.opcoes!.find((o) => o.id === v)?.rotulo ?? v
      : m.tipo === "caixa"
        ? (v) => (v === "1" ? t("Marcado") : t("Desmarcado"))
        : m.tipo === "data"
          ? (v) => formatarDiaBr(v) || v
          : undefined,
    ordemDoValor:
      m.opcoes && m.tipo !== "pessoa" ? (v) => m.opcoes!.findIndex((o) => o.id === v) : undefined,
  }));
  const camposDaBarra: CampoDaBarra[] = metasDeCampo.map(({ valorDe, ...resto }) => {
    void valorDe;
    return resto;
  });

  // A busca é só desta tela (não se salva na visualização): olha título e descrição.
  const termo = normalizarBusca(busca);
  const tarefasBuscadas = termo
    ? tarefas.filter((x) =>
        normalizarBusca(`${x.title} ${textoDaDescricao(x.description)}`).includes(termo),
      )
    : tarefas;
  // GARANTIA: a tarefa que a pessoa acabou de criar SEMPRE aparece. Normalmente ela já nasce
  // passando nos filtros; se por qualquer motivo não passar, ela fica à vista (e a tela avisa
  // em qual filtro) até a pessoa mudar os filtros — em vez de sumir como se não tivesse sido criada.
  const contextoDaConsulta = { hoje: hojeNoFuso(agora, fuso), eu: usuarioId };
  const chaveDosFiltros = JSON.stringify(preferencias.filtros ?? []);
  const idsFixados = fixadas.chave === chaveDosFiltros ? fixadas.ids : SEM_IDS;
  const passamNosFiltros =
    idsFixados.size === 0
      ? null
      : new Set(
          filtrar(
            tarefasBuscadas,
            camposConsultaveis,
            preferencias.filtros,
            contextoDaConsulta,
          ).map((x) => x.id),
        );
  const resultado = aplicarConsulta(
    passamNosFiltros
      ? tarefasBuscadas.filter((x) => passamNosFiltros.has(x.id) || idsFixados.has(x.id))
      : tarefasBuscadas,
    camposConsultaveis,
    passamNosFiltros ? { ...preferencias, filtros: undefined } : preferencias,
    contextoDaConsulta,
  );
  const tarefasVisiveis = resultado.linhas;
  const gruposDaTabela = resultado.grupos?.map((g) => {
    const meta = metasDeCampo.find((m) => m.id === preferencias.agrupar);
    const cor = meta?.opcoes?.find((o) => o.id === g.chave)?.cor;
    const nome =
      g.chave === ""
        ? t("Sem valor")
        : meta?.tipo === "caixa"
          ? g.chave === "1"
            ? t("Marcado")
            : t("Desmarcado")
          : meta?.tipo === "data" && preferencias.agruparPor === "semana"
            ? `${t("Semana de")} ${formatarDiaBr(g.chave)}`
            : meta?.tipo === "data" && preferencias.agruparPor === "mes"
              ? rotuloDoMes(g.chave, tag)
              : g.rotulo;
    return {
      chave: g.chave || "__vazio",
      titulo: cor ? <Etiqueta cor={cor}>{nome}</Etiqueta> : <strong>{nome}</strong>,
      linhas: g.linhas,
    };
  });

  // ── seleção de linhas e ações em massa ──────────────────────────────────────────────
  // A seleção é derivada: ids de tarefas que já não existem (apagadas por outra aba, ou por
  // esta mesma ação) saem dela sozinhos, e a contagem nunca mente. Vale o que está À VISTA:
  // linha escondida por um filtro não entra numa ação em massa.
  // Agrupando por um campo de vários valores, a mesma tarefa pode aparecer em mais de um grupo.
  const idsDaTabela = [...new Set(tarefasVisiveis.map((tarefa) => tarefa.id))];
  const selecionadasVivas = podarSelecao(selecionadas, idsDaTabela);
  const idsSelecionados = idsDaTabela.filter((id) => selecionadasVivas.has(id));

  function selecionar(id: string, { faixa }: { faixa: boolean }) {
    setSelecionadas((atual) => {
      const base = podarSelecao(atual, idsDaTabela);
      if (faixa && ultimoMarcado.current) {
        const proximo = new Set(base);
        for (const marcada of faixaEntre(idsDaTabela, ultimoMarcado.current, id))
          proximo.add(marcada);
        return proximo;
      }
      return alternarId(base, id);
    });
    ultimoMarcado.current = id;
  }

  function selecionarTodas(marcar: boolean) {
    setSelecionadas(marcar ? new Set(idsDaTabela) : new Set());
    ultimoMarcado.current = null;
  }

  /** A tarefa recém-criada não passa nos filtros? Mantém à vista e diz em qual. */
  function garantirQueAparece(criada: Tarefa) {
    const reprovam = filtrosQueReprovam(
      criada,
      camposConsultaveis,
      preferencias.filtros,
      contextoDaConsulta,
    );
    if (reprovam.length === 0) return;
    setFixadas((atual) => ({
      chave: chaveDosFiltros,
      ids: new Set([...(atual.chave === chaveDosFiltros ? atual.ids : []), criada.id]),
    }));
    const nomes = [
      ...new Set(
        reprovam.map((f) => metasDeCampo.find((m) => m.id === f.campo)?.titulo ?? f.campo),
      ),
    ].join(", ");
    toast.info(`${t("Tarefa criada, mas ela não combina com o filtro")}: ${nomes}`);
  }

  function abrirModelos(novo: boolean) {
    setModeloNovo(novo);
    setModelosAberto(true);
  }

  /** Aplica um plano: cria TODAS as tarefas dele, na ordem, para o cliente escolhido. */
  async function criarDoPlano(novas: NovaTarefa[]) {
    const maiorPosicao = tarefas.reduce((m, tarefa) => Math.max(m, tarefa.position ?? 0), 0);
    const base = Math.max(maiorPosicao + 1, relogioEmSegundos());
    let primeira: Tarefa | undefined;
    for (const [i, nova] of novas.entries()) {
      try {
        const criada = await criarTarefa({ ...nova, position: base + i });
        if (criada) {
          garantirQueAparece(criada);
          primeira ??= criada;
        }
      } catch {
        // O hook já mostrou o erro da API; as próximas ainda são tentadas.
      }
    }
    if (primeira) toast.success(`${novas.length} ${t("tarefas criadas pelo plano")}`);
  }

  /** Cria a tarefa a partir de um modelo: início e prazo contados a partir de HOJE. */
  async function novaDoModelo(modelo: ModeloDeTarefa) {
    const maiorPosicao = tarefas.reduce((m, tarefa) => Math.max(m, tarefa.position ?? 0), 0);
    try {
      const criada = await criarTarefa({
        ...tarefaDoModelo(modelo, hojeNoFuso(agora, fuso), fuso),
        position: Math.max(maiorPosicao + 1, relogioEmSegundos()),
      });
      garantirQueAparece(criada);
      setAbertaId(criada.id);
    } catch {
      // O hook já mostrou o erro da API.
    }
  }

  /**
   * Cria uma tarefa. Ela já nasce com o que a tela está pedindo — como no Notion:
   *  1. os FILTROS ativos (status "é" X, nome "contém" teste, início "é" hoje…);
   *  2. o GRUPO em que a pessoa clicou no "+" (ou a coluna do Quadro): o valor do grupo
   *     vale mais que o filtro sobre o mesmo campo; o grupo "Sem valor" deixa o campo vazio;
   *  3. o DIA em que a pessoa clicou no Calendário (vira o prazo).
   */
  type OrigemDaNova = { dia?: string; grupo?: { campo: string; chave: string }; titulo?: string };
  function montarRascunho(origem?: OrigemDaNova): Tarefa {
    const herdados: Record<string, string | number | boolean | string[]> = {
      ...valoresDeNascimento(preferencias.filtros, camposConsultaveis, contextoDaConsulta),
    };
    const grupo = origem?.grupo;
    if (grupo) {
      const meta = metasDeCampo.find((m) => m.id === grupo.campo);
      delete herdados[grupo.campo];
      if (meta && grupo.chave !== "") {
        if (meta.tipo === "multi") herdados[grupo.campo] = [grupo.chave];
        else if (meta.tipo === "caixa") herdados[grupo.campo] = grupo.chave === "1";
        else if (meta.tipo === "numero") herdados[grupo.campo] = Number(grupo.chave);
        else herdados[grupo.campo] = grupo.chave;
      }
    }

    const { tarefa, personalizados, tituloVeioDoFiltro } = tarefaQueNasce(herdados, {
      opcoes,
      propriedades,
      fuso,
      tituloPadrao: "",
      dia: origem?.dia,
    });
    // O status já vem escolhido (o do filtro/coluna, ou o primeiro): o que a pessoa vê no
    // pop-up é exatamente o que será gravado.
    const opcaoInicial =
      opcoes.find((o) => o.id === tarefa.status_option_id) ??
      opcoes.find((o) => o.grupo === "pending") ??
      opcoes[0];
    const agoraIsoDoRascunho = new Date().toISOString();
    return {
      id: ID_DO_RASCUNHO,
      organization_id: "",
      title: origem?.titulo ?? (tituloVeioDoFiltro ? tarefa.title : ""),
      description: tarefa.description ?? null,
      due_date: tarefa.due_date ?? null,
      start_date: tarefa.start_date ?? null,
      priority: tarefa.priority ?? "medium",
      status: opcaoInicial?.grupo ?? "pending",
      status_option_id: opcaoInicial?.id ?? null,
      lead_id: null,
      contact_id: contatoFixo?.id ?? null,
      cliente_nome: contatoFixo?.nome ?? null,
      assigned_to: tarefa.assigned_to ?? null,
      created_by: null,
      created_at: agoraIsoDoRascunho,
      updated_at: agoraIsoDoRascunho,
      custom_fields: personalizados,
      cronograma_lado: null,
    };
  }

  /** O pop-up (painel lateral) de "Nova tarefa", já preenchido com o que a tela pede. */
  function novaTarefa(origem?: OrigemDaNova) {
    setRascunho(montarRascunho(origem));
  }

  // `ultimaPosicao`: duas criações na mesma fração de segundo (Enter, Enter) não podem empatar nem
  // trocar de ordem, e a lista na tela pode ainda não ter a anterior.
  function proximaPosicao() {
    const maiorPosicao = tarefas.reduce((m, tarefa) => Math.max(m, tarefa.position ?? 0), 0);
    const posicao = Math.max(maiorPosicao + 1, relogioEmSegundos(), ultimaPosicao.current + 1);
    ultimaPosicao.current = posicao;
    return posicao;
  }

  /** Grava uma tarefa montada (rascunho) de uma vez, com tudo o que ela traz. Lança se a API falhar. */
  async function gravarRascunho(r: Tarefa) {
    const personalizados = r.custom_fields ?? {};
    const criada = await criarTarefa({
      title: r.title.trim() || t("Sem título"),
      description: r.description,
      due_date: r.due_date,
      start_date: r.start_date ?? null,
      priority: r.priority,
      status_option_id: r.status_option_id ?? null,
      assigned_to: r.assigned_to,
      contact_id: r.contact_id,
      position: proximaPosicao(),
    });
    // A criação não aceita propriedades personalizadas nem o cronograma: entram logo em seguida.
    const extras: EdicaoDaTarefa = {};
    if (Object.keys(personalizados).length > 0) extras.custom_fields = personalizados;
    if (r.cronograma_lado) extras.cronograma_lado = r.cronograma_lado;
    if (Object.keys(extras).length > 0) void editarTarefaBase(criada.id, extras);
    garantirQueAparece({
      ...criada,
      custom_fields: { ...criada.custom_fields, ...personalizados },
      cronograma_lado: r.cronograma_lado ?? null,
    });
  }

  /** "Criar tarefa" no painel: grava o rascunho; se falhar, o painel fica aberto com o que foi preenchido. */
  async function criarDoRascunho() {
    if (!rascunho) return;
    try {
      await gravarRascunho(rascunho);
      setRascunho(null);
    } catch {
      // O hook já mostrou o erro da API.
    }
  }

  /**
   * O campo de baixo da tabela: título + Enter e a tarefa nasce, com o que a tela pede (filtros,
   * como no botão "Nova tarefa"). Devolve a promessa para o campo restaurar o texto se falhar.
   */
  async function criarRapida(titulo: string) {
    // Se a API falhar, o hook já mostrou o erro e o campo recebe o texto de volta (a promessa rejeita).
    await gravarRascunho(montarRascunho({ titulo }));
  }

  /** "Criar tarefa" no rascunho que veio de fora (Guia): um clique por vez; se falhar, fica aberto. */
  async function criarDoRascunhoInicial() {
    if (!rascunho || !rascunhoInicial || criandoRascunho) return;
    setCriandoRascunho(true);
    const deuCerto = await rascunhoInicial.aoCriar(rascunho);
    setCriandoRascunho(false);
    if (deuCerto) aoFecharPainel?.();
  }

  // O que o Guia diz da tarefa aberta (por que, como, onde). Quem abre com `topo` já trouxe o seu.
  const explicacao = (id: string | null) =>
    podeConfigurar && id ? <ExplicacaoDaTarefa tarefa={id} /> : null;

  if (soPainel) {
    const aberta = rascunhoInicial
      ? rascunho
      : apagarId
        ? null
        : (tarefas.find((x) => x.id === abertaId) ?? null);
    return (
      <>
        <PainelDaTarefa
          tarefa={aberta}
          colunas={colunas}
          podeEditar={podeEditar}
          formato={popup ? "popup" : "gaveta"}
          topo={topo ?? (rascunhoInicial ? null : explicacao(aberta?.id ?? null))}
          aviso={
            popup && !aberta && !apagarId && abertaId
              ? carregando
                ? {
                    titulo: t("Abrindo a tarefa…"),
                    texto: t("Só um instante."),
                    carregando: true,
                  }
                : {
                    titulo: t("Não encontrei esta tarefa"),
                    texto: falhou
                      ? t("Não foi possível ler as tarefas agora. Feche e tente de novo.")
                      : t("Ela pode ter sido apagada. Feche e abra de novo pela lista."),
                    carregando: false,
                  }
              : null
          }
          nova={
            rascunhoInicial && podeEditar
              ? {
                  aoCriar: () => void criarDoRascunhoInicial(),
                  aoMudarTitulo: (title) =>
                    setRascunho((atual) => (atual ? { ...atual, title } : atual)),
                  criando: criandoRascunho,
                }
              : undefined
          }
          aoSalvarDescricao={(tarefa, description) =>
            void editarTarefa(tarefa.id, { description }, { description })
          }
          aoApagar={(tarefa) => setApagarId(tarefa.id)}
          aoFechar={() => {
            setAbertaId(null);
            aoFecharPainel?.();
          }}
        />
        <AlertDialog
          open={apagarId !== null}
          onOpenChange={(aberto) => {
            if (aberto) return;
            setApagarId(null);
            if (!tarefas.some((x) => x.id === abertaId)) aoFecharPainel?.();
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Apagar tarefa?")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("Esta ação não pode ser desfeita.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (apagarId) void apagarTarefa(apagarId);
                  setApagarId(null);
                  setAbertaId(null);
                  aoFecharPainel?.();
                }}
              >
                {t("Apagar")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  // O botão dividido da Nova tarefa: no Modo agência (sem título) ele vai para a linha dos filtros.
  const botaoNova = podeEditar ? (
    // Botão dividido, como no Notion: a parte grande cria em branco; a seta abre os modelos.
    <div className="flex shrink-0 items-stretch rounded-xl bg-primary shadow-sm">
      <button
        aria-label={t("Nova tarefa")}
        type="button"
        onClick={() => novaTarefa()}
        className="inline-flex h-9 items-center gap-2 rounded-l-xl px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-[var(--color-accent-hover)]"
      >
        <Plus size={16} weight="bold" aria-hidden />
        <span className="hidden sm:inline">{t("Nova tarefa")}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("Modelos de tarefa")}
            title={t("Modelos de tarefa")}
            className="grid h-9 w-8 place-items-center rounded-r-xl border-l border-primary-foreground/25 text-primary-foreground transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            <CaretDown size={14} weight="bold" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {modelos.length > 0 ? (
            <>
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                {t("Criar a partir de um modelo")}
              </p>
              {modelos.map((m) => (
                <DropdownMenuItem
                  key={m.id}
                  className="gap-2"
                  onSelect={() => void novaDoModelo(m)}
                >
                  {m.repeat_enabled ? (
                    <ArrowsClockwise size={14} className="shrink-0 text-primary" aria-hidden />
                  ) : null}
                  <span className="truncate">{m.name}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </>
          ) : null}
          {planos.length > 0 ? (
            <>
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                {t("Criar a partir de um plano")}
              </p>
              {planos.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  className="gap-2"
                  onSelect={() => setPlanoEmAplicacao(p)}
                >
                  <TreeStructure size={14} className="shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{p.nome}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem className="gap-2" onSelect={() => abrirModelos(true)}>
            <Plus size={14} aria-hidden />
            {t("Novo modelo")}
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onSelect={() => abrirModelos(false)}>
            <ArrowsClockwise size={14} aria-hidden />
            {t("Gerenciar modelos e repetições")}
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onSelect={() => setPlanosAberto(true)}>
            <ListChecks size={14} aria-hidden />
            {t("Gerenciar planos de tarefa")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ) : null;

  return (
    <div
      className={
        contatoFixo || semTitulo
          ? "flex w-full min-w-0 flex-col gap-3"
          : "mx-auto flex w-full max-w-none min-w-0 flex-col gap-4 p-0 sm:px-8 sm:py-6 2xl:px-12"
      }
    >
      <header className="flex flex-col gap-3">
        <div className={semTitulo ? "hidden" : "flex items-start justify-between gap-3"}>
          {semTitulo ? (
            <div className="min-w-0" />
          ) : (
            <div className="min-w-0">
              {contatoFixo ? (
                <h2 className="text-base font-semibold">{t("Tarefas deste lead")}</h2>
              ) : (
                <h1 className="text-3xl font-bold tracking-tight">{t("Tarefas")}</h1>
              )}
              <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
                {t("Clique para editar. Arraste pelo ícone para reordenar.")}
              </p>
            </div>
          )}
        </div>
        <AbasDeVisualizacao
          duasLinhasNoCelular
          abas={abas}
          ativaId={ativaId}
          podeEditar={podeEditar}
          aoEscolher={escolherAba}
          aoReordenar={reordenarAbasNaTela}
          aoCriar={(nome, tipo) =>
            void criarVisao({ name: nome, type: tipo }).then((v) => v && escolherAba(v.id))
          }
          modelos={modelosDeVisao}
          aoCriarModelo={(id) => {
            const modelo = modelosDeVisao.find((m) => m.id === id);
            if (!modelo) return;
            // Já existe uma aba com o nome do modelo? Abre essa em vez de duplicar.
            const existente = visoes.find((v) => v.name === modelo.nome);
            if (existente) return escolherAba(existente.id);
            void criarVisao({ name: modelo.nome, type: modelo.tipo, config: modelo.config }).then(
              (v) => v && escolherAba(v.id),
            );
          }}
          aoConfigurar={() => setConfigurando(true)}
          direita={
            <>
              <BuscaEmLupa valor={busca} aoMudar={setBusca} placeholder={t("Buscar tarefas")} />
              <BarraDeConsulta
                campos={camposDaBarra}
                consulta={preferencias}
                aoMudar={mudarConsulta}
                salvamento={salvamento}
              />
              {botaoNova ? <div className="ml-1">{botaoNova}</div> : null}
            </>
          }
        />
      </header>

      {falhou ? (
        <p className="rounded-xl border border-error/30 bg-error-bg px-4 py-3 text-sm text-error-fg">
          {t("Não foi possível carregar as tarefas.")}
        </p>
      ) : null}

      {visualizacao === "calendario" ? (
        <CalendarioDeTarefas
          tarefas={tarefasVisiveis}
          opcoes={opcoes}
          fuso={fuso}
          tag={tag}
          hoje={hojeNoFuso(agora, fuso)}
          podeEditar={podeEditar}
          aoMudarPrazo={(tarefa, due_date) =>
            void editarTarefa(tarefa.id, { due_date }, { due_date })
          }
          aoCriarNoDia={(dia) => novaTarefa({ dia })}
          aoAbrir={(tarefa) => setAbertaId(tarefa.id)}
          colunas={colunasDoCalendario}
        />
      ) : visualizacao === "timeline" ? (
        <LinhaDoTempo
          tarefas={tarefasVisiveis}
          opcoes={opcoes}
          fuso={fuso}
          tag={tag}
          hoje={hojeNoFuso(agora, fuso)}
          podeEditar={podeEditar}
          aoMudarDatas={(tarefa, datas) => void editarTarefa(tarefa.id, datas, datas)}
          aoAbrir={(tarefa) => setAbertaId(tarefa.id)}
        />
      ) : visualizacao === "kanban" ? (
        <QuadroKanban
          tarefas={tarefasVisiveis}
          opcoes={opcoes}
          colunas={mostradas.filter((c) => c.id !== "titulo" && c.id !== "status")}
          podeEditar={podeEditar}
          aoAbrir={(tarefa) => setAbertaId(tarefa.id)}
          aoCriarNaColuna={
            podeEditar
              ? (opcao) => novaTarefa({ grupo: { campo: "status", chave: opcao.id } })
              : undefined
          }
          aoMudarStatus={(tarefa, opcao) =>
            void editarTarefa(
              tarefa.id,
              { status_option_id: opcao.id },
              { status_option_id: opcao.id, status: opcao.grupo },
            )
          }
        />
      ) : (
        <TabelaDoMotor
          rotuloDaTabela={t("Tarefas")}
          linhas={tarefasVisiveis}
          grupos={gruposDaTabela}
          idDe={(tarefa) => tarefa.id}
          colunas={mostradas}
          aoMoverColuna={moverColunaNoLayout}
          aoRedimensionarColuna={redimensionarColuna}
          fimDoCabecalho={
            podeConfigurar ? <NovaPropriedade aoCriar={criarPropriedade} /> : undefined
          }
          menuDaColuna={(coluna, titulo) => {
            const propriedade = propriedades.find((p) => `prop:${p.id}` === coluna.id);
            const comOpcoes = propriedade && TIPOS_COM_OPCOES.includes(propriedade.type);
            return (
              <MenuDaColuna
                titulo={titulo}
                nome={
                  propriedade && podeConfigurar
                    ? {
                        valor: propriedade.name,
                        aoSalvar: (name) => void editarPropriedade(propriedade.id, { name }),
                      }
                    : undefined
                }
                tipo={propriedade ? rotuloDoTipo(t, propriedade.type) : undefined}
                aoOcultar={
                  coluna.fixa || coluna.semOcultar ? undefined : () => alternarColuna(coluna.id)
                }
                aoLarguraPadrao={coluna.fixa ? undefined : () => larguraPadrao(coluna.id)}
                ordenacao={
                  camposDaBarra.some((c) => c.id === coluna.id)
                    ? {
                        atual:
                          preferencias.ordenacao?.[0]?.campo === coluna.id
                            ? preferencias.ordenacao[0]!.direcao
                            : null,
                        aoEscolher: (direcao) =>
                          mudarConsulta({
                            filtros: preferencias.filtros,
                            ordenacao: direcao ? [{ campo: coluna.id, direcao }] : undefined,
                            agrupar: preferencias.agrupar,
                            agruparPor: preferencias.agruparPor,
                            ordemDosGrupos: preferencias.ordemDosGrupos,
                          }),
                      }
                    : undefined
                }
                aoApagar={
                  propriedade && podeConfigurar
                    ? () => setApagarPropriedadeId(propriedade.id)
                    : undefined
                }
                renderizarEditor={
                  propriedade && podeConfigurar && comOpcoes
                    ? (voltar) => (
                        <EditorDeOpcoesDePropriedade
                          opcoes={propriedade.options}
                          aoMudar={(options) => void editarPropriedade(propriedade.id, { options })}
                          voltar={voltar}
                        />
                      )
                    : coluna.id === "status" && podeConfigurar
                      ? (voltar) => (
                          <EditorDeOpcoesDeStatus
                            opcoes={opcoes}
                            titulosDosGrupos={titulosDosGrupos}
                            voltar={voltar}
                            aoCriar={criarOpcao}
                            aoEditar={editarOpcao}
                            aoApagar={apagarOpcao}
                          />
                        )
                      : undefined
                }
              />
            );
          }}
          carregando={carregando}
          podeReordenar={podeEditar && !consultaAtiva(preferencias)}
          selecionadas={selecionadasVivas}
          aoSelecionar={podeEditar ? selecionar : undefined}
          aoSelecionarTodas={podeEditar ? selecionarTodas : undefined}
          aoReordenar={(id, destino) => void reordenar(id, destino)}
          aoCriar={podeEditar ? () => novaTarefa() : undefined}
          aoCriarRapido={podeEditar ? criarRapida : undefined}
          aoCriarComDetalhes={podeEditar ? (titulo) => novaTarefa({ titulo }) : undefined}
          aoCriarNoGrupo={
            podeEditar && preferencias.agrupar
              ? (chave) =>
                  novaTarefa({
                    grupo: {
                      campo: preferencias.agrupar!,
                      chave: chave === "__vazio" ? "" : chave,
                    },
                  })
              : undefined
          }
          rotuloDeCriarNoGrupo={t("Nova tarefa neste grupo")}
          rotuloDeCriar={t("Nova tarefa")}
          vazio={
            tarefas.length > 0 ? t("Nenhuma tarefa com esses filtros.") : t("Nenhuma tarefa ainda.")
          }
          acoesDaLinha={
            podeEditar
              ? (tarefa) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("Ações da tarefa")}
                        className="grid h-8 w-8 place-items-center rounded-md text-text-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:bg-secondary focus-visible:opacity-100 data-[state=open]:opacity-100"
                      >
                        <DotsThree size={18} weight="bold" aria-hidden />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="gap-2 text-error-fg"
                        onSelect={() => setApagarId(tarefa.id)}
                      >
                        <Trash size={14} aria-hidden />
                        {t("Apagar")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              : undefined
          }
        />
      )}

      {podeEditar && visualizacao === "tabela" ? (
        <AcoesEmMassa
          quantidade={idsSelecionados.length}
          opcoesDeStatus={opcoes}
          titulosDosGrupos={titulosDosGrupos}
          prioridades={prioridades}
          membros={membros}
          fuso={fuso}
          aoAplicar={(mudancas, local) => void editarVarias(idsSelecionados, mudancas, local)}
          aoApagar={() => setApagarVariasAberto(true)}
          aoLimpar={() => setSelecionadas(new Set())}
        />
      ) : null}

      <AplicarPlano
        plano={planoEmAplicacao}
        fuso={fuso}
        hoje={hojeNoFuso(agora, fuso)}
        organizacao={nomeDaOrganizacao}
        aoFechar={() => setPlanoEmAplicacao(null)}
        aoCriar={criarDoPlano}
      />

      <Dialog
        open={planosAberto}
        onOpenChange={(a) => {
          setPlanosAberto(a);
          // Planos novos ou editados aparecem no menu na hora.
          if (!a) void planosQ.refetch();
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-3xl gap-4 overflow-y-auto p-5 sm:rounded-2xl">
          <DialogTitle className="sr-only">{t("Planos de tarefa")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("Sequências reutilizáveis de tarefas.")}
          </DialogDescription>
          {planosAberto ? <PlanosDeTarefa embutido /> : null}
        </DialogContent>
      </Dialog>

      <ModelosDeTarefa
        // `key`: reabrir pelo "Novo modelo" volta ao formulário em branco, e pelo "Gerenciar" à lista.
        key={`${modelosAberto}-${modeloNovo}`}
        aberto={modelosAberto}
        aoFechar={() => setModelosAberto(false)}
        modelos={modelos}
        opcoesDeStatus={opcoes}
        membros={membros}
        fuso={fuso}
        tag={tag}
        agora={agora}
        podeEditar={podeEditar}
        comecarNovo={modeloNovo}
        aoCriar={criarModelo}
        aoEditar={editarModelo}
        aoApagar={apagarModelo}
      />

      <ConfigurarVisualizacao
        aberto={configurando}
        aoFechar={() => setConfigurando(false)}
        nome={visaoAtiva?.name ?? padrao.preferencias.nome ?? t("Tabela")}
        tipo={visualizacao}
        podeEditar={podeEditar && (visaoAtiva?.editavel ?? true)}
        ehPadrao={!visaoAtiva}
        podeApagarPadrao={!visaoAtiva && visoes.length > 0}
        aoArquivar={
          visaoAtiva && visaoAtiva.editavel === false
            ? () => {
                restaurarBaseSeUltima(visaoAtiva.id);
                void arquivarVisao(visaoAtiva.id);
              }
            : undefined
        }
        aoRenomear={(nome) =>
          visaoAtiva
            ? void editarVisao(visaoAtiva.id, { name: nome })
            : padrao.atualizar((p) => ({ ...p, nome }))
        }
        aoTrocarTipo={(tipo) => visaoAtiva && void editarVisao(visaoAtiva.id, { type: tipo })}
        propriedades={
          visualizacao === "tabela" || visualizacao === "kanban"
            ? resolvidas.map((c) => ({
                id: c.id,
                titulo: c.titulo,
                icone: c.icone,
                visivel: c.visivel,
                obrigatoria: c.fixa || c.semOcultar,
              }))
            : visualizacao === "calendario"
              ? resolvidas
                  .filter((c) => c.id !== "titulo" && c.id !== "descricao")
                  .map((c) => ({
                    id: c.id,
                    titulo: c.titulo,
                    icone: c.icone,
                    visivel: idsNoCalendario.has(c.id),
                  }))
              : []
        }
        dicaDasPropriedades={
          visualizacao === "calendario"
            ? t("Escolha o que aparece dentro de cada tarefa no calendário, abaixo do título.")
            : undefined
        }
        aoMover={moverColunaNoLayout}
        aoAlternar={visualizacao === "calendario" ? alternarNoCalendario : alternarColuna}
        aoMostrarTodas={(mostrar) =>
          visualizacao === "calendario"
            ? atualizar((p) => ({
                ...p,
                calendario: {
                  propriedades: mostrar
                    ? resolvidas
                        .filter((c) => c.id !== "titulo" && c.id !== "descricao")
                        .map((c) => c.id)
                    : [],
                },
              }))
            : atualizar((p) => ({
                ...p,
                visiveis: Object.fromEntries(
                  resolvidas.filter((c) => !c.fixa && !c.semOcultar).map((c) => [c.id, mostrar]),
                ),
              }))
        }
        aoDuplicar={visaoAtiva ? () => duplicarVisao(visaoAtiva.id) : undefined}
        aoApagar={visaoAtiva || visoes.length > 0 ? () => setApagarVisaoId(ativaId) : undefined}
      />

      {/* "Nova tarefa": o pop-up central, com todas as propriedades de uma vez (como o compromisso). */}
      <PainelDaTarefa
        nova={{
          aoCriar: () => void criarDoRascunho(),
          aoMudarTitulo: (title) => setRascunho((atual) => (atual ? { ...atual, title } : atual)),
        }}
        tarefa={rascunho}
        colunas={colunas}
        podeEditar={podeEditar}
        aoSalvarDescricao={(tarefa, description) =>
          void editarTarefa(tarefa.id, { description }, { description })
        }
        aoApagar={() => setRascunho(null)}
        aoFechar={() => setRascunho(null)}
      />

      <PainelDaTarefa
        tarefa={tarefas.find((x) => x.id === abertaId) ?? null}
        topo={explicacao(tarefas.some((x) => x.id === abertaId) ? abertaId : null)}
        colunas={colunas}
        podeEditar={podeEditar}
        aoSalvarDescricao={(tarefa, description) =>
          void editarTarefa(tarefa.id, { description }, { description })
        }
        aoApagar={(tarefa) => {
          setAbertaId(null);
          setApagarId(tarefa.id);
        }}
        aoFechar={() => setAbertaId(null)}
      />

      <AlertDialog
        open={apagarVisaoId !== null}
        onOpenChange={(aberto) => !aberto && setApagarVisaoId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Apagar visualização?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("A visualização some para todos. As tarefas não são apagadas.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (apagarVisaoId) {
                  if (apagarVisaoId === ID_DA_PADRAO) {
                    padrao.atualizar((p) => ({ ...p, oculta: true }));
                    const primeira = ordemDasAbas.find((a) => a.id !== ID_DA_PADRAO);
                    if (primeira) escolherAba(primeira.id);
                  } else {
                    if (apagarVisaoId === ativaId) escolherAba(ID_DA_PADRAO);
                    restaurarBaseSeUltima(apagarVisaoId);
                    void apagarVisao(apagarVisaoId);
                  }
                }
                setApagarVisaoId(null);
              }}
            >
              {t("Apagar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={apagarVariasAberto} onOpenChange={setApagarVariasAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Apagar tarefas selecionadas?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("As tarefas selecionadas serão apagadas. Esta ação não pode ser desfeita.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                void apagarVarias(idsSelecionados);
                setSelecionadas(new Set());
                setApagarVariasAberto(false);
              }}
            >
              {t("Apagar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={apagarId !== null} onOpenChange={(aberto) => !aberto && setApagarId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Apagar tarefa?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("Esta ação não pode ser desfeita.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (apagarId) void apagarTarefa(apagarId);
                setApagarId(null);
              }}
            >
              {t("Apagar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={apagarPropriedadeId !== null}
        onOpenChange={(aberto) => !aberto && setApagarPropriedadeId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Apagar propriedade?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "Os valores desta propriedade em todas as tarefas serão apagados. Esta ação não pode ser desfeita.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (apagarPropriedadeId) void apagarPropriedade(apagarPropriedadeId);
                setApagarPropriedadeId(null);
              }}
            >
              {t("Apagar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
