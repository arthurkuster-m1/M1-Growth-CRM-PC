"use client";

import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { registrarDesfazer, valoresAntes } from "@/lib/motor/desfazer";
import { lerDiaDaColagem } from "@/lib/motor/planilha";
import { NumeroQueCabe } from "@/components/ui/NumeroQueCabe";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Fragment, useEffect, useMemo, useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { DialogoDaVenda, type DadosDaVenda } from "@/components/vendas/DialogoDaVenda";
import { SeletorDeFunis, type FunilDaBarra } from "@/components/clientes/BarraDeFunis";
import { cn } from "@/lib/utils";
import { FichaSimples, type AbaDaFichaSimples } from "@/components/clientes/FichaSimples";
import {
  COLUNAS_DO_ESSENCIAL,
  ehDoEssencial,
  NOMES_NO_ESSENCIAL,
} from "@/components/clientes/lista-do-essencial";
import { NovoCliente } from "@/components/crm-simples/NovoCliente";
import { useClientesSimples } from "@/hooks/crm/useClientesSimples";
import { haQuantoTempo, situacaoDoCliente } from "@/lib/crm/clientes-simples";
import { NovoLeadDoCRM } from "@/components/clientes/NovoLeadDoCRM";
import { JanelaDoAtivo } from "@/components/clientes/JanelaDoAtivo";
import {
  QuadroDeOportunidades,
  type GrupoDoQuadro,
} from "@/components/clientes/QuadroDeOportunidades";
import { RegistrarAcaoEmMassaDialog } from "@/components/clientes/RegistrarAcaoEmMassaDialog";
import { AbrirConversaDoLead } from "@/components/kanban/AbrirConversaDoLead";
import { coolingLabel } from "@/lib/kanban/card-state";
import {
  MODELOS_DA_LISTA_UNICA,
  MODELOS_DAS_OPORTUNIDADES,
  MODELOS_DOS_CLIENTES,
} from "@/lib/clientes/modelos-de-visao";
import { criarNegocio } from "@/lib/clientes/criar-negocio";
import { idsPedidosPeloFiltro, negocioAtual, negociosEmOrdem } from "@/lib/clientes/negocio-atual";
import { FichaUnica, type AbaDaFicha } from "@/components/clientes/FichaUnica";
import { AbrirOportunidade } from "@/components/vendas/AbrirOportunidade";
import type { RiskBucket } from "@/lib/leads/risk-radar";
import { useCadenciaAtiva } from "@/hooks/marketing/useCadenciaAtiva";
import { rotuloDaCadencia } from "@/lib/cadencia/hoje";
import { useCadenciaDeHoje } from "@/hooks/marketing/useCadenciaDeHoje";
import { atrasoEmDias, venceAteHoje } from "@/lib/cadencia/hoje";
import { useRadarDasOportunidades } from "@/hooks/leads/useRadarDasOportunidades";
import { ResultadoRapidoDaLigacao } from "@/components/clientes/ResultadoRapidoDaLigacao";
import { prioridadeDaFila } from "@/lib/leads/resultados-rapidos";
import { BotaoWhatsApp } from "@/components/clientes/BotaoWhatsApp";
import { ConfirmarDataDaProximaAcao } from "@/components/clientes/ConfirmarDataDaProximaAcao";
import { ConfigDaProspeccaoDialog } from "@/components/clientes/ConfigDaProspeccaoDialog";
import { ModoProspeccao, type LeadDaProspeccao } from "@/components/clientes/ModoProspeccao";
import {
  carregarConfigDaProspeccao,
  CONFIG_PADRAO_DA_PROSPECCAO,
  resultadosAtivosDaConfig,
  salvarConfigDaProspeccao,
  type ConfigDaProspeccao,
} from "@/lib/leads/config-de-prospeccao";
import { QuadroDoCiclo } from "@/components/clientes/QuadroDoCiclo";
import {
  QuadroDeEtapas,
  type EtapaDoQuadro,
  type GrupoDeEtapas,
} from "@/components/clientes/QuadroDeEtapas";
import { CelulaDeEtiquetas } from "@/components/clientes/CelulaDeEtiquetas";
import { LoseLeadDialog } from "@/components/kanban/LoseLeadDialog";
import { telefoneE164 } from "@/components/leads/FichaDoLead";
import { AbasDeVisualizacao } from "@/components/motor/AbasDeVisualizacao";
import { BuscaEmLupa } from "@/components/motor/BuscaEmLupa";
import { BarraDeConsulta, type CampoDaBarra } from "@/components/motor/BarraDeConsulta";
import { CelulaDeCaixa } from "@/components/motor/CelulaDeCaixa";
import { CelulaDePessoa } from "@/components/motor/CelulaDePessoa";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { CelulaDeDia } from "@/components/motor/CelulaDeDia";
import { ConfigurarVisualizacao } from "@/components/motor/ConfigurarVisualizacao";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { MenuDaColuna } from "@/components/motor/MenuDaColuna";
import {
  COR_DO_CICLO,
  CICLOS_DE_VIDA,
  ehCicloDeVida,
  ROTULO_DO_CICLO,
  ROTULO_PLURAL_DO_CICLO,
} from "@/lib/ciclo-de-vida";
import { BASE_DA_COR } from "@/lib/motor/cores";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { AcoesEmMassaDeClientes } from "@/components/clientes/AcoesEmMassaDeClientes";
import {
  TabelaDoMotor,
  type ColunaDoMotor,
  type LinhaFilha,
} from "@/components/motor/TabelaDoMotor";
import { useActiveOrg, useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { useRotuloDaForma } from "@/hooks/financeiro/useTaxasDePagamento";
import { ComentariosEmMassaDialog } from "@/components/clientes/ComentariosEmMassaDialog";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { usePaineisDoCrm } from "@/hooks/crm/usePaineisDoCrm";
import { useT } from "@/hooks/i18n/useT";
import { OlhoDosPaineis } from "@/components/clientes/OlhoDosPaineis";
import { reordenarAbas } from "@/lib/motor/ordem-das-abas";
import { useConsultaEmRascunho } from "@/hooks/motor/useConsultaEmRascunho";
import { useVisoesSalvas } from "@/hooks/motor/useVisoesSalvas";
import { useVisualizacao } from "@/hooks/motor/useVisualizacao";
import { apiClient } from "@/lib/api/client";
import { pedirPagamentoDaOportunidade } from "@/lib/vendas-cliente";
import { ROLE_RANK } from "@/lib/auth/types";
import { lerNumero } from "@/lib/marketing/calculadora";
import {
  aplicarConsulta,
  intervaloDoPeriodo,
  OPERADORES_DO_TIPO,
  TIPOS_AGRUPAVEIS,
  type CampoConsultavel,
} from "@/lib/motor/consulta";
import { etapaEmAndamento, proximaEtapa } from "@/lib/leads/proxima-etapa";
import {
  moverColuna,
  resolverColunas,
  type PreferenciasDaTabela,
  alternarVisibilidade,
} from "@/lib/motor/layout";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import {
  ArrowRight,
  CalendarBlank,
  ChatCircle,
  InstagramLogo,
  Gear,
  Phone,
  Rows,
  Kanban,
  TextAa,
  Users,
  UploadSimple,
  Plus,
  WhatsappLogo,
} from "@/lib/ui/icons";
import type {
  ClienteDaLista,
  ParticipacaoDoCliente,
  VendaAtivaDoCliente,
} from "@/app/api/v1/clientes/route";
import { corDaEtapa as corDaEtapaDoFunil } from "@/lib/funil/cores-da-etapa";
import { STATUS_DA_VENDA, type Venda } from "@/lib/vendas";
interface Funil {
  id: string;
  name: string;
  is_default: boolean;
}
/** Um lugar na fila da ficha: o cliente e o negócio que a linha mostra. */
interface PassoDaFila {
  contactId: string;
  negocioId: string | null;
}

interface Etapa {
  id: string;
  pipeline_id: string;
  name: string;
  color?: string | null;
  position: number;
  is_won: boolean;
  is_lost: boolean;
  qualification?: "mql" | "disqualified" | null;
  win_probability?: number | null;
}
interface Dados {
  funis: Funil[];
  etapas: Etapa[];
  campanhas?: Array<{
    id: string;
    name: string;
    status?: string;
    channel?: string;
    pipeline_id?: string | null;
  }>;
  clientes: ClienteDaLista[];
  anuncios_por_id?: Record<string, string>;
  lps_por_id?: Record<string, string>;
  pode_editar: boolean;
  pode_gerir: boolean;
}

/** Uma linha da tabela: o lead (contato) e, num funil escolhido, a participação dele nele. */
interface Linha extends ClienteDaLista {
  participacao: ParticipacaoDoCliente | null;
  /** Identifica a linha: o contato (Clientes) ou a oportunidade (Oportunidades). */
  chave: string;
}

const TODOS = "todos";
const ROTULO_DA_VENDA: Record<string, string> = {
  interesse: "Possível venda",
  comprometida: "Previsto",
  concluida: "Pago",
  recorrencia_ativa: "Recorrência ativa",
  recorrencia_encerrada: "Recorrência encerrada",
  cancelada: "Cancelado",
};
const COR_DA_VENDA: Record<string, string> = {
  interesse: "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  comprometida: "border-yellow-500/70 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  concluida: "border-green-500/60 bg-green-500/10 text-green-700 dark:text-green-300",
  recorrencia_ativa: "border-indigo-500/60 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  recorrencia_encerrada: "border-stone-500/60 bg-stone-500/10 text-stone-700 dark:text-stone-300",
  cancelada: "border-gray-400/70 bg-gray-500/10 text-muted-foreground",
};
const ID_DA_PADRAO = "padrao";

/** O Radar de risco na tabela: do mais urgente ao menos. */
const BALDES_DO_RADAR: readonly RiskBucket[] = ["critico", "em_risco", "em_voo", "em_dia"];
const ROTULO_DO_RADAR: Record<RiskBucket, string> = {
  critico: "Crítico",
  em_risco: "Em risco",
  em_voo: "Em voo",
  em_dia: "Em dia",
};
const COR_DO_RADAR: Record<RiskBucket, CorDaOpcao> = {
  critico: "red",
  em_risco: "orange",
  em_voo: "blue",
  em_dia: "green",
};

/** Propriedades que são da OPORTUNIDADE: não aparecem na aba Clientes. */
const SO_DE_OPORTUNIDADES: ReadonlySet<string> = new Set([
  "funis",
  "etapa",
  "campanha",
  "status",
  "responsavel",
  "proxima-acao",
  "proxima-acao-em",
  "vendas-ativas",
  "valor",
  "previsao",
  "sem-resposta",
  "radar",
  "ligar",
  "whatsapp",
  "instagram",
  "inbox",
  "acao",
  "comentarios",
  "cliente",
  "entrou-no-funil",
  "produtos",
  "status-venda",
  "forma-de-pagamento",
  "parcelas",
  "pago",
  "previsto",
  "posicionamento",
  "resultado-rapido",
  "tentativas",
  "cadencia",
  "sem-resposta",
  "op-tempo-na-etapa",
  "op-ultima-atividade",
  "op-atribuido-em",
  "op-criado-por",
  "op-retomada",
  "op-utm-fonte",
  "op-utm-meio",
  "op-utm-campanha",
  "op-utm-termo",
  "op-utm-conteudo",
  "op-etapa-da-perda",
  "op-motivo-da-perda",
  "op-dias-ate-perder",
  "op-interesse",
  "op-tags",
]);
/** Saíram da tabela de Oportunidades (ficam em Vendas ou em Clientes). */
const FORA_DE_OPORTUNIDADES: ReadonlySet<string> = new Set([
  "funis",
  "status-venda",
  "forma-de-pagamento",
  "parcelas",
  "email",
  "resultado-rapido",
]);
/** Propriedades que são só da PESSOA: não aparecem na aba Oportunidades. */
const SO_DE_CLIENTES: ReadonlySet<string> = new Set([
  "dono",
  "ativo-ate",
  "oportunidades-abertas",
  "origem-campanha",
  "origem-posicionamento",
  "funis-ate-comprar",
  "dias-ate-comprar",
  "ciclo",
  "mql",
  "entrou",
  "primeira-compra",
  "abordagem",
  "ltv",
  "ltv-previsto",
  "interesse",
  "vendas",
  "vendas-ativas",
  "tags",
  "atividade",
  "ultimo-pagamento",
  "proximo-pagamento",
]);
/**
 * Lista única: colunas que dizem a MESMA coisa que outra (a pessoa e a oportunidade dividem a linha).
 * Cliente = Nome, Tags do cliente = Tags e o Gestor virou o Responsável.
 */
const REPETIDAS_NA_UNICA: ReadonlySet<string> = new Set(["cliente", "op-tags", "dono"]);
/** Lista única: o que aparece de fábrica, nesta ordem. */
const COLUNAS_DO_DIA: readonly string[] = [
  "nome",
  "etapa",
  "comentarios",
  "op-valor",
  "proxima-acao",
  "proxima-acao-em",
  "campanha",
  "responsavel",
  "telefone",
  "whatsapp",
  "inbox",
  "produtos",
  "tentativas",
  "radar",
  "ciclo",
  "ltv",
];
const TIPOS_DO_CRM = ["tabela", "kanban"] as const;
const SO_TABELA = ["tabela"] as const;

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * O CRM FINAL: a página Clientes. Uma lista de leads (um por telefone), a seleção do funil
 * ("Todos" é a lista completa) e o motor das Tarefas — abas de visualização salvas (Tabela ou
 * Quadro), filtros, ordem, agrupamento e colunas que se escondem e reordenam. As células da
 * tabela se editam no lugar, como no Notion.
 */
export function ClientesCRM({
  modo = "clientes",
}: {
  /**
   * `oportunidades`: os negócios por funil (quadro por padrão), com as próprias visualizações.
   * `unica`: a LISTA ÚNICA — uma linha por pessoa, já com o negócio atual dela (etapa, valor, próxima
   * ação, campanha), as filas do dia e a prospecção. Abrir leva à Ficha única.
   */
  modo?: "clientes" | "oportunidades" | "unica";
} = {}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const router = useRouter();
  const caminho = usePathname();
  const parametros = useSearchParams();
  const queryClient = useQueryClient();
  const org = useActiveOrg();
  const eu = useUsuarioSeguro()?.id;
  const role = org?.role ?? "viewer";

  const rotuloDaFormaDe = useRotuloDaForma();
  const ehOportunidades = modo === "oportunidades";
  const ehUnica = modo === "unica";
  /** As linhas trazem UM negócio cada (dá para trabalhar a lista: filas, funis, prospecção). */
  const comNegocio = ehOportunidades || ehUnica;
  /** O plano Essencial: a lista única sem funil, etapa nem filas de prospecção, com a ficha simples. */
  const simples = ehUnica && org?.plano === "essencial";
  const tela = ehOportunidades
    ? "oportunidades"
    : simples
      ? "clientes-essencial"
      : ehUnica
        ? "clientes-unica"
        : "clientes";
  // `?funil=` aceita um id, vários separados por vírgula, ou "todos"/nada (= todos). Com UM só, a tela
  // se comporta como o funil aberto; com vários, a lista mostra a soma dos funis marcados.
  const idsEscolhidos = (simples ? "" : (parametros.get("funil") ?? ""))
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x && x !== TODOS);
  const funilEscolhido = idsEscolhidos.length === 1 ? idsEscolhidos[0]! : TODOS;
  const multiplosFunis: ReadonlySet<string> | null =
    idsEscolhidos.length > 1 ? new Set(idsEscolhidos) : null;
  const funilPermitido = (funilId: string | null) =>
    !multiplosFunis || (funilId !== null && multiplosFunis.has(funilId));
  const [busca, setBusca] = useState("");
  // "Agora" fixado na montagem: a tela não recalcula o relógio a cada render.
  const [agora] = useState(() => Date.now());
  const hojeIso = new Date(agora).toISOString().slice(0, 10);
  /** O dia de hoje no relógio de quem olha (o `hojeIso` acima é o dia UTC). */
  const hojeLocal = new Intl.DateTimeFormat("en-CA").format(new Date(agora));
  // O radar de cada oportunidade aberta (mesma classificação da IA); negócio fora da lista está em dia.
  const radarPorLead = useRadarDasOportunidades(!simples).data;
  const baldeDoRadar = (l: Linha): RiskBucket | null => {
    const p = l.participacao;
    if (!p || p.status !== "open" || !radarPorLead) return null;
    return radarPorLead.get(p.lead_id) ?? "em_dia";
  };
  const [configurando, setConfigurando] = useState(false);
  const [selecionadas, setSelecionadas] = useState<ReadonlySet<string>>(new Set());
  const [perdendo, setPerdendo] = useState<{
    leadId: string;
    funilId: string;
    etapaId?: string;
  } | null>(null);
  const [novoLeadAberto, setNovoLeadAberto] = useState(false);
  const [novaOportunidade, setNovaOportunidade] = useState(false);
  const [prospectando, setProspectando] = useState(false);
  const [configProspeccao, setConfigProspeccao] = useState(false);
  const [configDaProspeccao, setConfigDaProspeccao] = useState<ConfigDaProspeccao>(
    CONFIG_PADRAO_DA_PROSPECCAO,
  );
  // A configuração fica neste navegador: lê depois da hidratação, não no useState.
  useEffect(() => setConfigDaProspeccao(carregarConfigDaProspeccao()), []);
  /** Os botões de ligação da tabela e da ficha: os mesmos (e com as mesmas mudanças) do modo prospecção. */
  const resultadosDaLigacao = resultadosAtivosDaConfig({ ...configDaProspeccao, tipo: "ligacao" });
  const [filtrando, setFiltrando] = useState(false);
  /** A próxima ação foi escrita: pede a confirmação da data (a atual já vem escolhida). */
  const [confirmandoAcao, setConfirmandoAcao] = useState<{
    /** Nulo = o cliente ainda não tem negócio aberto: ele nasce ao confirmar. */
    leadId: string | null;
    contactId: string;
    texto: string;
    dataAtual: string | null;
  } | null>(null);
  /** Lista única: a ficha aberta (o cliente, o negócio e a aba em que ela começa). */
  const [ficha, setFicha] = useState<{
    fila?: PassoDaFila[];
    contactId: string;
    negocioId: string | null;
    aba: AbaDaFicha;
  } | null>(null);
  /** Essencial: a aba em que a ficha simples abre (as setas mantêm a que está aberta). */
  const [abaSimples, setAbaSimples] = useState<AbaDaFichaSimples>("atendimento");
  /** Lista única: as pessoas com os outros negócios abertos embaixo da linha ("+1"). */
  const [desdobradas, setDesdobradas] = useState<ReadonlySet<string>>(new Set());
  /** Editar os comentários das oportunidades selecionadas (texto inicial = o que foi colado). */
  const [comentariosEmMassa, setComentariosEmMassa] = useState<string | null>(null);
  /** O lead em que se registra uma ação rápida (ligação, mensagem…) direto da tabela. */
  const [acaoDoContato, setAcaoDoContato] = useState<string | null>(null);
  /** Etapas (ids) que filtram a lista de oportunidades; null = todas. */
  const [etapasFiltro, setEtapasFiltro] = useState<string[] | null>(null);
  /** Status de venda que a tabela mostra (vazio = todos): "só abertas", "só concluídas"… */
  // (guardado na visualização: ver `statusDasVendas` logo depois de `preferencias`)
  /** A venda aberta no popup (carregada inteira ao clicar). */
  const [vendaAberta, setVendaAberta] = useState<{
    venda: Venda;
    nome: string;
  } | null>(null);
  /** O número do topo que está "aberto": a lista mostra só quem compõe aquele número. */
  const cadenciaDeHoje = useCadenciaDeHoje(comNegocio);
  const cadenciaAtiva = useCadenciaAtiva(comNegocio);
  /** `?cadencia=ativa` (todos em cadência) ou `?cadencia=2` (os que estão no passo 2). */
  const cadenciaFiltro = parametros.get("cadencia");
  // O olho: esconde os números e os funis para sobrar tela para a lista.
  const paineis = usePaineisDoCrm(tela);
  const { recursos, dias_para_sumido: diasParaSumido } = useModeloDeCrm();
  /** Essencial: a última visita, o próximo horário e quem deve, de cada cliente. */
  const visitas = useClientesSimples(simples).data;
  const visitasPorCliente = useMemo(
    () => new Map((visitas?.clientes ?? []).map((c) => [c.id, c])),
    [visitas],
  );
  const [destaque, setDestaque] = useState<
    | null
    | "ligarhoje"
    | "proximos5"
    | "cadencia"
    | "faturamento"
    | "abertos"
    | "abertas"
    | "compraram"
    | "vendas"
    | "mql"
    | "semcontato"
    | "sempasso"
    | "vieram"
    | "sumidos"
    | "devendo"
  >(null);
  /** O status do ciclo de vida que filtra a lista (clique de novo para soltar). */
  const [cicloFiltro, setCicloFiltro] = useState<(typeof CICLOS_DE_VIDA)[number] | null>(null);

  // Lista única: a ficha e o "+1" precisam de TODOS os negócios da pessoa; o funil filtra aqui na tela.
  const funilDaConsulta = ehUnica ? TODOS : funilEscolhido;
  const chaveDaConsulta = ["clientes", funilDaConsulta] as const;
  const consulta = useQuery({
    queryKey: chaveDaConsulta,
    queryFn: async () =>
      (await apiClient.get<{ data: Dados }>(`/api/v1/clientes?funil=${funilDaConsulta}`)).data,
    staleTime: 10_000,
  });
  const dados = consulta.data;
  const funilAtual = dados?.funis.find((f) => f.id === funilEscolhido) ?? null;
  const primeiroFunilId = dados?.funis[0]?.id ?? null;
  const funilValido = funilEscolhido === TODOS || funilAtual !== null;

  const membrosDaEquipe = useAssignableMembers(true);
  const membros = (membrosDaEquipe.data ?? []).map((m) => ({
    id: m.user_id,
    nome: m.full_name?.trim() || t("Sem nome"),
  }));
  const nomeDoMembro = (id: string | null) => membros.find((m) => m.id === id)?.nome ?? null;

  const podeEditar = (dados?.pode_editar ?? false) && ROLE_RANK[role] >= ROLE_RANK.agent;

  // As abas salvas do CRM (da organização, como as de Tarefas): cada uma é Tabela ou Quadro,
  // com os próprios filtros, ordem e colunas. "Tabela" é a aba de fábrica.
  const padrao = useVisualizacao(tela);
  const { visoes, salvarConfig, criarVisao, editarVisao, apagarVisao, arquivarVisao } =
    useVisoesSalvas(tela, podeEditar);
  const posicaoDaPadrao = padrao.preferencias.posicao ?? -1_000_000;
  // A de fábrica é uma visualização como as outras: pode ser apagada (some das abas) — desde que
  // reste outra para abrir.
  const padraoOculta = padrao.preferencias.oculta === true && visoes.length > 0;
  const ordemDasAbas = [
    ...(padraoOculta ? [] : [{ id: ID_DA_PADRAO, posicao: posicaoDaPadrao }]),
    ...visoes.map((v) => ({ id: v.id, posicao: v.position })),
  ].sort((a, b) => a.posicao - b.posicao);
  const abaPedidaBruta = parametros.get("v");
  const abaPedida = padraoOculta && abaPedidaBruta === ID_DA_PADRAO ? null : abaPedidaBruta;
  const visaoAtiva =
    abaPedida === ID_DA_PADRAO
      ? undefined
      : (visoes.find((v) => v.id === abaPedida) ??
        (abaPedida ? undefined : visoes.find((v) => v.id === ordemDasAbas[0]?.id)));
  const reordenarAbasNaTela = (id: string, antesDeId: string | null) => {
    for (const { id: alvo, posicao } of reordenarAbas(ordemDasAbas, id, antesDeId)) {
      if (alvo === ID_DA_PADRAO) padrao.atualizar((p) => ({ ...p, posicao }));
      else void editarVisao(alvo, { position: posicao });
    }
  };
  const ativaId = visaoAtiva?.id ?? ID_DA_PADRAO;
  // Em Oportunidades o quadro do funil é a visão de abertura; "Tabela" continua a um clique.
  // O tipo da de fábrica é escolhido como o de qualquer outra; sem escolha, Oportunidades abre em
  // quadro e o resto em tabela — e o nome da aba diz o que ela é.
  const tipoDaPadrao: "tabela" | "kanban" =
    padrao.preferencias.visualizacao === "kanban" || padrao.preferencias.visualizacao === "tabela"
      ? padrao.preferencias.visualizacao
      : ehOportunidades
        ? "kanban"
        : "tabela";
  const nomeDaPadrao =
    padrao.preferencias.nome ?? (tipoDaPadrao === "kanban" ? t("Quadro") : t("Tabela"));
  const vista =
    !simples && (visaoAtiva ? visaoAtiva.type : tipoDaPadrao) === "kanban" ? "quadro" : "tabela";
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
  /** Os status de venda que a tabela mostra (vazio = todos): ficam salvos na visualização. */
  const statusDasVendas = useMemo<ReadonlySet<string>>(
    // Clientes não filtra por venda (isso é da aba Oportunidades).
    () => new Set<string>(),
    [preferencias.statusDasVendas, ehOportunidades],
  );
  const setStatusDasVendas = (
    novo: ReadonlySet<string> | ((atual: ReadonlySet<string>) => ReadonlySet<string>),
  ) => {
    const valor = typeof novo === "function" ? novo(statusDasVendas) : novo;
    const lista = [...valor].filter((v): v is (typeof STATUS_DA_VENDA)[number] =>
      (STATUS_DA_VENDA as readonly string[]).includes(v),
    );
    atualizar((p) => ({ ...p, statusDasVendas: lista.length > 0 ? lista : undefined }));
  };
  const moverAba = (direcao: -1 | 1) => {
    const ids = ordemDasAbas.map((a) => a.id);
    const i = ids.indexOf(ativaId);
    const j = i + direcao;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    ids.forEach((id, k) => {
      const posicao = (k + 1) * 1000;
      if (id === ID_DA_PADRAO) padrao.atualizar((p) => ({ ...p, posicao }));
      else void editarVisao(id, { position: posicao });
    });
  };
  const indiceDaAba = ordemDasAbas.findIndex((a) => a.id === ativaId);

  function ir(novo: { funil?: string; aba?: string }) {
    const p = new URLSearchParams(parametros.toString());
    if (novo.funil !== undefined) {
      if (novo.funil === TODOS) p.delete("funil");
      else p.set("funil", novo.funil);
    }
    if (novo.aba !== undefined) p.set("v", novo.aba);
    const qs = p.toString();
    router.replace(qs ? `${caminho}?${qs}` : caminho, { scroll: false });
  }

  // A barra de funis (ordem e arquivados) é de quem está olhando, guardada na conta.
  const barra = useVisualizacao("clientes-funis");
  const arquivados = useMemo(
    () => new Set(barra.preferencias.funis?.arquivados ?? []),
    [barra.preferencias.funis?.arquivados],
  );
  const campanhaDoFunil = useMemo(
    () =>
      new Map(
        (dados?.campanhas ?? [])
          .filter((c) => c.pipeline_id)
          .map((c) => [
            c.pipeline_id as string,
            { status: c.status ?? null, canal: c.channel ?? null },
          ]),
      ),
    [dados],
  );
  const funisNaOrdem: FunilDaBarra[] = useMemo(() => {
    const ordem = barra.preferencias.funis?.ordem ?? [];
    const base = dados?.funis ?? [];
    const rank = (id: string) => {
      const i = ordem.indexOf(id);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    return [...base]
      .sort((a, b) => rank(a.id) - rank(b.id))
      .map((f) => ({
        id: f.id,
        nome: f.name,
        statusDaCampanha: campanhaDoFunil.get(f.id)?.status ?? null,
        canal: campanhaDoFunil.get(f.id)?.canal ?? null,
      }));
  }, [dados, barra.preferencias.funis?.ordem, campanhaDoFunil]);

  const etapasPorId = useMemo(() => new Map((dados?.etapas ?? []).map((e) => [e.id, e])), [dados]);
  const campanhasPorId = useMemo(
    () => new Map((dados?.campanhas ?? []).map((c) => [c.id, c.name])),
    [dados],
  );
  const funisPorId = useMemo(() => new Map((dados?.funis ?? []).map((f) => [f.id, f])), [dados]);
  const todasAsTags = useMemo(
    () => [...new Set((dados?.clientes ?? []).flatMap((c) => c.tags))].sort(),
    [dados],
  );

  const linhas: Linha[] = useMemo(() => {
    const base = dados?.clientes ?? [];
    // Oportunidades: UMA LINHA POR OPORTUNIDADE (todas as de todos os leads; o funil e a campanha
    // filtram), cada uma com a venda dela.
    if (ehOportunidades) {
      return base.flatMap((c) =>
        c.participacoes
          .filter(
            (p) => (!funilAtual || p.funil_id === funilAtual.id) && funilPermitido(p.funil_id),
          )
          .map((p) => ({
            ...c,
            participacao: p,
            participacoes: [p],
            vendas_ativas: c.vendas_ativas.filter((v) => v.lead_id === p.lead_id),
            chave: p.lead_id,
          })),
      );
    }
    if (ehUnica) {
      // Uma linha por PESSOA, com o negócio que o filtro de campanha ou de funil pede (ou o atual).
      const campanhas = idsPedidosPeloFiltro(preferencias.filtros, "campanha");
      const funis = idsPedidosPeloFiltro(preferencias.filtros, "funis");
      const pedido = (p: ParticipacaoDoCliente) =>
        (campanhas.size === 0 || (p.campanha_id !== null && campanhas.has(p.campanha_id))) &&
        (funis.size === 0 || funis.has(p.funil_id));
      return base.flatMap((c) => {
        const daBarra = c.participacoes.filter(
          (p) => (!funilAtual || p.funil_id === funilAtual.id) && funilPermitido(p.funil_id),
        );
        // Com funil escolhido no alto, quem nunca passou por ele fica de fora.
        if ((funilAtual || multiplosFunis) && daBarra.length === 0) return [];
        return [
          {
            ...c,
            participacao: negocioAtual(daBarra, pedido),
            chave: c.contact_id,
          },
        ];
      });
    }
    return base.map((c) => {
      const doFunil =
        funilAtual === null
          ? null
          : (c.participacoes.find((p) => p.funil_id === funilAtual.id && p.status === "open") ??
            c.participacoes.find((p) => p.funil_id === funilAtual.id) ??
            null);
      return { ...c, participacao: doFunil, chave: c.contact_id };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, funilAtual, modo, parametros, preferencias.filtros]);

  /** Uma participação por funil, na mesma ordem nas colunas Funis e Etapa (uma linha por funil). */
  const porFunil = (l: Linha): ParticipacaoDoCliente[] => {
    const escolhida = new Map<string, ParticipacaoDoCliente>();
    for (const p of l.participacoes) {
      const atual = escolhida.get(p.funil_id);
      if (!atual || (atual.status !== "open" && p.status === "open")) escolhida.set(p.funil_id, p);
    }
    return [...escolhida.values()].sort((x, y) => x.criado_em.localeCompare(y.criado_em));
  };

  const corDaEtapa = (e: Etapa | undefined): CorDaOpcao => (!e ? "gray" : corDaEtapaDoFunil(e));
  const dia = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(tag, { day: "2-digit", month: "2-digit", year: "numeric" })
      : "";
  const moeda = (centavos: number) =>
    (centavos / 100).toLocaleString(tag, {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    });
  /**
   * Os valores do lead, SOMADOS DAS VENDAS e definidos pelo status delas (no funil escolhido, se
   * houver): pago = o que já entrou; comprometido = valor das vendas comprometidas e concluídas
   * (pago + a receber); interesse = valor das vendas em interesse.
   */
  const valoresDoLead = (l: Linha) => {
    let pago = 0;
    let comprometido = 0;
    let interesse = 0;
    for (const v of l.vendas_ativas ?? []) {
      if (funilAtual && v.funil_id !== funilAtual.id) continue;
      if (!funilPermitido(v.funil_id)) continue;
      if (v.status === "interesse") interesse += v.valor_cents;
      else {
        // Venda recorrente: as parcelas pagas podem passar do valor da venda (uma por mês).
        pago += v.pago_cents;
        // Assinatura: o comprometido é o já pago mais as parcelas previstas dos meses à frente.
        comprometido += v.recorrente
          ? v.pago_cents + v.previsto_cents
          : Math.max(v.valor_cents, v.pago_cents);
      }
    }
    return { pago, comprometido, aReceber: Math.max(0, comprometido - pago), interesse };
  };
  function abrirFicha(l: Linha, negocioId: string | null = null, aba: AbaDaFicha = "atendimento") {
    setFicha({ contactId: l.contact_id, negocioId, aba, fila: filaDaTela() });
  }
  /** Os leads na ordem em que estão na tela: é por ela que a ficha anda para o próximo. */
  const filaDaTela = (): PassoDaFila[] =>
    (grupos ? grupos.flatMap((g) => g.linhas) : resultado.linhas).map((l) => ({
      contactId: l.contact_id,
      negocioId: l.participacao?.lead_id ?? null,
    }));
  /** Abre a oportunidade (ou a ficha, na lista única). */
  async function abrirVenda(l: Linha, vendaId: string) {
    if (ehUnica) {
      abrirFicha(l, vendaId);
      return;
    }
    try {
      const r = await apiClient.get<{ data: { vendas: Venda[] } }>(
        `/api/v1/vendas?contato=${l.contact_id}`,
      );
      const venda = r.data.vendas.find((v) => v.id === vendaId);
      if (venda) setVendaAberta({ venda, nome: l.nome });
    } catch (e) {
      showApiError(e);
    }
  }
  async function salvarVendaAberta(v: DadosDaVenda): Promise<boolean> {
    try {
      const { id, contact_id: _contato, ...resto } = v;
      if (id) await apiClient.patch(`/api/v1/vendas/${id}`, resto);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      await queryClient.invalidateQueries({ queryKey: ["vendas"] });
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  }
  async function alterarMql(contactId: string, is_mql: boolean) {
    try {
      await apiClient.put(`/api/v1/contacts/${contactId}/qualificacao`, { is_mql });
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      showApiError(e);
    }
  }
  /** Negócios mudando de etapa agora: o botão de avançar espera a gravação de um para o outro. */
  const [avancando, setAvancando] = useState<ReadonlySet<string>>(new Set());
  async function moverEtapa(p: ParticipacaoDoCliente, etapaId: string) {
    try {
      await apiClient.post(`/api/v1/leads/${p.lead_id}/move`, {
        stage_id: etapaId,
        position_in_stage: new Date().getTime(),
        expected_updated_at: p.atualizado_em,
      });
    } catch (e) {
      showApiError(e);
    }
    await queryClient.invalidateQueries({ queryKey: ["clientes"] });
  }

  /** Os negócios que a linha mostra: o do funil escolhido, ou um por funil em "Todos". */
  /** As vendas do lead que a tabela mostra: do funil escolhido e dos status marcados. */
  const vendasVisiveis = (l: Linha) =>
    (l.vendas_ativas ?? []).filter(
      (v) =>
        (!funilAtual || v.funil_id === funilAtual.id) &&
        funilPermitido(v.funil_id) &&
        (statusDasVendas.size === 0 || statusDasVendas.has(v.status)),
    );
  /**
   * UMA LINHA POR VENDA: cada venda do lead é uma linha, com o card (funil e etapa) em que ela
   * está; campanha, anúncio e landing page são os da própria venda. Sem venda, cai nos cards.
   */
  const itensDaLinha = (
    l: Linha,
  ): Array<{ venda: VendaAtivaDoCliente | null; p: ParticipacaoDoCliente }> => {
    if (ehUnica) {
      const p = l.participacao;
      if (!p) return [];
      return [{ venda: l.vendas_ativas.find((v) => v.lead_id === p.lead_id) ?? null, p }];
    }
    const base = l.participacoes;
    const porVenda = vendasVisiveis(l)
      .map((v) => ({ venda: v, p: base.find((x) => x.lead_id === v.lead_id) ?? null }))
      .sort((x, y) => (x.p?.criado_em ?? "").localeCompare(y.p?.criado_em ?? ""));
    if (porVenda.length > 0 && porVenda.every((i) => i.p)) {
      return porVenda as Array<{ venda: VendaAtivaDoCliente; p: ParticipacaoDoCliente }>;
    }
    return (l.participacao ? [l.participacao] : porFunil(l)).map((p) => ({ venda: null, p }));
  };
  const partes = (l: Linha): ParticipacaoDoCliente[] => itensDaLinha(l).map((i) => i.p);
  /** O negócio que uma edição de linha única atinge (valor, campanha, origem, responsável). */
  const alvoDaLinha = (l: Linha): ParticipacaoDoCliente | null => {
    const lista = partes(l);
    if (lista.length === 1) return lista[0]!;
    const abertas = lista.filter((p) => p.status === "open");
    return abertas.length === 1 ? abertas[0]! : null;
  };

  // Edição no lugar: a tela muda NA HORA (cache) e o servidor confirma; se falhar, relê tudo.
  function otimista(mudar: (c: ClienteDaLista) => ClienteDaLista, contactId: string) {
    queryClient.setQueryData<{ data?: never } | Dados>(chaveDaConsulta, (atual) => {
      const d = atual as Dados | undefined;
      if (!d?.clientes) return atual;
      return {
        ...d,
        clientes: d.clientes.map((c) => (c.contact_id === contactId ? mudar(c) : c)),
      };
    });
  }
  function otimistaNegocio(
    contactId: string,
    leadId: string,
    mudar: (p: ParticipacaoDoCliente) => ParticipacaoDoCliente,
  ) {
    otimista(
      (c) => ({
        ...c,
        participacoes: c.participacoes.map((p) => (p.lead_id === leadId ? mudar(p) : p)),
      }),
      contactId,
    );
  }
  /**
   * O "antes" de uma edição, para o Ctrl+Z: `patch` e `local` andam nas mesmas posições (o campo
   * da API e o campo que a lista mostra), então o valor antigo de cada campo da lista é o valor
   * antigo do campo da API na mesma posição.
   */
  function valoresDoDesfazer(
    atual: object,
    patch: Record<string, unknown>,
    local: Record<string, unknown>,
  ) {
    const antesLocal = valoresAntes(atual, local);
    const chavesLocal = Object.keys(local);
    return {
      local: antesLocal as Record<string, unknown>,
      patch: Object.fromEntries(
        Object.keys(patch).map((k, i) => [k, antesLocal[chavesLocal[i] ?? ""] ?? null]),
      ) as Record<string, unknown>,
    };
  }
  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
    } catch (e) {
      showApiError(e);
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    }
  }
  const salvarContato = (
    l: Linha,
    patch: Record<string, unknown>,
    local: Partial<ClienteDaLista>,
  ) => {
    const volta = valoresDoDesfazer(l, patch, local);
    otimista((c) => ({ ...c, ...local }), l.contact_id);
    return executar(() => apiClient.patch(`/api/v1/contacts/${l.contact_id}`, patch)).then(() =>
      registrarDesfazer({
        rotulo: l.nome,
        desfazer: async () => {
          otimista((c) => ({ ...c, ...volta.local }), l.contact_id);
          await executar(() => apiClient.patch(`/api/v1/contacts/${l.contact_id}`, volta.patch));
        },
      }),
    );
  };
  const salvarNegocio = (
    l: Linha,
    p: ParticipacaoDoCliente,
    patch: Record<string, unknown>,
    local: Partial<ParticipacaoDoCliente>,
  ) => {
    const volta = valoresDoDesfazer(p, patch, local);
    otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, ...local }));
    return executar(() => apiClient.patch(`/api/v1/leads/${p.lead_id}`, patch)).then(() =>
      registrarDesfazer({
        rotulo: l.nome,
        desfazer: async () => {
          otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, ...volta.local }));
          await executar(() => apiClient.patch(`/api/v1/leads/${p.lead_id}`, volta.patch));
        },
      }),
    );
  };
  const responsavelUnico = (l: Linha) => l.participacao?.responsavel_id ?? l.dono_user_id;
  const trocarResponsavelUnico = (l: Linha, id: string | null) => {
    const p = l.participacao;
    const comAPessoa = l.participacoes.length <= 1;
    if (comAPessoa) otimista((c) => ({ ...c, dono_user_id: id }), l.contact_id);
    if (p) otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, responsavel_id: id }));
    return executar(async () => {
      if (p) await apiClient.patch(`/api/v1/leads/${p.lead_id}`, { owner_user_id: id });
      if (comAPessoa) {
        await apiClient.post("/api/v1/clientes/lote", {
          action: "dono",
          contact_ids: [l.contact_id],
          user_id: id,
        });
      }
    });
  };
  const salvarOrigem = (
    l: Linha,
    p: ParticipacaoDoCliente,
    corpo: { campaign_id?: string | null; source?: string },
  ) => {
    otimistaNegocio(l.contact_id, p.lead_id, (x) => ({
      ...x,
      ...(corpo.campaign_id !== undefined ? { campanha_id: corpo.campaign_id } : {}),
      ...(corpo.source !== undefined ? { origem: corpo.source } : {}),
    }));
    return executar(() => apiClient.put(`/api/v1/leads/${p.lead_id}/origem`, corpo));
  };
  // Comprou só vale com pagamento: sem ele, abre a venda para registrar ao menos o sinal.
  const ganhar = async (l: Linha, p: ParticipacaoDoCliente) => {
    try {
      await apiClient.post(`/api/v1/leads/${p.lead_id}/win`, {});
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      if ((e as { code?: string }).code === "comprou_exige_pagamento") {
        pedirPagamentoDaOportunidade(p.lead_id);
        return;
      }
      showApiError(e);
    }
  };
  /**
   * Lista única: grava algo do negócio de quem ainda não tem um aberto. O negócio nasce sozinho, no
   * funil escolhido no alto (ou no último do cliente, ou no padrão), já com o responsável da pessoa.
   */
  const comNegocioNovo = (l: Linha, gravar: (leadId: string) => Promise<unknown>) =>
    executar(async () => {
      const id = await criarNegocio({
        contactId: l.contact_id,
        nome: l.nome,
        responsavelId: l.participacao?.responsavel_id ?? l.dono_user_id,
        funilId: funilAtual?.id ?? null,
      });
      await gravar(id);
      toast.success(t("Negócio novo aberto para este cliente"));
    });
  /** O funil em que um negócio novo entraria: o escolhido no alto, o último do cliente ou o padrão. */
  const funilDoNegocioNovo = (l: Linha) =>
    funilAtual?.id ??
    l.participacao?.funil_id ??
    (dados?.funis.find((f) => f.is_default) ?? dados?.funis[0])?.id ??
    null;
  const abrirNegocioNaEtapa = (l: Linha, etapaId: string) => {
    const etapa = etapasPorId.get(etapaId);
    if (!etapa) return;
    void executar(async () => {
      await criarNegocio({
        contactId: l.contact_id,
        nome: l.nome,
        responsavelId: l.participacao?.responsavel_id ?? l.dono_user_id,
        etapa: { id: etapa.id, funilId: etapa.pipeline_id },
      });
      toast.success(t("Negócio novo aberto para este cliente"));
    });
  };
  /** Etapa de quem está em andamento (nem ganho, nem perda, nem desqualificado). */
  const emAndamento = (id: string) => {
    const e = etapasPorId.get(id);
    return e !== undefined && etapaEmAndamento(e);
  };
  /** Muda a etapa de uma oportunidade (tabela ou quadro) respeitando perda, desqualificação e ganho. */
  const escolherEtapa = (l: Linha, p: ParticipacaoDoCliente, id: string) => {
    // Quem já comprou e voltou: a compra fica como está e nasce um negócio novo na etapa escolhida.
    if (ehUnica && p.status === "won" && emAndamento(id)) {
      abrirNegocioNaEtapa(l, id);
      return;
    }
    // Etapa de perda pede o motivo (o mesmo diálogo de antes).
    if (etapasPorId.get(id)?.is_lost) {
      setPerdendo({ leadId: p.lead_id, funilId: p.funil_id });
      return;
    }
    // Desqualificado também encerra, e também pede o motivo.
    if (etapasPorId.get(id)?.qualification === "disqualified") {
      setPerdendo({ leadId: p.lead_id, funilId: p.funil_id, etapaId: id });
      return;
    }
    // Etapa de ganho: fecha como venda (o banco efetiva a venda e abre o pop-up).
    if (etapasPorId.get(id)?.is_won) {
      return ganhar(l, p);
    }
    return moverEtapa(p, id);
  };
  /** O botão de avançar: a próxima etapa do funil, já aparecendo na linha enquanto grava. */
  const avancarEtapa = async (l: Linha, p: ParticipacaoDoCliente, id: string) => {
    setAvancando((s) => new Set(s).add(p.lead_id));
    if (emAndamento(id)) otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, etapa_id: id }));
    await escolherEtapa(l, p, id);
    setAvancando((s) => new Set([...s].filter((x) => x !== p.lead_id)));
  };
  const levarParaFunil = (p: ParticipacaoDoCliente, destinoId: string) => {
    const destino = funisPorId.get(destinoId)?.name ?? "";
    if (
      !window.confirm(
        t(
          "Levar este lead para o funil “{funil}”? Ele entra lá na primeira etapa e a passagem pelo funil atual é encerrada como perdida (“Levado para outro funil”).",
        ).replace("{funil}", destino),
      )
    ) {
      return;
    }
    return executar(() =>
      apiClient.post(`/api/v1/leads/${p.lead_id}/clone`, { pipeline_id: destinoId }),
    );
  };
  /** TODAS as etapas do funil: a etapa diz também se a venda deu certo (ganho) ou não (perdido). */
  const etapasDoFunil = (funilId: string) =>
    (dados?.etapas ?? [])
      .filter((e) => e.pipeline_id === funilId)
      .map((e) => ({
        id: e.id,
        rotulo: e.is_won ? `${e.name} ✓` : e.is_lost ? `${e.name} ✕` : e.name,
        cor: corDaEtapa(e),
      }));
  const opcoesDeFunil = (dados?.funis ?? []).map((f) => ({
    id: f.id,
    rotulo: f.name,
    cor: "gray" as CorDaOpcao,
  }));
  const empilhado = (itens: React.ReactNode[]) => (
    <div className="flex min-w-0 flex-col items-stretch gap-0.5 py-0.5">{itens}</div>
  );
  const semValor = <span className="block px-2 text-sm text-muted-foreground">—</span>;

  const opcoesDeEtapa = (dados?.etapas ?? [])
    .filter(
      (e) => (!funilAtual || e.pipeline_id === funilAtual.id) && funilPermitido(e.pipeline_id),
    )
    .map((e) => ({ id: e.id, rotulo: e.name, cor: corDaEtapa(e), pipeline_id: e.pipeline_id }));

  /** "3d" ou "5h": há quanto tempo (relógio fixado na montagem da tela). */
  const tempoDesde = (iso: string) => {
    const h = Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 3_600_000));
    return h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`;
  };
  /** Dias entre a criação e a perda (só para oportunidade perdida). */
  const diasAtePerder = (l: Linha): number | null => {
    const p = l.participacao;
    if (!p || p.status !== "lost" || !p.fechado_em) return null;
    return Math.max(
      0,
      Math.round((new Date(p.fechado_em).getTime() - new Date(p.criado_em).getTime()) / 86_400_000),
    );
  };
  const temInbox = usePlanoAbre("/app/inbox");
  const todasAsColunas: ColunaDoMotor<Linha>[] = [
    {
      id: "nome",
      titulo: ehOportunidades ? t("Oportunidade") : t("Nome"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 300,
      semOcultar: true,
      // Modo planilha: colar um nome muda o nome do lead (ou o título da oportunidade).
      colar: podeEditar
        ? (l, texto) => {
            const novo = texto.trim();
            if (!novo) return;
            if (ehOportunidades && l.participacao) {
              const p = l.participacao;
              if (novo === p.titulo) return;
              otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, titulo: novo }));
              return executar(() => apiClient.patch(`/api/v1/vendas/${p.lead_id}`, { name: novo }));
            }
            if (novo === l.nome) return;
            return salvarContato(l, { name: novo }, { nome: novo });
          }
        : undefined,
      celula: (l) =>
        ehOportunidades && l.participacao ? (
          <div className="flex min-w-0 items-center gap-1">
            <div className="min-w-0 flex-1">
              <CelulaDeTexto
                valor={l.participacao.titulo || l.nome}
                rotulo={t("Título da oportunidade")}
                podeEditar={podeEditar}
                aoSalvar={(nome) => {
                  const p = l.participacao!;
                  const novo = nome.trim();
                  if (!novo || novo === p.titulo) return;
                  otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, titulo: novo }));
                  void executar(() =>
                    apiClient.patch(`/api/v1/vendas/${p.lead_id}`, { name: novo }),
                  );
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => void abrirVenda(l, l.participacao!.lead_id)}
              className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground"
            >
              {t("Abrir")}
            </button>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1">
            <div className="min-w-0 flex-1">
              <CelulaDeTexto
                valor={l.nome}
                rotulo={t("Nome do lead")}
                podeEditar={podeEditar}
                aoSalvar={(nome) => void salvarContato(l, { name: nome }, { nome })}
              />
            </div>
            {ehUnica && !simples && l.participacoes.length > 1 ? (
              <button
                type="button"
                aria-expanded={desdobradas.has(l.chave)}
                title={t("Ver os outros negócios deste cliente")}
                onClick={() =>
                  setDesdobradas((atual) => {
                    const novo = new Set(atual);
                    if (!novo.delete(l.chave)) novo.add(l.chave);
                    return novo;
                  })
                }
                className={`inline-flex h-7 shrink-0 items-center rounded-full border px-2 text-xs font-semibold tabular-nums hover:bg-secondary ${
                  desdobradas.has(l.chave) ? "border-primary bg-primary/10" : "bg-card"
                }`}
              >
                +{l.participacoes.length - 1}
              </button>
            ) : null}
            {ehUnica ? (
              <button
                type="button"
                onClick={() => abrirFicha(l, l.participacao?.lead_id ?? null)}
                className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground"
              >
                {t("Abrir")}
              </button>
            ) : (
              <Link
                href={`/app/contacts/${l.contact_id}`}
                className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground"
              >
                {t("Abrir")}
              </Link>
            )}
          </div>
        ),
    },
    {
      id: "cliente",
      titulo: t("Cliente"),
      icone: <Users size={14} aria-hidden />,
      largura: 200,
      padrao: ehOportunidades,
      celula: (l) => (
        <Link
          href={`/app/contacts/${l.contact_id}`}
          className="block min-w-0 truncate px-2 text-sm hover:underline"
        >
          {l.nome}
        </Link>
      ),
    },
    {
      id: "funis",
      titulo: ehUnica ? t("Funil") : t("Funis"),
      icone: <Rows size={14} aria-hidden />,
      largura: 230,
      celula: (l) => {
        const lista = partes(l);
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map((p) => (
            <SeletorDeOpcao
              key={p.lead_id}
              opcoes={opcoesDeFunil}
              valorId={p.funil_id}
              podeEditar={podeEditar && p.status === "open" && opcoesDeFunil.length > 1}
              rotulo={t("Funil")}
              aoEscolher={(id) => {
                if (id !== p.funil_id) void levarParaFunil(p, id);
              }}
            >
              <Etiqueta cor="gray">{funisPorId.get(p.funil_id)?.name ?? "—"}</Etiqueta>
            </SeletorDeOpcao>
          )),
        );
      },
    },
    {
      id: "etapa",
      titulo: ehOportunidades ? t("Status da oportunidade") : t("Etapa"),
      icone: <Kanban size={14} aria-hidden />,
      largura: 250,
      // Cola o NOME da etapa (como aparece na tabela); nome que não existe no funil é ignorado.
      colar: podeEditar
        ? (l, texto) => {
            const p = partes(l)[0];
            if (!p) return;
            const quer = texto
              .replace(/[✓✕]/g, "")
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .trim()
              .toLowerCase();
            if (!quer) return;
            const achada = etapasDoFunil(p.funil_id).find(
              (e) =>
                e.rotulo
                  .replace(/[✓✕]/g, "")
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .trim()
                  .toLowerCase() === quer,
            );
            if (!achada || achada.id === p.etapa_id) return;
            // Ganho, perda e desqualificação pedem um diálogo (motivo, venda): não se cola em lote.
            const destino = etapasPorId.get(achada.id);
            if (destino?.is_won || destino?.is_lost || destino?.qualification === "disqualified") {
              return;
            }
            return escolherEtapa(l, p, achada.id);
          }
        : undefined,
      celula: (l) => {
        const lista = partes(l);
        // Lista única, sem negócio: escolher a etapa já começa um.
        const funilNovo = ehUnica && lista.length === 0 ? funilDoNegocioNovo(l) : null;
        if (funilNovo) {
          return (
            <SeletorDeOpcao
              opcoes={etapasDoFunil(funilNovo).filter((e) => emAndamento(e.id))}
              valorId={undefined}
              podeEditar={podeEditar}
              rotulo={t("Etapa no funil")}
              aoEscolher={(id) => abrirNegocioNaEtapa(l, id)}
            >
              <span className="block px-2 text-sm text-muted-foreground">{t("Sem negócio")}</span>
            </SeletorDeOpcao>
          );
        }
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map((p) => {
            const atual = etapasPorId.get(p.etapa_id);
            const prefixo = lista.length > 1 ? `${funisPorId.get(p.funil_id)?.name ?? "—"} - ` : "";
            const seletor = (
              <SeletorDeOpcao
                opcoes={etapasDoFunil(p.funil_id)}
                valorId={atual?.id}
                podeEditar={podeEditar}
                rotulo={t("Etapa no funil")}
                aoEscolher={(id) => {
                  if (id === atual?.id) return;
                  escolherEtapa(l, p, id);
                }}
              >
                <Etiqueta ponto cor={corDaEtapa(atual)}>
                  {`${prefixo}${atual?.name ?? "—"}`}
                </Etiqueta>
              </SeletorDeOpcao>
            );
            const seguinte =
              podeEditar && p.status === "open"
                ? proximaEtapa(dados?.etapas ?? [], p.etapa_id)
                : null;
            if (!seguinte) return <Fragment key={p.lead_id}>{seletor}</Fragment>;
            return (
              <div key={p.lead_id} className="flex min-w-0 items-center gap-1 pr-1">
                <div className="min-w-0">{seletor}</div>
                <button
                  type="button"
                  disabled={avancando.has(p.lead_id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    void avancarEtapa(l, p, seguinte.id);
                  }}
                  aria-label={`${t("Avançar para")} ${seguinte.name}`}
                  title={`${t("Avançar para")} ${seguinte.name}`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border bg-card text-primary hover:bg-primary/10 disabled:opacity-40 max-md:size-11"
                >
                  <ArrowRight size={14} weight="bold" aria-hidden />
                </button>
              </div>
            );
          }),
        );
      },
    },
    {
      id: "campanha",
      titulo: t("Campanha"),
      icone: <Rows size={14} aria-hidden />,
      largura: 230,
      celula: (l) => {
        const lista = itensDaLinha(l);
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map(({ venda, p }, i) => {
            const id = venda ? venda.campanha_id : p.campanha_id;
            // Campanha e funil andam juntos: sem campanha, aparece o nome do funil.
            const nome =
              (id ? campanhasPorId.get(id) : null) ?? funisPorId.get(p.funil_id)?.name ?? null;
            return (
              <SeletorDeOpcao
                key={venda?.id ?? `${p.lead_id}-${i}`}
                opcoes={(dados?.campanhas ?? []).map((c) => ({
                  id: c.id,
                  rotulo: c.name,
                  cor: "gray" as CorDaOpcao,
                }))}
                valorId={id ?? undefined}
                podeEditar={podeEditar}
                rotulo={t("Campanha de origem")}
                aoEscolher={(novo) => void salvarOrigem(l, p, { campaign_id: novo })}
                aoLimpar={() => void salvarOrigem(l, p, { campaign_id: null })}
              >
                <span className="block min-w-0 truncate px-2 text-sm" title={nome ?? ""}>
                  {nome ?? "—"}
                </span>
              </SeletorDeOpcao>
            );
          }),
        );
      },
    },
    {
      id: "ciclo",
      titulo: t("Ciclo de vida"),
      icone: <Users size={14} aria-hidden />,
      largura: 190,
      celula: (l) =>
        ehCicloDeVida(l.ciclo_de_vida) ? (
          <span className="block px-2" title={l.ciclo_motivo ?? undefined}>
            <Etiqueta ponto cor={COR_DO_CICLO[l.ciclo_de_vida]}>
              {t(ROTULO_DO_CICLO[l.ciclo_de_vida])}
            </Etiqueta>
            {l.oportunidades_abertas > 0 && l.ciclo_de_vida !== "em_negociacao" ? (
              <span className="ml-1.5 text-xs text-muted-foreground">
                {l.oportunidades_abertas === 1
                  ? t("1 oportunidade aberta")
                  : `${l.oportunidades_abertas} ${t("oportunidades abertas")}`}
              </span>
            ) : null}
          </span>
        ) : (
          semValor
        ),
    },
    {
      id: "mql",
      titulo: "MQL",
      icone: <Users size={14} aria-hidden />,
      largura: 100,
      celula: (l) => (
        <CelulaDeCaixa
          marcada={l.is_mql}
          podeEditar={podeEditar}
          rotulo={t("Lead qualificado (MQL)")}
          aoMudar={(v) => void alterarMql(l.contact_id, v)}
        />
      ),
    },
    {
      id: "responsavel",
      titulo: t("Responsável"),
      icone: <Users size={14} aria-hidden />,
      largura: 190,
      celula: (l) => {
        const alvo = alvoDaLinha(l);
        // Lista única: UM responsável. Com um negócio só (ou nenhum), a pessoa e o negócio andam juntos.
        if (ehUnica) {
          return (
            <CelulaDePessoa
              membros={membros}
              valorId={responsavelUnico(l)}
              podeEditar={podeEditar}
              rotulo={t("Responsável")}
              aoEscolher={(id) => void trocarResponsavelUnico(l, id)}
            />
          );
        }
        if (!alvo) {
          return (
            <span className="block truncate px-2 text-sm text-muted-foreground">
              {nomeDoMembro(
                l.participacoes.find((p) => p.responsavel_id)?.responsavel_id ?? null,
              ) ?? "—"}
            </span>
          );
        }
        return (
          <CelulaDePessoa
            membros={membros}
            valorId={alvo.responsavel_id}
            podeEditar={podeEditar}
            rotulo={t("Responsável no funil")}
            aoEscolher={(id) =>
              void salvarNegocio(l, alvo, { owner_user_id: id }, { responsavel_id: id })
            }
          />
        );
      },
    },
    {
      id: "previsao",
      titulo: t("Previsão de fechamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 190,
      padrao: ehOportunidades,
      colar: podeEditar
        ? (l, texto) => {
            const alvo = alvoDaLinha(l);
            if (!alvo) return;
            const d = lerDiaDaColagem(texto, new Date().getFullYear());
            if (d === undefined) return;
            return salvarNegocio(
              l,
              alvo,
              { expected_close_date: d },
              { previsao_de_fechamento: d },
            );
          }
        : undefined,
      celula: (l) => {
        const alvo = alvoDaLinha(l);
        if (!alvo) {
          const datas = partes(l)
            .map((p) => p.previsao_de_fechamento)
            .filter((d): d is string => Boolean(d))
            .sort();
          return (
            <span className="block truncate px-2 text-sm text-muted-foreground">
              {datas[0] ? dia(datas[0]) : "—"}
            </span>
          );
        }
        return (
          <CelulaDeDia
            valor={alvo.previsao_de_fechamento ? alvo.previsao_de_fechamento.slice(0, 10) : null}
            tag={tag}
            podeEditar={podeEditar}
            rotulo={t("Previsão de fechamento")}
            aoSalvar={(d) =>
              void salvarNegocio(l, alvo, { expected_close_date: d }, { previsao_de_fechamento: d })
            }
          />
        );
      },
    },
    {
      id: "dono",
      titulo: t("Gestor de Relacionamento"),
      icone: <Users size={14} aria-hidden />,
      largura: 210,
      padrao: !ehOportunidades,
      celula: (l) => (
        <CelulaDePessoa
          membros={membros}
          valorId={l.dono_user_id}
          podeEditar={podeEditar}
          rotulo={t("Gestor de Relacionamento")}
          aoEscolher={(id) => {
            otimista((c) => ({ ...c, dono_user_id: id }), l.contact_id);
            void executar(() =>
              apiClient.post("/api/v1/clientes/lote", {
                action: "dono",
                contact_ids: [l.contact_id],
                user_id: id,
              }),
            );
          }}
        />
      ),
    },
    {
      id: "ativo-ate",
      titulo: t("Ativo até (próxima recompra)"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 190,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">{l.ativo_ate ? dia(l.ativo_ate) : "—"}</span>
      ),
    },
    {
      id: "radar",
      titulo: t("Radar"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 230,
      padrao: ehOportunidades,
      celula: (l) => {
        const p = l.participacao;
        if (!p || p.status !== "open") return semValor;
        const balde = baldeDoRadar(l);
        if (!balde) return semValor;
        const horas = (agora - new Date(p.ultima_atividade ?? p.criado_em).getTime()) / 3_600_000;
        return (
          <span className="flex min-w-0 items-center gap-2 px-2">
            <Etiqueta ponto cor={COR_DO_RADAR[balde]}>
              {t(ROTULO_DO_RADAR[balde])}
            </Etiqueta>
            {balde !== "em_dia" ? (
              <span className="truncate text-xs text-muted-foreground">
                {coolingLabel(horas, t)}
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      id: "resultado-rapido",
      titulo: t("Resultado da ligação"),
      icone: <Phone size={14} aria-hidden />,
      largura: 440,
      padrao: ehOportunidades,
      celula: (l) => {
        const p = l.participacao;
        if (!p) return semValor;
        return (
          <ResultadoRapidoDaLigacao
            leadId={p.lead_id}
            contactId={l.contact_id}
            aberta={p.status === "open"}
            podeEditar={podeEditar}
            resultados={resultadosDaLigacao}
            etapas={etapasDoFunil(p.funil_id)}
            aoPerder={() => setPerdendo({ leadId: p.lead_id, funilId: p.funil_id })}
          />
        );
      },
    },
    {
      id: "tentativas",
      titulo: t("Tentativas"),
      icone: <Phone size={14} aria-hidden />,
      largura: 200,
      padrao: ehOportunidades,
      celula: (l) => {
        const p = l.participacao;
        if (!p || p.tentativas === 0) return semValor;
        const dias = p.ultima_tentativa
          ? Math.floor((agora - new Date(p.ultima_tentativa).getTime()) / 86_400_000)
          : null;
        const quando =
          dias === null
            ? ""
            : dias <= 0
              ? t("hoje")
              : `${t("há")} ${dias} ${dias === 1 ? t("dia") : t("dias")}`;
        return (
          <span className="block truncate px-2 text-sm">
            {p.tentativas} {p.tentativas === 1 ? t("tentativa") : t("tentativas")}
            {quando ? ` · ${t("última")} ${quando}` : ""}
          </span>
        );
      },
    },
    {
      id: "ligar",
      titulo: t("Ligar"),
      icone: <Phone size={14} aria-hidden />,
      largura: 90,
      padrao: ehOportunidades,
      celula: (l) =>
        l.telefone ? (
          <a
            href={`tel:${l.telefone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-2 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary"
          >
            <Phone size={14} aria-hidden />
            {t("Ligar")}
          </a>
        ) : (
          semValor
        ),
    },
    {
      id: "whatsapp",
      titulo: "WhatsApp",
      icone: <WhatsappLogo size={14} aria-hidden />,
      largura: 170,
      padrao: ehOportunidades,
      celula: (l) => (
        <BotaoWhatsApp
          telefone={l.telefone}
          dados={{
            nome: l.nome,
            produto: l.participacao?.produtos ?? "",
            campanha: l.participacao?.campanha_id
              ? (campanhasPorId.get(l.participacao.campanha_id) ?? "")
              : "",
            responsavel: nomeDoMembro(l.participacao?.responsavel_id ?? null) ?? "",
          }}
        />
      ),
    },
    {
      id: "instagram",
      titulo: "Instagram",
      icone: <InstagramLogo size={14} aria-hidden />,
      largura: 140,
      padrao: false,
      celula: (l) => {
        const link = typeof l.campos.link_instagram === "string" ? l.campos.link_instagram : "";
        return /^https?:\/\//i.test(link) ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-2 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary"
          >
            <InstagramLogo size={14} aria-hidden />
            Instagram
          </a>
        ) : (
          semValor
        );
      },
    },
    {
      id: "inbox",
      titulo: t("Inbox"),
      icone: <ChatCircle size={14} aria-hidden />,
      largura: 160,
      padrao: ehOportunidades,
      celula: (l) =>
        l.conversa_id ? (
          <Link
            href={`/app/inbox?id=${l.conversa_id}`}
            className="mx-2 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary"
          >
            <ChatCircle size={14} aria-hidden />
            {t("Abrir no Inbox")}
          </Link>
        ) : l.telefone ? (
          <span className="mx-2 inline-flex whitespace-nowrap [&_button]:mt-0 [&_button]:h-8 [&_button]:w-auto [&_button]:shrink-0 [&_button]:rounded-lg [&_button]:border [&_button]:px-2.5 [&_button]:py-0 [&_button]:text-xs [&_button]:font-medium">
            <AbrirConversaDoLead contactId={l.contact_id} phone={l.telefone} />
          </span>
        ) : (
          semValor
        ),
    },
    {
      id: "acao",
      titulo: t("Adicionar ação"),
      icone: <Plus size={14} aria-hidden />,
      largura: 170,
      padrao: ehOportunidades,
      celula: (l) => (
        <button
          type="button"
          disabled={!podeEditar}
          onClick={() => setAcaoDoContato(l.contact_id)}
          className="mx-2 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary disabled:opacity-50"
        >
          <Plus size={14} aria-hidden />
          {t("Adicionar ação")}
        </button>
      ),
    },
    {
      // O mesmo comentário de uma linha do alto da ficha e do Modo prospecção.
      id: "comentarios",
      titulo: t("Comentário"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 280,
      padrao: false,
      colar: podeEditar
        ? (l, texto) => {
            const p = l.participacao;
            if (!p) return;
            const novo = texto.trim();
            if (novo === p.comentarios) return;
            otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, comentarios: novo }));
            return executar(() => apiClient.patch(`/api/v1/vendas/${p.lead_id}`, { notes: novo }));
          }
        : undefined,
      celula: (l) => {
        const p = l.participacao;
        // Lista única, sem negócio nenhum: o primeiro comentário começa um, como na ficha.
        if (!p && ehUnica) {
          return (
            <CelulaDeTexto
              valor=""
              rotulo={t("Comentário")}
              vazioRotulo={t("Comentar…")}
              podeEditar={podeEditar}
              aoSalvar={(texto) => {
                const notes = texto.trim();
                if (!notes) return;
                void comNegocioNovo(l, (id) => apiClient.patch(`/api/v1/vendas/${id}`, { notes }));
              }}
            />
          );
        }
        if (!p) return semValor;
        return (
          <CelulaDeTexto
            valor={p.comentarios}
            rotulo={t("Comentário")}
            vazioRotulo={t("Comentar…")}
            podeEditar={podeEditar}
            permitirVazio
            aoSalvar={(texto) => {
              const novo = texto.trim();
              if (novo === p.comentarios) return;
              otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, comentarios: novo }));
              void executar(() => apiClient.patch(`/api/v1/vendas/${p.lead_id}`, { notes: novo }));
            }}
          />
        );
      },
    },
    {
      id: "proxima-acao",
      titulo: t("Próxima ação"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 260,
      padrao: ehOportunidades,
      celula: (l) => {
        const p = l.participacao;
        // Lista única, sem negócio aberto: escrever a próxima ação começa um.
        if (ehUnica && p?.status !== "open") {
          return (
            <CelulaDeTexto
              valor=""
              rotulo={t("Próxima ação")}
              vazioRotulo={t("Sem próxima ação")}
              podeEditar={podeEditar}
              aoSalvar={(texto) => {
                const nova = texto.trim();
                if (!nova) return;
                setConfirmandoAcao({
                  leadId: null,
                  contactId: l.contact_id,
                  texto: nova,
                  dataAtual: null,
                });
              }}
            />
          );
        }
        if (!p) return semValor;
        return (
          <CelulaDeTexto
            valor={p.proxima_acao}
            rotulo={t("Próxima ação")}
            vazioRotulo={p.status === "open" ? t("Sem próxima ação") : "—"}
            podeEditar={podeEditar && p.status === "open"}
            aoSalvar={(texto) => {
              const nova = texto.trim();
              if (nova === p.proxima_acao) return;
              // Toda vez que a ação é escrita, a data é confirmada (a atual já vem escolhida).
              setConfirmandoAcao({
                leadId: p.lead_id,
                contactId: l.contact_id,
                texto: nova,
                dataAtual: p.proxima_acao_em,
              });
            }}
          />
        );
      },
    },
    {
      id: "proxima-acao-em",
      titulo: t("Próxima ação em"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: ehOportunidades,
      colar: podeEditar
        ? (l, texto) => {
            const p = l.participacao;
            if (!p || p.status !== "open") return;
            const v = lerDiaDaColagem(texto, new Date().getFullYear());
            if (v === undefined || v === p.proxima_acao_em) return;
            otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, proxima_acao_em: v }));
            return executar(() =>
              apiClient.put(`/api/v1/leads/${p.lead_id}/proxima-acao`, { proxima_acao_em: v }),
            );
          }
        : undefined,
      celula: (l) => {
        const p = l.participacao;
        if (ehUnica && p?.status !== "open") {
          return (
            <CelulaDeDia
              valor={null}
              tag={tag}
              podeEditar={podeEditar}
              rotulo={t("Próxima ação em")}
              aoSalvar={(v) => {
                if (!v) return;
                void comNegocioNovo(l, (id) =>
                  apiClient.put(`/api/v1/leads/${id}/proxima-acao`, { proxima_acao_em: v }),
                );
              }}
            />
          );
        }
        if (!p) return semValor;
        const atrasada = p.status === "open" && p.proxima_acao_em && p.proxima_acao_em < hojeIso;
        return (
          <div className={atrasada ? "text-error-fg" : undefined}>
            <CelulaDeDia
              valor={p.proxima_acao_em}
              tag={tag}
              podeEditar={podeEditar && p.status === "open"}
              rotulo={t("Próxima ação em")}
              aoSalvar={(v) => {
                otimistaNegocio(l.contact_id, p.lead_id, (x) => ({ ...x, proxima_acao_em: v }));
                void executar(() =>
                  apiClient.put(`/api/v1/leads/${p.lead_id}/proxima-acao`, { proxima_acao_em: v }),
                );
              }}
            />
          </div>
        );
      },
    },
    {
      id: "entrou-no-funil",
      titulo: t("Entrou no Funil em"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: ehOportunidades,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {l.participacao ? dia(l.participacao.criado_em) : "—"}
        </span>
      ),
    },
    {
      id: "produtos",
      titulo: t("Produto(s)"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 240,
      padrao: ehOportunidades,
      celula: (l) => (
        <span className="block truncate px-2 text-sm" title={l.participacao?.produtos}>
          {l.participacao?.produtos || "—"}
        </span>
      ),
    },
    {
      id: "status-venda",
      titulo: t("Status"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 180,
      padrao: ehOportunidades,
      celula: (l) => {
        const st = l.participacao?.status_da_venda;
        return st ? (
          <span className="block px-2">
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${COR_DA_VENDA[st] ?? ""}`}
            >
              {t(ROTULO_DA_VENDA[st] ?? st)}
            </span>
          </span>
        ) : (
          semValor
        );
      },
    },
    {
      id: "forma-de-pagamento",
      titulo: t("Forma de pagamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: ehOportunidades,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {l.participacao?.forma_de_pagamento
            ? rotuloDaFormaDe(l.participacao.forma_de_pagamento)
            : "—"}
        </span>
      ),
    },
    {
      id: "parcelas",
      titulo: t("Parcelas"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 120,
      padrao: ehOportunidades,
      celula: (l) => {
        const p = l.participacao;
        return (
          <span className="block px-2 text-sm tabular-nums">
            {p && p.parcelas_total > 0 ? `${p.parcelas_pagas}/${p.parcelas_total}` : "—"}
          </span>
        );
      },
    },
    {
      id: "pago",
      titulo: t("Valor pago"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 140,
      padrao: ehOportunidades,
      celula: (l) => (
        <span className="block px-2 text-sm text-green-700 tabular-nums dark:text-green-400">
          {l.participacao && l.participacao.pago_cents > 0 ? moeda(l.participacao.pago_cents) : "—"}
        </span>
      ),
    },
    {
      id: "previsto",
      titulo: t("Valor previsto"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 140,
      padrao: ehOportunidades,
      celula: (l) => (
        <span className="block px-2 text-sm tabular-nums">
          {l.participacao && l.participacao.previsto_cents > 0
            ? moeda(l.participacao.previsto_cents)
            : "—"}
        </span>
      ),
    },
    {
      id: "op-tags",
      titulo: t("Tags do cliente"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 220,
      padrao: false,
      celula: (l) =>
        l.tags.length > 0 ? (
          <span className="block truncate px-2 text-sm" title={l.tags.join(", ")}>
            {l.tags.join(", ")}
          </span>
        ) : (
          semValor
        ),
    },
    {
      id: "op-interesse",
      titulo: t("Valor em interesse"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      padrao: false,
      celula: (l) => (
        <span className="block px-2 text-sm tabular-nums">
          {l.participacao && l.participacao.interesse_cents > 0
            ? moeda(l.participacao.interesse_cents)
            : "—"}
        </span>
      ),
    },
    {
      id: "ultimo-pagamento",
      titulo: t("Último pagamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: false,
      celula: (l) => <span className="block px-2 text-sm">{dia(l.ultima_compra) || "—"}</span>,
    },
    {
      id: "proximo-pagamento",
      titulo: t("Próximo pagamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: false,
      celula: (l) => <span className="block px-2 text-sm">{dia(l.proximo_vencimento) || "—"}</span>,
    },
    {
      id: "sem-resposta",
      titulo: t("Sem resposta há (horas)"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => {
        const p = l.participacao;
        if (!p || p.status !== "open") return semValor;
        const h = Math.max(
          0,
          Math.floor((agora - new Date(p.ultima_atividade ?? p.criado_em).getTime()) / 3_600_000),
        );
        return <span className="block px-2 text-sm tabular-nums">{h}h</span>;
      },
    },
    {
      id: "op-tempo-na-etapa",
      titulo: t("Tempo na etapa"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      padrao: false,
      celula: (l) => {
        const p = l.participacao;
        if (!p?.entrou_na_etapa_em) return semValor;
        return (
          <span className="block px-2 text-sm tabular-nums">
            {tempoDesde(p.entrou_na_etapa_em)}
          </span>
        );
      },
    },
    {
      id: "op-ultima-atividade",
      titulo: t("Última atividade"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {dia(l.participacao?.ultima_atividade ?? null) || "—"}
        </span>
      ),
    },
    {
      id: "op-atribuido-em",
      titulo: t("Atribuída em"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {dia(l.participacao?.atribuido_em ?? null) || "—"}
        </span>
      ),
    },
    {
      id: "op-criado-por",
      titulo: t("Criada por"),
      icone: <Users size={14} aria-hidden />,
      largura: 180,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {nomeDoMembro(l.participacao?.criado_por_id ?? null) ?? t("Automático")}
        </span>
      ),
    },
    {
      id: "op-retomada",
      titulo: t("Retomada de"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 220,
      padrao: false,
      celula: (l) => {
        const p = l.participacao;
        if (!p?.retomada_de_id) return semValor;
        return (
          <span className="block truncate px-2 text-sm" title={p.retomada_de_titulo ?? ""}>
            {p.retomada_de_titulo ?? t("Sim")}
          </span>
        );
      },
    },
    ...(
      [
        ["op-utm-fonte", "UTM · fonte", "fonte"],
        ["op-utm-meio", "UTM · meio", "meio"],
        ["op-utm-campanha", "UTM · campanha", "campanha"],
        ["op-utm-termo", "UTM · termo", "termo"],
        ["op-utm-conteudo", "UTM · conteúdo", "conteudo"],
      ] as const
    ).map(([id, titulo, chave]) => ({
      id,
      titulo: t(titulo),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: false,
      celula: (l: Linha) => (
        <span className="block truncate px-2 text-sm">{l.participacao?.utm?.[chave] ?? "—"}</span>
      ),
    })),
    {
      id: "op-etapa-da-perda",
      titulo: t("Etapa de onde perdeu"),
      icone: <Kanban size={14} aria-hidden />,
      largura: 190,
      padrao: false,
      celula: (l) => {
        const id = l.participacao?.etapa_da_perda_id;
        return id ? (
          <span className="block truncate px-2 text-sm">{etapasPorId.get(id)?.name ?? "—"}</span>
        ) : (
          semValor
        );
      },
    },
    {
      id: "op-motivo-da-perda",
      titulo: t("Motivo da perda"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 220,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm" title={l.participacao?.motivo_da_perda ?? ""}>
          {l.participacao?.motivo_da_perda ?? "—"}
        </span>
      ),
    },
    {
      id: "op-dias-ate-perder",
      titulo: t("Dias até perder"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      padrao: false,
      celula: (l) => {
        const d = diasAtePerder(l);
        return d === null ? semValor : <span className="block px-2 text-sm tabular-nums">{d}</span>;
      },
    },
    {
      id: "posicionamento",
      titulo: t("Posicionamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">{l.participacao?.posicionamento ?? "—"}</span>
      ),
    },
    {
      id: "telefone",
      titulo: t("Telefone"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 180,
      colar: podeEditar
        ? (l, texto) => {
            const fone = telefoneE164(texto);
            if (!fone || fone === l.telefone) return;
            return salvarContato(l, { phone_number: fone }, { telefone: fone });
          }
        : undefined,
      celula: (l) => (
        <div className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">
            <CelulaDeTexto
              valor={l.telefone ?? ""}
              rotulo={t("Telefone")}
              vazioRotulo="—"
              inputMode="numeric"
              podeEditar={podeEditar}
              aoSalvar={(texto) => {
                const fone = telefoneE164(texto);
                if (!fone || fone === l.telefone) return;
                void salvarContato(l, { phone_number: fone }, { telefone: fone });
              }}
            />
          </div>
          {l.telefone ? (
            <a
              href={`tel:${l.telefone}`}
              target="_blank"
              rel="noopener noreferrer"
              title={t("Ligar para o lead")}
              aria-label={t("Ligar para o lead")}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <Phone size={14} aria-hidden />
            </a>
          ) : null}
        </div>
      ),
    },
    {
      id: "email",
      titulo: t("E-mail"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 230,
      padrao: false,
      colar: podeEditar
        ? (l, email) => {
            const novo = email.trim();
            if (!novo.includes("@") || novo === l.email) return;
            return salvarContato(l, { email: novo }, { email: novo });
          }
        : undefined,
      celula: (l) => (
        <CelulaDeTexto
          valor={l.email ?? ""}
          rotulo={t("E-mail")}
          vazioRotulo="—"
          podeEditar={podeEditar}
          aoSalvar={(email) => {
            if (!email.includes("@") || email === l.email) return;
            void salvarContato(l, { email }, { email });
          }}
        />
      ),
    },
    {
      id: "origem",
      titulo: t("Origem"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      colar:
        podeEditar && comNegocio
          ? (l, source) => {
              const alvo = alvoDaLinha(l);
              const novo = source.trim();
              if (!alvo || !novo || novo === (alvo.origem ?? l.origem ?? "")) return;
              return salvarOrigem(l, alvo, { source: novo });
            }
          : undefined,
      celula: (l) => {
        // Na aba Clientes a origem é a do CADASTRO do lead (não a de uma oportunidade dele).
        if (!comNegocio) {
          return (
            <span className="block truncate px-2 text-sm">
              {l.origem_do_cliente.fonte ?? l.origem ?? "—"}
            </span>
          );
        }
        const alvo = alvoDaLinha(l);
        const atual = alvo?.origem ?? l.origem ?? "";
        if (!alvo) return <span className="block truncate px-2 text-sm">{atual || "—"}</span>;
        return (
          <CelulaDeTexto
            valor={atual}
            rotulo={t("Origem")}
            vazioRotulo="—"
            podeEditar={podeEditar}
            aoSalvar={(source) => {
              if (source === atual) return;
              void salvarOrigem(l, alvo, { source });
            }}
          />
        );
      },
    },
    {
      id: "tags",
      titulo: t("Tags"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 260,
      padrao: false,
      colar: podeEditar
        ? (l, texto) => {
            const tags = [
              ...new Set(
                texto
                  .split(/[;,]/)
                  .map((x) => x.trim())
                  .filter(Boolean),
              ),
            ];
            return salvarContato(l, { tags }, { tags });
          }
        : undefined,
      celula: (l) => (
        <CelulaDeEtiquetas
          tags={l.tags}
          sugestoes={todasAsTags}
          podeEditar={podeEditar}
          rotulo={simples ? t("Tags do cliente") : t("Tags do lead")}
          semTagsDoFunil={simples}
          aoMudar={(tags) => void salvarContato(l, { tags }, { tags })}
        />
      ),
    },
    {
      id: "entrou",
      titulo: t("Entrou em"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 140,
      celula: (l) => <span className="block truncate px-2 text-sm">{dia(l.entrou_em)}</span>,
    },
    {
      id: "abordagem",
      titulo: t("Primeira abordagem"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">{dia(l.primeira_abordagem) || "—"}</span>
      ),
    },
    {
      id: "primeira-compra",
      titulo: t("Primeira compra"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {l.primeira_compra
            ? new Date(`${l.primeira_compra}T12:00:00`).toLocaleDateString(tag)
            : "—"}
        </span>
      ),
    },
    {
      id: "ltv",
      titulo: t("LTV atual (valor pago)"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      celula: (l) => {
        const v = valoresDoLead(l).pago;
        return (
          <span className="block truncate px-2 text-sm font-medium tabular-nums">
            {v > 0 ? moeda(v) : "—"}
          </span>
        );
      },
    },
    {
      id: "ltv-previsto",
      titulo: t("A receber"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      celula: (l) => {
        const v = valoresDoLead(l).aReceber;
        return (
          <span className="block truncate px-2 text-sm tabular-nums">{v > 0 ? moeda(v) : "—"}</span>
        );
      },
    },
    {
      id: "interesse",
      titulo: t("Em interesse"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 150,
      celula: (l) => {
        const v = valoresDoLead(l).interesse;
        return (
          <span className="block truncate px-2 text-sm tabular-nums">{v > 0 ? moeda(v) : "—"}</span>
        );
      },
    },
    {
      id: "vendas",
      titulo: t("Compras pagas (qtd)"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 130,
      padrao: false,
      celula: (l) => <span className="block px-2 text-sm tabular-nums">{l.vendas || "—"}</span>,
    },
    {
      id: "vendas-ativas",
      titulo: t("Vendas"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 320,
      celula: (l) => {
        const lista: Array<{ venda: VendaAtivaDoCliente | null }> = ehUnica
          ? vendasVisiveis(l).map((venda) => ({ venda }))
          : itensDaLinha(l).filter((i) => i.venda);
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map(({ venda }) => (
            <button
              key={venda!.id}
              type="button"
              onClick={() => pedirPagamentoDaOportunidade(venda!.id)}
              title={t("Abrir a venda")}
              className="flex min-w-0 items-center gap-1.5 rounded-md px-2 text-left text-sm hover:bg-secondary"
            >
              <span className="min-w-0 truncate" title={venda!.nome}>
                {venda!.nome || t("Sem produto")}
              </span>
              <span
                className={`shrink-0 rounded-full border px-1.5 text-[11px] font-medium ${
                  COR_DA_VENDA[venda!.status] ?? ""
                }`}
              >
                {t(ROTULO_DA_VENDA[venda!.status] ?? venda!.status)}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {moeda(venda!.valor_cents)}
              </span>
            </button>
          )),
        );
      },
    },
    {
      id: "oportunidades-abertas",
      titulo: t("Oportunidades abertas"),
      icone: <Kanban size={14} aria-hidden />,
      largura: 190,
      celula: (l) =>
        ehUnica ? (
          <span className="block px-2 text-sm tabular-nums">{l.oportunidades_abertas}</span>
        ) : l.oportunidades_abertas > 0 ? (
          <Link
            href={`/app/contacts/${l.contact_id}?aba=oportunidades`}
            title={t("Ver as oportunidades deste cliente")}
            onClick={(e) => e.stopPropagation()}
            className="mx-2 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-primary/10 px-2 text-sm font-semibold text-primary tabular-nums hover:bg-primary/20"
          >
            {l.oportunidades_abertas}
          </Link>
        ) : (
          <span className="block px-2 text-sm text-muted-foreground">0</span>
        ),
    },
    {
      id: "funis-ate-comprar",
      titulo: t("Funis até a 1ª compra"),
      icone: <Kanban size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => {
        const compra = l.primeira_compra;
        const funis = new Set(
          l.participacoes
            .filter((p) => !compra || p.criado_em.slice(0, 10) <= compra.slice(0, 10))
            .map((p) => p.funil_id),
        );
        return (
          <span
            className="block px-2 text-sm tabular-nums"
            title={t("Quantos funis diferentes o lead percorreu até comprar")}
          >
            {compra ? funis.size : "—"}
          </span>
        );
      },
    },
    {
      id: "dias-ate-comprar",
      titulo: t("Dias até a 1ª compra"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => {
        if (!l.primeira_compra) return <span className="block px-2 text-sm">—</span>;
        const dias = Math.max(
          0,
          Math.round(
            (new Date(l.primeira_compra.slice(0, 10)).getTime() -
              new Date(l.entrou_em.slice(0, 10)).getTime()) /
              86_400_000,
          ),
        );
        return <span className="block px-2 text-sm tabular-nums">{dias}</span>;
      },
    },
    {
      id: "cadencia",
      titulo: t("Cadência"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 200,
      padrao: false,
      celula: (l) => {
        const c = l.participacao ? cadenciaAtiva.porLead.get(l.participacao.lead_id) : undefined;
        if (!c) return <span className="block px-2 text-sm text-muted-foreground">—</span>;
        // O dia em que a cadência está ("D+2 · passo 2 de 3"); em destaque quando o passo é de hoje.
        const ehHoje = atrasoDaCadenciaDe(l) !== null;
        return (
          <span className="flex min-w-0 items-center gap-1.5 px-2 text-sm">
            <Etiqueta ponto cor={c.atrasado ? "red" : ehHoje ? "orange" : "gray"}>
              {t(rotuloDaCadencia(c))}
            </Etiqueta>
            {c.atrasado ? (
              <span className="truncate text-xs text-error-fg">{t("atrasado")}</span>
            ) : ehHoje ? (
              <span className="truncate text-xs font-medium">{t("hoje")}</span>
            ) : null}
          </span>
        );
      },
    },
    {
      id: "origem-campanha",
      titulo: t("Campanha"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 240,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">{l.origem_do_cliente.campanha ?? "—"}</span>
      ),
    },
    {
      id: "origem-posicionamento",
      titulo: t("Posicionamento"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 180,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {l.origem_do_cliente.posicionamento ?? "—"}
        </span>
      ),
    },
    {
      id: "anuncio",
      titulo: t("Anúncio"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 220,
      celula: (l) => {
        if (!ehOportunidades && !(ehUnica && l.participacao)) {
          return (
            <span className="block truncate px-2 text-sm">
              {l.origem_do_cliente.anuncio ?? "—"}
            </span>
          );
        }
        const lista = itensDaLinha(l);
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map(({ venda, p }, i) => {
            const idDoAnuncio = p.anuncio_id ?? venda?.anuncio_id ?? null;
            const nome = idDoAnuncio ? dados?.anuncios_por_id?.[idDoAnuncio] : null;
            return (
              <span
                key={venda?.id ?? `${p.lead_id}-${i}`}
                className="block min-w-0 truncate px-2 text-sm"
                title={nome ?? ""}
              >
                {nome ?? "—"}
              </span>
            );
          }),
        );
      },
    },
    {
      id: "lp",
      titulo: t("Landing page"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 220,
      celula: (l) => {
        if (!ehOportunidades && !(ehUnica && l.participacao)) {
          return (
            <span className="block truncate px-2 text-sm">{l.origem_do_cliente.pagina ?? "—"}</span>
          );
        }
        const lista = itensDaLinha(l);
        if (lista.length === 0) return semValor;
        return empilhado(
          lista.map(({ venda, p }, i) => {
            const idDaLp = p.lp_id ?? venda?.lp_id ?? null;
            const nome = idDaLp ? dados?.lps_por_id?.[idDaLp] : null;
            return (
              <span
                key={venda?.id ?? `${p.lead_id}-${i}`}
                className="block min-w-0 truncate px-2 text-sm"
                title={nome ?? ""}
              >
                {nome ?? "—"}
              </span>
            );
          }),
        );
      },
    },
    {
      id: "atividade",
      titulo: t("Última atividade"),
      icone: <TextAa size={14} aria-hidden />,
      largura: 160,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">{dia(l.ultima_atividade) || "—"}</span>
      ),
    },
  ];
  if (simples) {
    const texto = (v: string) => <span className="block truncate px-2 text-sm">{v}</span>;
    todasAsColunas.push(
      {
        id: "ultima-visita",
        titulo: t("Última visita"),
        icone: <CalendarBlank size={14} aria-hidden />,
        largura: 170,
        celula: (l) => {
          const v = visitasPorCliente.get(l.contact_id);
          if (!v || !visitas) return semValor;
          return texto(
            v.ultima_visita ? haQuantoTempo(v.ultima_visita, visitas.hoje) : t("Ainda não veio"),
          );
        },
      },
      {
        id: "proximo-horario",
        titulo: t("Próximo horário"),
        icone: <CalendarBlank size={14} aria-hidden />,
        largura: 160,
        celula: (l) => {
          const v = visitasPorCliente.get(l.contact_id)?.proximo_horario;
          return v
            ? texto(
                new Date(v).toLocaleString(tag, {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: org?.timezone ?? undefined,
                }),
              )
            : semValor;
        },
      },
      {
        id: "visitas",
        titulo: t("Visitas"),
        icone: <TextAa size={14} aria-hidden />,
        largura: 100,
        celula: (l) => texto(String(visitasPorCliente.get(l.contact_id)?.visitas || "—")),
      },
    );
  }
  if (ehUnica) {
    todasAsColunas.push(
      {
        id: "op-valor",
        titulo: t("Valor do negócio"),
        icone: <TextAa size={14} aria-hidden />,
        largura: 150,
        celula: (l) => (
          <span className="block px-2 text-sm font-medium tabular-nums">
            {l.participacao?.valor_cents ? moeda(l.participacao.valor_cents) : "—"}
          </span>
        ),
      },
      {
        id: "op-titulo",
        titulo: t("Nome do negócio"),
        icone: <TextAa size={14} aria-hidden />,
        largura: 240,
        celula: (l) => (
          <span className="block truncate px-2 text-sm" title={l.participacao?.titulo}>
            {l.participacao?.titulo || "—"}
          </span>
        ),
      },
    );
  }
  // Sem o Inbox no plano, a coluna dele sai; a do WhatsApp continua.
  const colunas = temInbox ? todasAsColunas : todasAsColunas.filter((c) => c.id !== "inbox");
  const todosOsCampos: Array<
    CampoConsultavel<Linha> & {
      titulo: string;
      opcoes?: { id: string; rotulo: string; cor?: CorDaOpcao }[];
      daEquipe?: boolean;
    }
  > = [
    { id: "nome", titulo: t("Nome"), tipo: "texto", valorDe: (l) => l.nome },
    { id: "telefone", titulo: t("Telefone"), tipo: "texto", valorDe: (l) => l.telefone },
    {
      id: "radar",
      titulo: t("Radar"),
      tipo: "opcao",
      valorDe: (l) => (l.participacao?.status === "open" ? baldeDoRadar(l) : undefined),
      opcoes: BALDES_DO_RADAR.map((id) => ({
        id,
        rotulo: t(ROTULO_DO_RADAR[id]),
        cor: COR_DO_RADAR[id],
      })),
      // Crítico primeiro: ordenar por Radar é ordenar por urgência.
      ordemDoValor: (v) => BALDES_DO_RADAR.indexOf(v as RiskBucket),
    },
    {
      id: "sem-resposta",
      titulo: t("Sem resposta há (horas)"),
      tipo: "numero",
      valorDe: (l) => {
        const p = l.participacao;
        if (!p || p.status !== "open") return null;
        return Math.max(
          0,
          Math.floor((agora - new Date(p.ultima_atividade ?? p.criado_em).getTime()) / 3_600_000),
        );
      },
    },
    {
      id: "comentarios",
      titulo: t("Comentário"),
      tipo: "texto",
      valorDe: (l) => l.participacao?.comentarios ?? "",
    },
    {
      id: "tentativas",
      titulo: t("Tentativas"),
      tipo: "numero",
      valorDe: (l) => l.participacao?.tentativas ?? 0,
    },
    {
      id: "entrou-no-funil",
      titulo: t("Entrou no Funil em"),
      tipo: "data",
      valorDe: (l) => l.participacao?.criado_em.slice(0, 10) ?? null,
    },
    {
      id: "produtos",
      titulo: t("Produto(s)"),
      tipo: "texto",
      valorDe: (l) => l.participacao?.produtos ?? "",
    },
    {
      id: "status-venda",
      titulo: t("Status"),
      tipo: "opcao",
      valorDe: (l) => l.participacao?.status_da_venda ?? undefined,
      opcoes: Object.entries(ROTULO_DA_VENDA).map(([id, rotulo]) => ({ id, rotulo: t(rotulo) })),
    },
    {
      id: "forma-de-pagamento",
      titulo: t("Forma de pagamento"),
      tipo: "texto",
      valorDe: (l) => l.participacao?.forma_de_pagamento ?? "",
    },
    {
      id: "pago",
      titulo: t("Valor pago"),
      tipo: "numero",
      valorDe: (l) => (l.participacao?.pago_cents ?? 0) / 100,
    },
    {
      id: "previsto",
      titulo: t("Valor previsto"),
      tipo: "numero",
      valorDe: (l) => (l.participacao?.previsto_cents ?? 0) / 100,
    },
    { id: "op-tags", titulo: t("Tags do cliente"), tipo: "multi", valorDe: (l) => l.tags },
    {
      id: "op-interesse",
      titulo: t("Valor em interesse"),
      tipo: "numero",
      valorDe: (l) => (l.participacao?.interesse_cents ?? 0) / 100,
    },
    {
      id: "ultimo-pagamento",
      titulo: t("Último pagamento"),
      tipo: "data",
      valorDe: (l) => l.ultima_compra?.slice(0, 10) ?? null,
    },
    {
      id: "proximo-pagamento",
      titulo: t("Próximo pagamento"),
      tipo: "data",
      valorDe: (l) => l.proximo_vencimento?.slice(0, 10) ?? null,
    },
    {
      id: "op-tempo-na-etapa",
      titulo: t("Tempo na etapa (horas)"),
      tipo: "numero",
      valorDe: (l) =>
        l.participacao?.entrou_na_etapa_em
          ? Math.max(
              0,
              Math.floor(
                (agora - new Date(l.participacao.entrou_na_etapa_em).getTime()) / 3_600_000,
              ),
            )
          : null,
    },
    {
      id: "op-ultima-atividade",
      titulo: t("Última atividade"),
      tipo: "data",
      valorDe: (l) => l.participacao?.ultima_atividade?.slice(0, 10) ?? null,
    },
    {
      id: "op-atribuido-em",
      titulo: t("Atribuída em"),
      tipo: "data",
      valorDe: (l) => l.participacao?.atribuido_em?.slice(0, 10) ?? null,
    },
    {
      id: "op-criado-por",
      titulo: t("Criada por"),
      tipo: "opcao",
      valorDe: (l) => l.participacao?.criado_por_id ?? undefined,
      daEquipe: true,
      opcoes: membros.map((m) => ({ id: m.id, rotulo: m.nome, cor: "gray" as CorDaOpcao })),
      rotuloDoValor: (v) => nomeDoMembro(v) ?? v,
    },
    {
      id: "op-retomada",
      titulo: t("É retomada de outra oportunidade"),
      tipo: "caixa",
      valorDe: (l) => Boolean(l.participacao?.retomada_de_id),
      rotuloDoValor: (v) => (v === "1" ? t("Sim") : t("Não")),
    },
    ...(
      [
        ["op-utm-fonte", "UTM · fonte", "fonte"],
        ["op-utm-meio", "UTM · meio", "meio"],
        ["op-utm-campanha", "UTM · campanha", "campanha"],
        ["op-utm-termo", "UTM · termo", "termo"],
        ["op-utm-conteudo", "UTM · conteúdo", "conteudo"],
      ] as const
    ).map(([id, titulo, chave]) => ({
      id,
      titulo: t(titulo),
      tipo: "texto" as const,
      valorDe: (l: Linha) => l.participacao?.utm?.[chave] ?? "",
    })),
    {
      id: "op-etapa-da-perda",
      titulo: t("Etapa de onde perdeu"),
      tipo: "opcao",
      valorDe: (l) => l.participacao?.etapa_da_perda_id ?? undefined,
      opcoes: opcoesDeEtapa,
      rotuloDoValor: (v) => etapasPorId.get(v)?.name ?? v,
    },
    {
      id: "op-motivo-da-perda",
      titulo: t("Motivo da perda"),
      tipo: "texto",
      valorDe: (l) => l.participacao?.motivo_da_perda ?? "",
    },
    {
      id: "op-dias-ate-perder",
      titulo: t("Dias até perder"),
      tipo: "numero",
      valorDe: (l) => diasAtePerder(l),
    },
    {
      id: "posicionamento",
      titulo: t("Posicionamento"),
      tipo: "texto",
      valorDe: (l) => l.participacao?.posicionamento ?? "",
    },
    {
      id: "funis",
      titulo: t("Funis"),
      tipo: "multi",
      valorDe: (l) => [...new Set(l.participacoes.map((p) => p.funil_id))],
      opcoes: (dados?.funis ?? []).map((f) => ({ id: f.id, rotulo: f.name })),
      rotuloDoValor: (v) => funisPorId.get(v)?.name ?? v,
    },
    {
      id: "campanha",
      titulo: t("Campanha"),
      tipo: "multi",
      valorDe: (l) => [
        ...new Set(
          (l.participacao ? [l.participacao] : l.participacoes)
            .map((p) => p.campanha_id)
            .filter((id): id is string => Boolean(id)),
        ),
      ],
      opcoes: (dados?.campanhas ?? []).map((c) => ({ id: c.id, rotulo: c.name })),
      rotuloDoValor: (v) => campanhasPorId.get(v) ?? v,
    },
    {
      id: "etapa",
      titulo: ehOportunidades ? t("Status da oportunidade") : t("Etapa"),
      tipo: "opcao",
      valorDe: (l) => l.participacao?.etapa_id,
      opcoes: opcoesDeEtapa,
      rotuloDoValor: (v) => etapasPorId.get(v)?.name ?? v,
      ordemDoValor: (v) => etapasPorId.get(v)?.position ?? 0,
    },
    {
      id: "ciclo",
      titulo: t("Ciclo de vida"),
      tipo: "opcao",
      valorDe: (l) => l.ciclo_de_vida,
      opcoes: CICLOS_DE_VIDA.map((c) => ({
        id: c,
        rotulo: t(ROTULO_DO_CICLO[c]),
        cor: COR_DO_CICLO[c],
      })),
      rotuloDoValor: (v) => (ehCicloDeVida(v) ? t(ROTULO_DO_CICLO[v]) : v),
      // Agrupado, o ciclo segue a vida do cliente: do novo lead ao cliente ativo (e a ordem inverte).
      ordemDoValor: (v) => {
        const i = (CICLOS_DE_VIDA as readonly string[]).indexOf(v);
        return i < 0 ? CICLOS_DE_VIDA.length : i;
      },
    },
    {
      id: "mql",
      titulo: "MQL",
      tipo: "caixa",
      valorDe: (l) => l.is_mql,
      rotuloDoValor: (v) => (v === "1" ? t("Sim") : t("Não")),
    },
    {
      id: "dono",
      titulo: t("Gestor de Relacionamento"),
      tipo: "opcao",
      valorDe: (l) => l.dono_user_id,
      daEquipe: true,
      opcoes: membros.map((m) => ({ id: m.id, rotulo: m.nome, cor: "gray" as CorDaOpcao })),
      rotuloDoValor: (v) => nomeDoMembro(v) ?? v,
    },
    { id: "ativo-ate", titulo: t("Ativo até"), tipo: "data", valorDe: (l) => l.ativo_ate },
    {
      id: "proxima-acao-em",
      titulo: t("Próxima ação em"),
      tipo: "data",
      valorDe: (l) => l.participacao?.proxima_acao_em ?? null,
    },
    {
      id: "origem",
      titulo: t("Origem"),
      tipo: "texto",
      valorDe: (l) => (comNegocio ? l.origem : (l.origem_do_cliente.fonte ?? l.origem)),
    },
    {
      id: "oportunidades-abertas",
      titulo: t("Oportunidades abertas"),
      tipo: "numero",
      valorDe: (l) => l.oportunidades_abertas,
    },
    {
      id: "funis-ate-comprar",
      titulo: t("Funis até a 1ª compra"),
      tipo: "numero",
      valorDe: (l) => {
        if (!l.primeira_compra) return null;
        return new Set(
          l.participacoes
            .filter((p) => p.criado_em.slice(0, 10) <= l.primeira_compra!.slice(0, 10))
            .map((p) => p.funil_id),
        ).size;
      },
    },
    {
      id: "dias-ate-comprar",
      titulo: t("Dias até a 1ª compra"),
      tipo: "numero",
      valorDe: (l) =>
        l.primeira_compra
          ? Math.max(
              0,
              Math.round(
                (new Date(l.primeira_compra.slice(0, 10)).getTime() -
                  new Date(l.entrou_em.slice(0, 10)).getTime()) /
                  86_400_000,
              ),
            )
          : null,
    },
    {
      id: "cadencia",
      titulo: t("Cadência (passo)"),
      tipo: "opcao",
      valorDe: (l) => {
        const c = l.participacao ? cadenciaAtiva.porLead.get(l.participacao.lead_id) : undefined;
        return c ? String(c.passo) : "";
      },
      opcoes: [...new Set(cadenciaAtiva.leads.map((c) => c.passo))]
        .sort((a, b) => a - b)
        .map((n) => ({ id: String(n), rotulo: `${t("Passo")} ${n}` })),
    },
    {
      id: "origem-campanha",
      titulo: t("Campanha (origem)"),
      tipo: "texto",
      valorDe: (l) => l.origem_do_cliente.campanha ?? "",
    },
    {
      id: "origem-posicionamento",
      titulo: t("Posicionamento"),
      tipo: "texto",
      valorDe: (l) => l.origem_do_cliente.posicionamento ?? "",
    },
    {
      id: "tags",
      titulo: t("Tags"),
      tipo: "multi",
      valorDe: (l) => (simples ? l.tags.filter((x) => !x.startsWith("Funil: ")) : l.tags),
    },
    {
      id: "entrou",
      titulo: t("Entrou em"),
      tipo: "data",
      valorDe: (l) => l.entrou_em.slice(0, 10),
    },
    {
      id: "primeira-compra",
      titulo: t("Primeira compra"),
      tipo: "data",
      valorDe: (l) => l.primeira_compra,
    },
    {
      id: "abordagem",
      titulo: t("Primeira abordagem"),
      tipo: "data",
      valorDe: (l) => l.primeira_abordagem?.slice(0, 10) ?? null,
    },
    {
      id: "ltv",
      titulo: t("LTV atual (valor pago)"),
      tipo: "numero",
      valorDe: (l) => valoresDoLead(l).pago / 100,
    },
    {
      id: "ltv-previsto",
      titulo: t("A receber"),
      tipo: "numero",
      valorDe: (l) => valoresDoLead(l).aReceber / 100,
    },
    {
      id: "interesse",
      titulo: t("Em interesse"),
      tipo: "numero",
      valorDe: (l) => valoresDoLead(l).interesse / 100,
    },
    { id: "vendas", titulo: t("Vendas pagas (qtd)"), tipo: "numero", valorDe: (l) => l.vendas },
    {
      id: "vendas-ativas",
      titulo: t("Status da venda"),
      tipo: "multi",
      valorDe: (l) => [...new Set((l.vendas_ativas ?? []).map((v) => v.status))],
      opcoes: Object.entries(ROTULO_DA_VENDA).map(([id, rotulo]) => ({ id, rotulo: t(rotulo) })),
      rotuloDoValor: (v) => t(ROTULO_DA_VENDA[v] ?? v),
    },
    {
      id: "anuncio",
      titulo: t("Anúncio"),
      tipo: "multi",
      valorDe: (l) => l.anuncios ?? [],
      opcoes: [...new Set((dados?.clientes ?? []).flatMap((c) => c.anuncios ?? []))]
        .sort()
        .map((n) => ({ id: n, rotulo: n })),
    },
    {
      id: "lp",
      titulo: t("Landing page"),
      tipo: "multi",
      valorDe: (l) => l.lps ?? [],
      opcoes: [...new Set((dados?.clientes ?? []).flatMap((c) => c.lps ?? []))]
        .sort()
        .map((n) => ({ id: n, rotulo: n })),
    },
  ];
  if (simples) {
    todosOsCampos.push(
      {
        id: "ultima-visita",
        titulo: t("Última visita"),
        tipo: "data",
        valorDe: (l) => visitasPorCliente.get(l.contact_id)?.ultima_visita ?? null,
      },
      {
        id: "proximo-horario",
        titulo: t("Próximo horário"),
        tipo: "data",
        valorDe: (l) => visitasPorCliente.get(l.contact_id)?.proximo_horario?.slice(0, 10) ?? null,
      },
      {
        id: "visitas",
        titulo: t("Visitas"),
        tipo: "numero",
        valorDe: (l) => visitasPorCliente.get(l.contact_id)?.visitas ?? 0,
      },
    );
  }
  if (comNegocio) {
    todosOsCampos.push({
      id: "responsavel",
      titulo: t("Responsável"),
      tipo: "opcao",
      valorDe: (l) => (ehUnica ? responsavelUnico(l) : l.participacao?.responsavel_id) ?? undefined,
      daEquipe: true,
      opcoes: membros.map((m) => ({ id: m.id, rotulo: m.nome, cor: "gray" as CorDaOpcao })),
      rotuloDoValor: (v) => nomeDoMembro(v) ?? v,
    });
  }
  if (ehUnica) {
    todosOsCampos.push(
      {
        id: "proxima-acao",
        titulo: t("Próxima ação"),
        tipo: "texto",
        valorDe: (l) => l.participacao?.proxima_acao ?? "",
      },
      {
        id: "op-valor",
        titulo: t("Valor do negócio"),
        tipo: "numero",
        valorDe: (l) => (l.participacao?.valor_cents ?? 0) / 100,
      },
      {
        id: "op-titulo",
        titulo: t("Nome do negócio"),
        tipo: "texto",
        valorDe: (l) => l.participacao?.titulo ?? "",
      },
    );
  }
  // ── Campos personalizados ───────────────────────────────────────────────────────
  // Todo campo que algum lead tem (idade, faturamento…) vira uma propriedade: aparece no menu de
  // colunas, no filtro, na ordem e no agrupamento. Ficam escondidas até alguém ligar.
  const camposPersonalizados = (() => {
    const mapa = new Map<string, { rotulo: string; numerico: boolean }>();
    for (const l of dados?.clientes ?? []) {
      const rotulos =
        l.campos && typeof l.campos._rotulos === "object" && l.campos._rotulos
          ? (l.campos._rotulos as Record<string, string>)
          : {};
      for (const [chave, valor] of Object.entries(l.campos ?? {})) {
        if (chave.startsWith("_") || chave.startsWith("link_")) continue;
        if (valor === null || valor === "" || typeof valor === "object") continue;
        const ehNumero = !Number.isNaN(Number(String(valor).replace(",", ".")));
        const atual = mapa.get(chave);
        mapa.set(chave, {
          rotulo:
            atual?.rotulo ??
            rotulos[chave] ??
            chave.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
          numerico: (atual?.numerico ?? true) && ehNumero,
        });
      }
    }
    return [...mapa.entries()]
      .map(([chave, v]) => ({ chave, ...v }))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  })();
  colunas.push(
    ...camposPersonalizados.map((c): ColunaDoMotor<Linha> => ({
      id: `cf:${c.chave}`,
      titulo: c.rotulo,
      icone: <TextAa size={14} aria-hidden />,
      largura: 170,
      padrao: false,
      celula: (l) => (
        <span className="block truncate px-2 text-sm">
          {l.campos?.[c.chave] === undefined || l.campos[c.chave] === null
            ? "—"
            : String(l.campos[c.chave])}
        </span>
      ),
    })),
  );
  todosOsCampos.push(
    ...camposPersonalizados.map((c) => ({
      id: `cf:${c.chave}`,
      titulo: c.rotulo,
      tipo: (c.numerico ? "numero" : "texto") as "numero" | "texto",
      valorDe: (l: Linha) => {
        const v = l.campos?.[c.chave];
        if (v === undefined || v === null || v === "") return c.numerico ? null : "";
        return c.numerico ? Number(String(v).replace(",", ".")) : String(v);
      },
    })),
  );

  const ehDestaTela = (id: string) =>
    simples
      ? ehDoEssencial(id)
      : ehUnica
        ? !REPETIDAS_NA_UNICA.has(id)
        : ehOportunidades
          ? !SO_DE_CLIENTES.has(id) && !FORA_DE_OPORTUNIDADES.has(id)
          : !SO_DE_OPORTUNIDADES.has(id);
  // Etapa e situação são de UM funil: na lista "Todos" não há uma só etapa por lead.
  const campos = todosOsCampos
    // Em Oportunidades cada linha É uma oportunidade, então a etapa sempre faz sentido.
    .filter((c) => comNegocio || funilAtual !== null || (c.id !== "etapa" && c.id !== "status"))
    .filter((c) => ehDestaTela(c.id))
    .map((c) => ({ ...c, titulo: (simples && NOMES_NO_ESSENCIAL[c.id]) || c.titulo }));

  const camposDaBarra: CampoDaBarra[] = campos.map((c) => ({
    id: c.id,
    titulo: c.titulo,
    tipo: c.tipo,
    opcoes: c.opcoes,
    daEquipe: c.daEquipe,
  }));

  // Cada aba mostra só o que é dela: Clientes, o que é da pessoa; Oportunidades, o do negócio.
  const daTela = colunas
    .filter((c) => ehDestaTela(c.id))
    .map((c) => ({ ...c, titulo: (simples && NOMES_NO_ESSENCIAL[c.id]) || c.titulo }));
  const deFabrica = simples ? COLUNAS_DO_ESSENCIAL : COLUNAS_DO_DIA;
  // Lista única: as do dia a dia à vista e na frente; todas as outras a um clique, no menu.
  const colunasDaVisao = ehUnica
    ? [
        ...deFabrica.flatMap((id) => daTela.filter((c) => c.id === id)),
        ...daTela.filter((c) => !deFabrica.includes(c.id)),
      ].map((c) => ({ ...c, padrao: deFabrica.includes(c.id) }))
    : daTela;
  // A linha de totais do fim da tabela: somas e contagens do que está na tela.
  const somaDe = (linhas: readonly Linha[], f: (l: Linha) => number) =>
    linhas.reduce((s2, l) => s2 + f(l), 0);
  const totalDe: Record<string, (linhas: readonly Linha[]) => React.ReactNode> = {
    nome: (ls) => (
      <span className="block px-2 text-sm">
        {t("Total")} · {ls.length}
      </span>
    ),
    mql: (ls) => (
      <span className="block px-2 text-sm tabular-nums">{ls.filter((l) => l.is_mql).length}</span>
    ),
    ltv: (ls) => (
      <span className="block px-2 text-sm tabular-nums">
        {moeda(somaDe(ls, (l) => valoresDoLead(l).pago))}
      </span>
    ),
    "ltv-previsto": (ls) => (
      <span className="block px-2 text-sm tabular-nums">
        {moeda(somaDe(ls, (l) => valoresDoLead(l).aReceber))}
      </span>
    ),
    interesse: (ls) => (
      <span className="block px-2 text-sm tabular-nums">
        {moeda(somaDe(ls, (l) => valoresDoLead(l).interesse))}
      </span>
    ),
    vendas: (ls) => (
      <span className="block px-2 text-sm tabular-nums">{somaDe(ls, (l) => l.vendas)}</span>
    ),
    "oportunidades-abertas": (ls) => (
      <span className="block px-2 text-sm tabular-nums">
        {somaDe(ls, (l) => l.oportunidades_abertas)}
      </span>
    ),
  };
  const colunasComTotal = colunasDaVisao.map((c) => ({ ...c, total: totalDe[c.id] }));
  const resolvidas = resolverColunas(colunasComTotal, preferencias);
  const mostradas = resolvidas.filter((c) => c.visivel);
  /** Clicar no título da coluna abre tudo o que se faz com ela. */
  const menuDaColuna = (c: ColunaDoMotor<Linha>, titulo: React.ReactNode) => {
    const campo = camposDaBarra.find((x) => x.id === c.id);
    const consultaAtual = {
      filtros: preferencias.filtros,
      ordenacao: preferencias.ordenacao,
      agrupar: preferencias.agrupar,
      agruparPor: preferencias.agruparPor,
      ordemDosGrupos: preferencias.ordemDosGrupos,
    };
    const primeira = preferencias.ordenacao?.[0];
    const agrupada = preferencias.agrupar === c.id;
    const lugar = mostradas.findIndex((x) => x.id === c.id);
    const irParaOLugarDe = (vizinha: (typeof mostradas)[number] | undefined) =>
      c.fixa || !vizinha || vizinha.fixa
        ? undefined
        : () =>
            atualizar((p) => ({
              ...p,
              ordem: moverColuna(
                resolvidas.filter((x) => !x.fixa).map((x) => x.id),
                c.id,
                vizinha.id,
              ),
            }));
    return (
      <MenuDaColuna
        titulo={titulo}
        ordenacao={
          campo
            ? {
                atual: primeira?.campo === c.id ? primeira.direcao : null,
                aoEscolher: (direcao) =>
                  mudarConsulta({
                    ...consultaAtual,
                    ordenacao: direcao ? [{ campo: c.id, direcao }] : undefined,
                  }),
              }
            : undefined
        }
        aoFiltrar={
          campo
            ? () => {
                // Já há um filtro desta coluna: abre o painel para mexer nele.
                if (!preferencias.filtros?.some((f) => f.campo === c.id)) {
                  mudarConsulta({
                    ...consultaAtual,
                    filtros: [
                      ...(preferencias.filtros ?? []),
                      { campo: c.id, operador: OPERADORES_DO_TIPO[campo.tipo][0]! },
                    ],
                  });
                }
                setFiltrando(true);
              }
            : undefined
        }
        agrupamento={
          campo && TIPOS_AGRUPAVEIS.includes(campo.tipo)
            ? {
                ativo: agrupada,
                aoAlternar: () =>
                  mudarConsulta({
                    ...consultaAtual,
                    agrupar: agrupada ? undefined : c.id,
                    agruparPor: undefined,
                    ordemDosGrupos: undefined,
                  }),
              }
            : undefined
        }
        aoMover={{
          esquerda: irParaOLugarDe(mostradas[lugar - 1]),
          direita: irParaOLugarDe(mostradas[lugar + 1]),
        }}
        aoLarguraPadrao={
          preferencias.larguras?.[c.id]
            ? () =>
                atualizar((p) => ({
                  ...p,
                  larguras: Object.fromEntries(
                    Object.entries(p.larguras ?? {}).filter(([id]) => id !== c.id),
                  ),
                }))
            : undefined
        }
        aoOcultar={
          c.fixa || c.semOcultar
            ? undefined
            : () => atualizar((p) => alternarVisibilidade(p, resolvidas, c.id))
        }
      />
    );
  };

  const termo = semAcento(busca);
  const buscadas = termo
    ? linhas.filter((l) =>
        semAcento(`${l.nome} ${l.telefone ?? ""} ${l.email ?? ""} ${l.tags.join(" ")}`).includes(
          termo,
        ),
      )
    : linhas;
  // Os números do topo (como na referência), sobre o que a lista mostra.
  const alvos = buscadas;
  const abertas = alvos.flatMap((l) =>
    (l.participacao ? [l.participacao] : l.participacoes).filter((p) => p.status === "open"),
  );
  // VENDAS = as vendas realizadas (com pagamento recebido), no funil escolhido ou em todos.
  const vendasDoLead = (l: Linha) =>
    funilAtual
      ? (l.vendas_por_funil?.[funilAtual.id] ?? 0)
      : multiplosFunis
        ? [...multiplosFunis].reduce((soma, id) => soma + (l.vendas_por_funil?.[id] ?? 0), 0)
        : l.vendas;
  const totalDeVendas = alvos.reduce((s, l) => s + vendasDoLead(l), 0);
  // TAXA DE CONVERSÃO = leads com ao menos uma venda paga ÷ total de leads (não é a contagem de
  // vendas: um lead com três vendas conta uma vez).
  const leadsComVenda = alvos.filter((l) => vendasDoLead(l) > 0).length;
  const taxa = alvos.length > 0 ? Math.round((leadsComVenda / alvos.length) * 100) : 0;
  const seteDias = agora - (comNegocio ? 3 : 7) * 86_400_000;
  /** Lead com negócio aberto e sem atividade há mais de 7 dias. */
  const estaSemContato = (l: Linha) =>
    (l.participacao ? [l.participacao] : l.participacoes).some(
      (p) =>
        p.status === "open" && new Date(p.ultima_atividade ?? p.criado_em).getTime() < seteDias,
    );
  const semContato = alvos.filter(estaSemContato).length;
  /** Aberta de verdade: fora de Comprou, Não comprou e Desqualificado. (Definida ANTES de `passaNoDestaque`, que a usa na hora de renderizar.) */
  const emAbertoDeVerdade = (l: Linha) =>
    (l.participacao ? [l.participacao] : l.participacoes).some((p) => {
      const e = etapasPorId.get(p.etapa_id);
      return p.status === "open" && !e?.is_won && !e?.is_lost;
    });
  /** Dias de atraso do passo da cadência de hoje deste lead (0 = hoje); nulo = sem passo para hoje. */
  const atrasoDaCadenciaDe = (l: Linha): number | null => {
    const passo = l.participacao ? cadenciaDeHoje.porLead.get(l.participacao.lead_id) : undefined;
    return passo && venceAteHoje(passo.vence_em, hojeLocal)
      ? atrasoEmDias(passo.vence_em, hojeLocal)
      : null;
  };
  /** A prioridade do lead na fila "Ligar hoje" (a cadência de hoje entra na frente de tudo). */
  const prioridadeDoLead = (l: Linha): number | null =>
    l.participacao
      ? prioridadeDaFila(
          l.participacao,
          hojeIso,
          agora,
          configDaProspeccao.fila,
          atrasoDaCadenciaDe(l),
        )
      : null;
  /** A data do próximo passo cai de hoje até daqui a 4 dias (os 5 dias do filtro "Próximos 5 dias")? */
  const noPeriodoDosProximosPassos = (dia: string | null): boolean => {
    const janela = intervaloDoPeriodo("proximos_5_dias", hojeIso);
    return Boolean(
      dia && janela && dia.slice(0, 10) >= janela.de && dia.slice(0, 10) <= janela.ate,
    );
  };
  /** Essencial: veio neste mês, está sem voltar há tempo demais (e sem horário marcado) ou deve. */
  const veioEsteMes = (l: Linha) =>
    Boolean(
      visitas &&
      visitasPorCliente.get(l.contact_id)?.ultima_visita?.startsWith(visitas.hoje.slice(0, 7)),
    );
  const estaSumido = (l: Linha) => {
    const v = visitasPorCliente.get(l.contact_id);
    return Boolean(
      visitas &&
      v &&
      !v.proximo_horario &&
      situacaoDoCliente(v, visitas.hoje, diasParaSumido) === "sumido",
    );
  };
  /** Quem aparece na lista quando se clica num número do topo. */
  const passaNoDestaque = (l: Linha): boolean => {
    const emAberto = (l.participacao ? [l.participacao] : l.participacoes).filter(
      (p) => p.status === "open",
    );
    switch (destaque) {
      case "faturamento":
        return valoresDoLead(l).pago > 0;
      case "abertos":
        return valoresDoLead(l).aReceber + valoresDoLead(l).interesse > 0;
      case "compraram":
      case "vendas":
        return vendasDoLead(l) > 0;
      case "mql":
        return l.is_mql;
      case "ligarhoje":
        return l.participacao ? prioridadeDoLead(l) !== null : false;
      case "proximos5":
        return emAberto.some((p) => noPeriodoDosProximosPassos(p.proxima_acao_em));
      case "cadencia": {
        const passo = l.participacao
          ? cadenciaDeHoje.porLead.get(l.participacao.lead_id)
          : undefined;
        return passo ? venceAteHoje(passo.vence_em, hojeLocal) : false;
      }
      case "abertas":
        return emAbertoDeVerdade(l);
      case "semcontato":
        return estaSemContato(l);
      case "vieram":
        return veioEsteMes(l);
      case "sumidos":
        return estaSumido(l);
      case "devendo":
        return valoresDoLead(l).aReceber > 0;
      case "sempasso":
        return emAberto.some((p) => !p.proxima_acao.trim() && !p.proxima_acao_em);
      default:
        return true;
    }
  };
  const passaNaCadencia = (l: Linha): boolean => {
    if (!cadenciaFiltro) return true;
    const c = l.participacao ? cadenciaAtiva.porLead.get(l.participacao.lead_id) : undefined;
    if (!c) return false;
    return cadenciaFiltro === "ativa" || String(c.passo) === cadenciaFiltro;
  };
  const comVendaNoFiltro = (l: Linha) => statusDasVendas.size === 0 || vendasVisiveis(l).length > 0;
  const visiveis = buscadas.filter(
    (l) =>
      comVendaNoFiltro(l) &&
      (!destaque || passaNoDestaque(l)) &&
      passaNaCadencia(l) &&
      (!cicloFiltro || l.ciclo_de_vida === cicloFiltro) &&
      (!etapasFiltro || etapasFiltro.includes(l.participacao?.etapa_id ?? "")),
  );
  // Fila do dia: do mais atrasado ao menos (sem a pessoa ter escolhido outra ordem).
  if (destaque === "ligarhoje" && !preferencias.ordenacao?.length) {
    const peso = (l: Linha) => (l.participacao ? (prioridadeDoLead(l) ?? Infinity) : Infinity);
    visiveis.sort((x, y) => peso(x) - peso(y));
  }
  // Próximos 5 dias: o passo que vence primeiro vem primeiro.
  if (destaque === "proximos5" && !preferencias.ordenacao?.length) {
    const quando = (l: Linha) => (l.participacao?.proxima_acao_em ?? "9999-12-31").slice(0, 10);
    visiveis.sort((x, y) => quando(x).localeCompare(quando(y)));
  }
  // Cadência de hoje: do passo mais atrasado ao menos.
  if (destaque === "cadencia" && !preferencias.ordenacao?.length) {
    const atraso = (l: Linha) => {
      const passo = l.participacao ? cadenciaDeHoje.porLead.get(l.participacao.lead_id) : undefined;
      return passo ? atrasoEmDias(passo.vence_em, hojeLocal) : -Infinity;
    };
    visiveis.sort((x, y) => atraso(y) - atraso(x));
  }
  // A meta do dia é a mesma da sessão de prospecção: a pessoa define quantos leads por vez.
  const metaDoDia = configDaProspeccao.quantidade;
  if (destaque === "cadencia" && metaDoDia > 0 && visiveis.length > metaDoDia) {
    visiveis.length = metaDoDia;
  }
  const doDiaNaCadencia = alvos.filter((l) => {
    const passo = l.participacao ? cadenciaDeHoje.porLead.get(l.participacao.lead_id) : undefined;
    return passo ? venceAteHoje(passo.vence_em, hojeLocal) : false;
  }).length;
  const filaDaCadencia = metaDoDia > 0 ? Math.min(doDiaNaCadencia, metaDoDia) : doDiaNaCadencia;
  const filaDosProximos5 = alvos.filter(
    (l) =>
      l.participacao?.status === "open" &&
      noPeriodoDosProximosPassos(l.participacao.proxima_acao_em),
  ).length;
  const filaDoDia = alvos.filter((l) => l.participacao && prioridadeDoLead(l) !== null).length;

  const resultado = aplicarConsulta(visiveis, campos, preferencias, {
    hoje: new Date(agora).toISOString().slice(0, 10),
    eu,
  });
  const grupos = resultado.grupos?.map((g) => {
    const campo = campos.find((c) => c.id === preferencias.agrupar);
    const rotulo =
      g.chave === ""
        ? t("Sem valor")
        : (campo?.opcoes?.find((o) => o.id === g.chave)?.rotulo ??
          campo?.rotuloDoValor?.(g.chave) ??
          g.rotulo);
    return { chave: g.chave || "__vazio", titulo: <strong>{rotulo}</strong>, linhas: g.linhas };
  });

  const totalPago = alvos.reduce((s2, l) => s2 + valoresDoLead(l).pago, 0);
  const totalAReceber = alvos.reduce((s2, l) => s2 + valoresDoLead(l).aReceber, 0);
  const totalInteresse = alvos.reduce((s2, l) => s2 + valoresDoLead(l).interesse, 0);
  const totalEmAberto = totalAReceber + totalInteresse;
  const previsaoPonderada = alvos.reduce((soma, l) => {
    const abertas = (l.participacao ? [l.participacao] : l.participacoes).filter(
      (p) => p.status === "open",
    );
    return (
      soma +
      abertas.reduce((s2, p) => {
        const prob = etapasPorId.get(p.etapa_id)?.win_probability ?? 0;
        return s2 + ((p.valor_cents ?? 0) * prob) / 100;
      }, 0)
    );
  }, 0);
  const numeros: Array<{
    id: "todos" | "ponderada" | NonNullable<typeof destaque>;
    rotulo: string;
    valor: string;
    detalhe?: string;
  }> = [
    { id: "todos", rotulo: t("Total de leads"), valor: String(alvos.length) },
    {
      id: "faturamento",
      rotulo: t("Faturamento recebido"),
      valor: moeda(totalPago),
      detalhe: t("Soma do LTV atual (valor pago)"),
    },
    {
      id: "abertos",
      rotulo: t("Valor em aberto"),
      valor: moeda(totalEmAberto),
      detalhe: `${moeda(totalAReceber)} ${t("previsto")} · ${moeda(totalInteresse)} ${t("em interesse")}`,
    },
    {
      id: "compraram",
      rotulo: t("Taxa de conversão"),
      valor: `${taxa}%`,
      detalhe:
        leadsComVenda === 1
          ? t("1 cliente comprou")
          : `${leadsComVenda} ${t("clientes compraram")}`,
    },
    { id: "vendas", rotulo: t("Vendas"), valor: String(totalDeVendas) },
    { id: "mql", rotulo: t("MQL"), valor: String(alvos.filter((l) => l.is_mql).length) },
    { id: "semcontato", rotulo: t("Sem contato (+7d)"), valor: String(semContato) },
    {
      id: "sempasso",
      rotulo: t("Sem próxima ação"),
      valor: String(
        alvos.filter((l) =>
          (l.participacao ? [l.participacao] : l.participacoes).some(
            (p) => p.status === "open" && !p.proxima_acao.trim() && !p.proxima_acao_em,
          ),
        ).length,
      ),
      detalhe: t("Oportunidade aberta sem próximo passo"),
    },
    {
      id: "ponderada",
      rotulo: t("Previsão ponderada"),
      valor: moeda(previsaoPonderada),
      detalhe: t("Valor aberto × probabilidade da etapa"),
    },
  ];

  // Aba Clientes: os números são da BASE de clientes (o resto é da aba Oportunidades).
  const numerosDaBase = numeros.filter((n) =>
    ["todos", "mql", "faturamento", "abertos", "compraram"].includes(n.id),
  );
  // Essencial: os quatro números de um pequeno negócio.
  const numerosDoEssencial: typeof numeros = [
    { id: "todos", rotulo: t("Clientes"), valor: String(alvos.length) },
    {
      id: "vieram",
      rotulo: t("Vieram este mês"),
      valor: String(alvos.filter(veioEsteMes).length),
    },
    {
      id: "sumidos",
      rotulo: t("Sem voltar"),
      valor: String(alvos.filter(estaSumido).length),
      detalhe: `${t("Há mais de")} ${diasParaSumido} ${t("dias")}`,
    },
    { id: "devendo", rotulo: t("Falta receber"), valor: moeda(totalAReceber) },
  ];
  // Aba Oportunidades: os quatro números do topo.
  const numerosDeOportunidades: typeof numeros = simples
    ? numerosDoEssencial
    : [
        {
          id: "todos",
          rotulo: ehUnica ? t("Total de clientes") : t("Total de oportunidades"),
          valor: String(alvos.length),
        },
        {
          id: "abertas",
          rotulo: ehUnica ? t("Em negociação") : t("Oportunidades abertas"),
          valor: String(alvos.filter(emAbertoDeVerdade).length),
          detalhe: t("Fora de Comprou, Não comprou e Desqualificado"),
        },
        {
          id: "abertos",
          rotulo: t("Valor em aberto"),
          valor: moeda(totalEmAberto),
          detalhe: `${moeda(totalAReceber)} ${t("previsto")} · ${moeda(totalInteresse)} ${t("em interesse")}`,
        },
        {
          id: "semcontato",
          rotulo: t("Leads sem contato (+3 dias)"),
          valor: String(semContato),
        },
      ];

  // As etapas do funil como filtro: funis com as mesmas etapas dividem um desenho.
  const funisDasEtapas = funilAtual
    ? [{ id: funilAtual.id, nome: funilAtual.name }]
    : funisNaOrdem.filter((f) => !arquivados.has(f.id)).map((f) => ({ id: f.id, nome: f.nome }));
  const gruposDeEtapas: GrupoDeEtapas[] = (() => {
    const mapa = new Map<string, { funis: string[]; etapas: EtapaDoQuadro[] }>();
    for (const f of funisDasEtapas) {
      const es = (dados?.etapas ?? [])
        .filter((e) => e.pipeline_id === f.id)
        .sort((a, b) => a.position - b.position);
      if (es.length === 0) continue;
      const assinatura = es.map((e) => e.name.trim().toLowerCase()).join("|");
      let g = mapa.get(assinatura);
      if (!g) {
        g = {
          funis: [],
          etapas: es.map((e, i) => ({
            chave: String(i),
            nome: e.name,
            cor: corDaEtapa(e),
            n: 0,
            ids: [],
            porFunil: {},
          })),
        };
        mapa.set(assinatura, g);
      }
      g.funis.push(f.nome);
      es.forEach((e, i) => {
        g!.etapas[i]!.ids.push(e.id);
        g!.etapas[i]!.porFunil![f.id] = e.id;
      });
    }
    return [...mapa.entries()].map(([chave, g]) => ({
      chave,
      funis: g.funis,
      etapas: g.etapas.map((e) => ({
        ...e,
        n: alvos.filter((l) => e.ids.includes(l.participacao?.etapa_id ?? "")).length,
      })),
    }));
  })();
  const gruposDoQuadro: GrupoDoQuadro[] = gruposDeEtapas.map((g) => ({
    chave: g.chave,
    titulo: funilAtual ? null : g.funis.join(" · "),
    colunas: g.etapas.map((e) => ({
      chave: e.chave,
      nome: e.nome,
      cor: e.cor,
      porFunil: e.porFunil ?? {},
    })),
  }));
  const ehQuadroDeOportunidades = comNegocio && vista === "quadro";
  const ordemDaBase = ["todos", "mql", "faturamento", "abertos", "compraram"];
  numerosDaBase.sort((x, y) => ordemDaBase.indexOf(x.id) - ordemDaBase.indexOf(y.id));
  const contagemDoCiclo = CICLOS_DE_VIDA.map((c) => ({
    ciclo: c,
    n: linhas.filter((l) => l.ciclo_de_vida === c).length,
  }));

  const modelos = simples
    ? []
    : ehUnica
      ? MODELOS_DA_LISTA_UNICA
      : ehOportunidades
        ? MODELOS_DAS_OPORTUNIDADES
        : MODELOS_DOS_CLIENTES;
  const abasPorId = new Map([
    [ID_DA_PADRAO, { id: ID_DA_PADRAO, nome: nomeDaPadrao, tipo: tipoDaPadrao }],
    ...visoes.map((v) => [v.id, { id: v.id, nome: v.name, tipo: v.type }] as const),
  ]);
  const abas = ordemDasAbas.flatMap((a) => {
    const aba = abasPorId.get(a.id);
    return aba ? [aba] : [];
  });

  /** Lista única: os outros negócios da pessoa, embaixo da linha dela (o "+1" aberto). */
  const outrosNegocios = (l: Linha): LinhaFilha[] | null => {
    if (!desdobradas.has(l.chave)) return null;
    return negociosEmOrdem(l.participacoes)
      .filter((p) => p.lead_id !== l.participacao?.lead_id)
      .map((p) => {
        const filha: Linha = {
          ...l,
          participacao: p,
          chave: p.lead_id,
          // O pago e o previsto da linha de baixo são os do negócio dela.
          vendas_ativas: l.vendas_ativas.filter((v) => v.lead_id === p.lead_id),
        };
        const etapa = etapasPorId.get(p.etapa_id);
        const abrir = () => abrirFicha(l, p.lead_id);
        return {
          id: p.lead_id,
          aoClicar: abrir,
          celulas: {
            nome: (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  abrir();
                }}
                className="block w-full truncate py-1.5 pr-2 pl-6 text-left text-sm text-muted-foreground hover:underline"
              >
                ↳ {p.titulo || funisPorId.get(p.funil_id)?.name || t("Negócio")}
              </button>
            ),
            etapa: (
              <span className="block px-2">
                <Etiqueta ponto cor={corDaEtapa(etapa)}>
                  {etapa?.name ?? "—"}
                </Etiqueta>
              </span>
            ),
            ...Object.fromEntries(
              [
                "op-valor",
                "op-titulo",
                "comentarios",
                "produtos",
                "tentativas",
                "radar",
                "pago",
                "previsto",
              ].map((id) => [id, colunas.find((c) => c.id === id)?.celula(filha)]),
            ),
            funis: (
              <span className="block truncate px-2 text-sm">
                {funisPorId.get(p.funil_id)?.name ?? "—"}
              </span>
            ),
            "proxima-acao": (
              <span className="block truncate px-2 text-sm">{p.proxima_acao || "—"}</span>
            ),
            "proxima-acao-em": (
              <span className="block px-2 text-sm">{dia(p.proxima_acao_em) || "—"}</span>
            ),
            campanha: (
              <span className="block truncate px-2 text-sm">
                {(p.campanha_id ? campanhasPorId.get(p.campanha_id) : null) ??
                  funisPorId.get(p.funil_id)?.name ??
                  "—"}
              </span>
            ),
            responsavel: (
              <span className="block truncate px-2 text-sm">
                {nomeDoMembro(p.responsavel_id) ?? "—"}
              </span>
            ),
          },
        };
      });
  };

  /** As oportunidades abertas da lista atual (filtros e ordem), para o modo prospecção. */
  const itensDaProspeccao: LeadDaProspeccao[] = resultado.linhas.flatMap((l) => {
    const p = l.participacao;
    if (!p || p.status !== "open") return [];
    const insta = typeof l.campos.link_instagram === "string" ? l.campos.link_instagram : null;
    return [
      {
        chave: l.chave,
        leadId: p.lead_id,
        contactId: l.contact_id,
        funilId: p.funil_id,
        funilNome: funisPorId.get(p.funil_id)?.name ?? "",
        etapaId: p.etapa_id,
        campanhaId: p.campanha_id,
        conversaId: l.conversa_id,
        nome: l.nome,
        titulo: p.titulo || l.nome,
        telefone: l.telefone,
        email: l.email,
        instagram: insta,
        produto: p.produtos,
        campanha: p.campanha_id ? (campanhasPorId.get(p.campanha_id) ?? "") : "",
        responsavel: nomeDoMembro(p.responsavel_id) ?? "",
        comentarios: p.comentarios,
        proximaAcao: p.proxima_acao,
        proximaAcaoEm: p.proxima_acao_em,
        tentativas: p.tentativas,
        ultimaTentativa: p.ultima_tentativa,
      },
    ];
  });

  /** O lead continua na sessão mesmo depois de sair da lista filtrada. */
  const linhaDaSessao = (leadId: string) =>
    [resultado.linhas, linhas]
      .map((ls) => ls.find((x) => x.participacao?.lead_id === leadId))
      .find(Boolean);

  // A sessão pode ter um número fixo de leads (configuração); 0 = a lista toda.
  const itensDaSessao =
    configDaProspeccao.quantidade > 0
      ? itensDaProspeccao.slice(0, configDaProspeccao.quantidade)
      : itensDaProspeccao;

  /** As oportunidades selecionadas, na ordem em que aparecem na lista. */
  const selecionadasNaOrdem = resultado.linhas.filter(
    (l) => selecionadas.has(l.chave) && l.participacao,
  );
  async function aplicarComentarios(texto: string, modo: "mesmo" | "linhas" | "acrescentar") {
    const linhasDoTexto = texto.split(/\r?\n/).filter((x) => x.trim() !== "");
    const itens = selecionadasNaOrdem.map((l, i) => {
      const atual = l.participacao!.comentarios;
      const novo =
        modo === "linhas"
          ? (linhasDoTexto[i] ?? "")
          : modo === "acrescentar"
            ? [atual, texto.trim()].filter(Boolean).join("\n")
            : texto.trim();
      return { lead_id: l.participacao!.lead_id, comentarios: novo };
    });
    try {
      await apiClient.post("/api/v1/leads/comentarios-em-lote", { itens });
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      showApiError(e);
    }
  }
  // Ctrl+V com oportunidades selecionadas (e sem estar digitando): cola nos comentários, como na
  // planilha. Várias linhas na quantidade certa vão uma para cada oportunidade.
  useEffect(() => {
    if (!comNegocio || simples || !podeEditar) return;
    const aoColar = (e: ClipboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (
        alvo &&
        (alvo.closest("input, textarea, select, [contenteditable='true'], [role='dialog']") ||
          alvo.isContentEditable)
      ) {
        return;
      }
      const texto = e.clipboardData?.getData("text/plain") ?? "";
      if (texto.trim() === "" || selecionadas.size === 0) return;
      e.preventDefault();
      setComentariosEmMassa(texto);
    };
    document.addEventListener("paste", aoColar);
    return () => document.removeEventListener("paste", aoColar);
  }, [comNegocio, simples, podeEditar, selecionadas]);

  /** Excluir só a oportunidade (o cliente fica). Com pagamento recebido o servidor recusa. */
  async function excluirOportunidades() {
    const alvos = selecionadasNaOrdem;
    if (alvos.length === 0) return;
    const aviso =
      alvos.length === 1
        ? t("Excluir esta oportunidade? O cliente continua cadastrado.")
        : t(
            "Excluir as {n} oportunidades selecionadas? Os clientes continuam cadastrados.",
          ).replace("{n}", String(alvos.length));
    if (!window.confirm(aviso)) return;
    let recusadas = 0;
    for (const l of alvos) {
      try {
        await apiClient.delete(`/api/v1/vendas/${l.participacao!.lead_id}`);
      } catch {
        recusadas += 1;
      }
    }
    await queryClient.invalidateQueries({ queryKey: ["clientes"] });
    await queryClient.invalidateQueries({ queryKey: ["vendas"] });
    setSelecionadas(new Set());
    if (recusadas > 0) {
      window.alert(
        `${recusadas} ${t("oportunidade(s) não foram excluídas: já receberam pagamento. Cancele-as em vez de apagar.")}`,
      );
    }
  }

  function salvarFunis(
    mudar: (
      atual: NonNullable<PreferenciasDaTabela["funis"]>,
    ) => NonNullable<PreferenciasDaTabela["funis"]>,
  ) {
    barra.atualizar((p) => ({ ...p, funis: mudar(p.funis ?? {}) }));
  }

  // A ficha acompanha a lista: some se o cliente for excluído, atualiza se um dado dele mudar.
  // `?lead=` (notificação, aviso, link colado): abre a ficha do cliente naquele negócio.
  const leadDoLink = parametros.get("lead");
  const clienteDoLink =
    ehUnica && leadDoLink
      ? dados?.clientes.find((c) => c.participacoes.some((x) => x.lead_id === leadDoLink))
      : undefined;
  // `?cliente=` (Início, Inbox, Agenda): a ficha simples, mesmo de quem não está nesta lista.
  const contatoDoLink = simples ? parametros.get("cliente") : null;
  const fichaDaTela =
    ficha ??
    (contatoDoLink
      ? { contactId: contatoDoLink, negocioId: null, aba: "atendimento" as const }
      : null) ??
    (clienteDoLink
      ? { contactId: clienteDoLink.contact_id, negocioId: leadDoLink, aba: "atendimento" as const }
      : null);
  /** Fora da lista (ou sem lista única): o pop-up do negócio, depois que a lista chegou. */
  const abrirSoONegocio =
    leadDoLink && !simples && !fichaDaTela && !consulta.isFetching && !vendaAberta
      ? leadDoLink
      : null;
  function fecharFicha() {
    setFicha(null);
    setAbaSimples("atendimento");
    if (!leadDoLink && !contatoDoLink) return;
    const p = new URLSearchParams(parametros.toString());
    p.delete("lead");
    p.delete("cliente");
    const qs = p.toString();
    router.replace(qs ? `${caminho}?${qs}` : caminho, { scroll: false });
  }
  // A fila é a de quando a ficha abriu: mudar o status tira o lead do filtro, mas não perde o lugar.
  const naLista = new Set(dados?.clientes.map((c) => c.contact_id));
  const fila = fichaDaTela
    ? (ficha?.fila ?? filaDaTela()).filter((x) => naLista.has(x.contactId))
    : [];
  const lugarNaFila = fichaDaTela
    ? Math.max(
        fila.findIndex(
          (x) => x.contactId === fichaDaTela.contactId && x.negocioId === fichaDaTela.negocioId,
        ),
        fila.findIndex((x) => x.contactId === fichaDaTela.contactId),
      )
    : -1;
  const fichaDoCliente = fichaDaTela
    ? (dados?.clientes.find((c) => c.contact_id === fichaDaTela.contactId) ?? null)
    : null;

  // Com o olho fechado, o filtro que mora num painel escondido continua à vista numa linha só.
  const filtroEscondido = paineis.visiveis
    ? null
    : comNegocio
      ? [
          idsEscolhidos.length > 0
            ? funisNaOrdem
                .filter((f) => idsEscolhidos.includes(f.id))
                .map((f) => f.nome)
                .join(", ")
            : null,
          etapasFiltro ? "etapas escolhidas" : null,
        ]
          .filter(Boolean)
          .join(" · ") || null
      : cicloFiltro
        ? ROTULO_PLURAL_DO_CICLO[cicloFiltro]
        : null;

  return (
    <div className="flex min-w-0 flex-col gap-3 p-4 sm:p-6">
      {/* No celular, Oportunidades e Clientes não repetem o título (a aba já diz onde você está); os botões vão para a linha de ações. */}
      <header className="flex flex-wrap items-start justify-between gap-3 max-sm:hidden">
        {/* No Essencial a aba já diz onde se está: o título fica só para o leitor de tela. */}
        <div className={simples ? "sr-only" : undefined}>
          <h1 className="text-2xl font-semibold tracking-tight">
            {ehOportunidades ? t("Oportunidades") : t("Clientes")}
          </h1>
          {paineis.visiveis ? (
            <p className="text-sm text-muted-foreground">
              {ehOportunidades
                ? t("Os negócios de cada funil, em quadro ou lista.")
                : ehUnica
                  ? t("Uma linha por cliente, já com a etapa e a próxima ação dele.")
                  : t("Todos os seus leads, em cada funil, num só lugar.")}
            </p>
          ) : null}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <OlhoDosPaineis visiveis={paineis.visiveis} aoAlternar={paineis.alternar} />
          {dados?.pode_editar ? (
            ehOportunidades ? (
              <button
                type="button"
                onClick={() => setNovaOportunidade(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:bg-secondary"
              >
                <Plus size={14} weight="bold" aria-hidden />
                {t("Nova oportunidade")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setNovoLeadAberto(true)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:bg-secondary",
                    simples &&
                      "order-last border-primary bg-primary text-primary-foreground hover:bg-primary/90",
                  )}
                >
                  <Plus size={14} weight="bold" aria-hidden />
                  {ehUnica ? t("Novo cliente") : t("Novo lead")}
                </button>
                {recursos.importar ? (
                  <button
                    type="button"
                    onClick={() => router.push("/app/clientes/importar")}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:bg-secondary"
                  >
                    <UploadSimple size={14} weight="bold" aria-hidden />
                    {ehUnica ? t("Importar clientes") : t("Importar leads")}
                  </button>
                ) : null}
              </>
            )
          ) : null}
        </div>
      </header>

      {simples ? (
        <NovoCliente
          aberto={novoLeadAberto}
          aoFechar={() => setNovoLeadAberto(false)}
          aoCriar={(c) => {
            setNovoLeadAberto(false);
            setFicha({ contactId: c.id, negocioId: null, aba: "atendimento" });
          }}
        />
      ) : novoLeadAberto ? (
        <NovoLeadDoCRM
          aberto
          aoFechar={() => setNovoLeadAberto(false)}
          funis={dados?.funis ?? []}
          etapas={dados?.etapas ?? []}
          funilInicial={funilValido && funilEscolhido !== TODOS ? funilEscolhido : null}
        />
      ) : null}

      {paineis.visiveis ? (
        <section
          aria-label={t("Resumo")}
          className={`grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border bg-border sm:grid-cols-3 ${
            comNegocio ? "xl:grid-cols-4" : "xl:grid-cols-5"
          } max-sm:flex max-sm:[scrollbar-width:none] max-sm:gap-2 max-sm:overflow-x-auto max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:[&::-webkit-scrollbar]:hidden`}
        >
          {(comNegocio ? numerosDeOportunidades : numerosDaBase).map((n) => {
            const clicavel = n.id !== "todos" && n.id !== "ponderada";
            const ativo = clicavel && destaque === n.id;
            return (
              <button
                key={n.id}
                type="button"
                disabled={!clicavel && destaque === null}
                aria-pressed={ativo}
                title={
                  clicavel
                    ? t("Clique para ver quem compõe este número")
                    : simples
                      ? t("Mostrar todos os clientes")
                      : t("Mostrar todos os leads")
                }
                onClick={() =>
                  setDestaque(
                    n.id === "todos" || n.id === "ponderada" || destaque === n.id ? null : n.id,
                  )
                }
                className={`bg-card px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${
                  ativo ? "ring-2 ring-primary ring-inset" : ""
                } max-sm:min-w-36 max-sm:shrink-0 max-sm:rounded-xl max-sm:border max-sm:px-3 max-sm:py-2`}
              >
                <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {n.rotulo}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  <NumeroQueCabe>{n.valor}</NumeroQueCabe>
                </p>
                {n.detalhe ? (
                  <p className="text-[11px] text-muted-foreground max-sm:hidden">{n.detalhe}</p>
                ) : null}
              </button>
            );
          })}
        </section>
      ) : null}

      {comNegocio ? (
        <div className="flex items-center gap-2 max-sm:[scrollbar-width:none] max-sm:overflow-x-auto sm:flex-wrap max-sm:[&::-webkit-scrollbar]:hidden">
          <OlhoDosPaineis
            visiveis={paineis.visiveis}
            aoAlternar={paineis.alternar}
            className="sm:hidden"
          />
          {dados?.pode_editar ? (
            <button
              type="button"
              onClick={() => (ehUnica ? setNovoLeadAberto(true) : setNovaOportunidade(true))}
              aria-label={ehUnica ? t("Novo cliente") : t("Nova oportunidade")}
              title={ehUnica ? t("Novo cliente") : t("Nova oportunidade")}
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card hover:bg-secondary sm:hidden",
                simples &&
                  "h-11 w-auto flex-1 gap-1.5 rounded-xl border-primary bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90",
              )}
            >
              <Plus size={16} weight="bold" aria-hidden />
              {simples ? t("Novo cliente") : null}
            </button>
          ) : null}
          {simples ? null : (
            <>
              <button
                type="button"
                aria-pressed={destaque === "ligarhoje"}
                title={t("Próxima ação vencida ou de hoje, e sem resposta há mais de 24h")}
                onClick={() => setDestaque(destaque === "ligarhoje" ? null : "ligarhoje")}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary ${
                  destaque === "ligarhoje" ? "border-primary bg-primary/10" : "bg-card"
                }`}
              >
                <Phone size={14} aria-hidden />
                {t("Ligar hoje")}
                <span className="rounded-full bg-secondary px-1.5 text-xs tabular-nums">
                  {filaDoDia}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={destaque === "proximos5"}
                title={t("Leads com o próximo passo marcado de hoje até daqui a 4 dias")}
                onClick={() => setDestaque(destaque === "proximos5" ? null : "proximos5")}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary ${
                  destaque === "proximos5" ? "border-primary bg-primary/10" : "bg-card"
                }`}
              >
                <CalendarBlank size={14} aria-hidden />
                {t("Próximos 5 dias")}
                <span className="rounded-full bg-secondary px-1.5 text-xs tabular-nums">
                  {filaDosProximos5}
                </span>
              </button>
              {cadenciaDeHoje.passos.length > 0 ? (
                <button
                  type="button"
                  aria-pressed={destaque === "cadencia"}
                  title={t("Leads cujo passo da cadência vence hoje ou já venceu")}
                  onClick={() => setDestaque(destaque === "cadencia" ? null : "cadencia")}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary ${
                    destaque === "cadencia" ? "border-primary bg-primary/10" : "bg-card"
                  }`}
                >
                  <Phone size={14} aria-hidden />
                  {t("Cadência de hoje")}
                  <span className="rounded-full bg-secondary px-1.5 text-xs tabular-nums">
                    {filaDaCadencia}
                  </span>
                </button>
              ) : null}
              {recursos.prospeccao ? (
                <>
                  <button
                    type="button"
                    onClick={() => setProspectando(true)}
                    title={t("Trabalha a lista que está filtrada, um lead de cada vez")}
                    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border bg-card px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary"
                  >
                    <Phone size={14} aria-hidden />
                    <span className="max-sm:hidden">{t("Modo prospecção")}</span>
                    <span className="sm:hidden">{t("Prospecção")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigProspeccao(true)}
                    aria-label={t("Configurar a prospecção")}
                    title={t("Configurar a prospecção")}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card transition-colors hover:bg-secondary"
                  >
                    <Gear size={16} aria-hidden />
                  </button>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {comNegocio ? null : (
        <div className="flex items-center gap-2 sm:hidden">
          <OlhoDosPaineis visiveis={paineis.visiveis} aoAlternar={paineis.alternar} />
          {dados?.pode_editar ? (
            <button
              type="button"
              onClick={() => setNovoLeadAberto(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium hover:bg-secondary"
            >
              <Plus size={14} weight="bold" aria-hidden />
              {t("Novo lead")}
            </button>
          ) : null}
          {dados?.pode_editar && recursos.importar ? (
            <button
              type="button"
              onClick={() => router.push("/app/clientes/importar")}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium hover:bg-secondary"
            >
              <UploadSimple size={14} weight="bold" aria-hidden />
              {t("Importar")}
            </button>
          ) : null}
        </div>
      )}

      {filtroEscondido ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span>
            Mostrando só <strong>{filtroEscondido}</strong>
          </span>
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => {
              if (!comNegocio) return setCicloFiltro(null);
              setEtapasFiltro(null);
              ir({ funil: TODOS });
            }}
          >
            {t("Mostrar todos")}
          </button>
        </p>
      ) : null}

      {comNegocio || !paineis.visiveis ? null : (
        <section
          aria-label={t("Ciclo de vida")}
          className="rounded-[22px] border bg-card px-4 py-3 max-sm:px-3 max-sm:py-2"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {t("Ciclo de vida")}
            </p>
            {cicloFiltro ? (
              <button
                type="button"
                onClick={() => setCicloFiltro(null)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("Mostrar todos")}
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground max-sm:hidden">
                {t("Clique numa etapa para filtrar a lista")}
              </span>
            )}
          </div>
          <ol className="flex w-full items-stretch overflow-x-auto pb-1">
            {contagemDoCiclo.map(({ ciclo, n }, i) => {
              const cor = BASE_DA_COR[COR_DO_CICLO[ciclo]];
              const ativo = cicloFiltro === ciclo;
              const apagado = cicloFiltro !== null && !ativo;
              return (
                <li
                  key={ciclo}
                  className="min-w-[8.5rem] flex-1 max-sm:min-w-[7rem]"
                  style={{ marginLeft: i === 0 ? 0 : -10 }}
                >
                  <button
                    type="button"
                    aria-pressed={ativo}
                    title={t("Filtrar a lista por esta etapa")}
                    onClick={() => setCicloFiltro(ativo ? null : ciclo)}
                    className="relative flex h-16 w-full flex-col justify-center text-left transition-opacity hover:opacity-90 max-sm:h-12"
                    style={{
                      // A seta que encaixa na próxima etapa: ponta à direita, recorte à esquerda.
                      clipPath:
                        i === 0
                          ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)"
                          : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)",
                      backgroundColor: `color-mix(in srgb, ${cor} ${ativo ? 38 : 20}%, transparent)`,
                      opacity: apagado ? 0.5 : 1,
                      paddingLeft: i === 0 ? 14 : 24,
                      paddingRight: 18,
                    }}
                  >
                    <span className="truncate text-[11px] font-semibold tracking-wide uppercase">
                      {t(ROTULO_PLURAL_DO_CICLO[ciclo])}
                    </span>
                    <span className="text-xl leading-tight font-semibold tabular-nums max-sm:text-base">
                      {n}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {confirmandoAcao ? (
        <ConfirmarDataDaProximaAcao
          texto={confirmandoAcao.texto}
          dataAtual={confirmandoAcao.dataAtual}
          aoCancelar={() => setConfirmandoAcao(null)}
          aoConfirmar={(data) => {
            const c = confirmandoAcao;
            setConfirmandoAcao(null);
            const leadId = c.leadId;
            if (!leadId) {
              const l = linhas.find((x) => x.contact_id === c.contactId);
              if (!l) return;
              void comNegocioNovo(l, (id) =>
                apiClient.put(`/api/v1/leads/${id}/proxima-acao`, {
                  proxima_acao: c.texto,
                  proxima_acao_em: data,
                }),
              );
              return;
            }
            otimistaNegocio(c.contactId, leadId, (x) => ({
              ...x,
              proxima_acao: c.texto,
              proxima_acao_em: data,
            }));
            void executar(() =>
              apiClient.put(`/api/v1/leads/${leadId}/proxima-acao`, {
                proxima_acao: c.texto,
                proxima_acao_em: data,
              }),
            );
          }}
        />
      ) : null}

      {configProspeccao ? (
        <ConfigDaProspeccaoDialog
          config={configDaProspeccao}
          campanhaIds={[
            ...new Set(
              alvos.map((l) => l.participacao?.campanha_id).filter((x): x is string => Boolean(x)),
            ),
          ]}
          nomeDaCampanha={(id) => campanhasPorId.get(id) ?? ""}
          etapas={(dados?.etapas ?? []).filter(etapaEmAndamento)}
          aoSalvar={(c) => {
            setConfigDaProspeccao(c);
            salvarConfigDaProspeccao(c);
          }}
          aoFechar={() => setConfigProspeccao(false)}
        />
      ) : null}

      {prospectando ? (
        <ModoProspeccao
          itens={itensDaSessao}
          config={configDaProspeccao}
          passosDeCadencia={cadenciaDeHoje.porLead}
          etapasDe={(funilId) => etapasDoFunil(funilId)}
          aoMoverEtapa={(item, etapaId) => {
            const linha = linhaDaSessao(item.leadId);
            if (linha?.participacao) escolherEtapa(linha, linha.participacao, etapaId);
          }}
          aoFechar={() => setProspectando(false)}
          aoPerder={(i) => {
            setProspectando(false);
            setPerdendo({ leadId: i.leadId, funilId: i.funilId });
          }}
          fichaUnica={ehUnica}
          aoAbrirOportunidade={(i) => {
            const linha = linhaDaSessao(i.leadId);
            setProspectando(false);
            if (linha) void abrirVenda(linha, i.leadId);
          }}
        />
      ) : null}

      {comentariosEmMassa !== null && selecionadasNaOrdem.length > 0 ? (
        <ComentariosEmMassaDialog
          quantidade={selecionadasNaOrdem.length}
          textoInicial={comentariosEmMassa}
          aoFechar={() => setComentariosEmMassa(null)}
          aoAplicar={aplicarComentarios}
        />
      ) : null}

      {acaoDoContato ? (
        <RegistrarAcaoEmMassaDialog
          aberto
          contatoIds={[acaoDoContato]}
          aoFechar={() => setAcaoDoContato(null)}
          aoConcluir={() => void queryClient.invalidateQueries({ queryKey: ["clientes"] })}
        />
      ) : null}

      {abrirSoONegocio ? (
        <AbrirOportunidade leadId={abrirSoONegocio} aoFechar={fecharFicha} />
      ) : null}

      {simples && fichaDaTela ? (
        <FichaSimples
          key={fichaDaTela.contactId}
          contactId={fichaDaTela.contactId}
          abaInicial={abaSimples}
          sugestoesDeTags={todasAsTags}
          navegacao={
            lugarNaFila >= 0 && fila.length > 1
              ? {
                  posicao: lugarNaFila + 1,
                  total: fila.length,
                  aoIr: (passo, aba) => {
                    const destino = fila[lugarNaFila + passo];
                    if (!destino) return;
                    setAbaSimples(aba);
                    setFicha({ ...destino, aba: "atendimento", fila });
                  },
                }
              : undefined
          }
          aoFechar={fecharFicha}
        />
      ) : fichaDoCliente && fichaDaTela ? (
        <FichaUnica
          key={`${fichaDaTela.contactId}:${fichaDaTela.negocioId ?? ""}`}
          navegacao={
            lugarNaFila >= 0 && fila.length > 1
              ? {
                  posicao: lugarNaFila + 1,
                  total: fila.length,
                  aoIr: (passo, aba) => {
                    const destino = fila[lugarNaFila + passo];
                    if (destino) setFicha({ ...destino, aba, fila });
                  },
                }
              : undefined
          }
          resultadosDaLigacao={resultadosDaLigacao}
          etapasDoFunil={etapasDoFunil}
          cliente={fichaDoCliente}
          negocioInicial={fichaDaTela.negocioId}
          abaInicial={fichaDaTela.aba}
          radarDe={(leadId) => {
            const balde = radarPorLead ? (radarPorLead.get(leadId) ?? "em_dia") : null;
            return balde ? { rotulo: ROTULO_DO_RADAR[balde], cor: COR_DO_RADAR[balde] } : null;
          }}
          cadenciaDe={(leadId) => {
            const c = cadenciaAtiva.porLead.get(leadId);
            return c ? rotuloDaCadencia(c) : null;
          }}
          nomeDaCampanha={(id) => (id ? (campanhasPorId.get(id) ?? "") : "")}
          aoFechar={fecharFicha}
        />
      ) : null}

      {vendaAberta ? (
        <DialogoDaVenda
          key={vendaAberta.venda.id}
          venda={vendaAberta.venda}
          contatoInicial={{ contact_id: vendaAberta.venda.contact_id, nome: vendaAberta.nome }}
          clientes={[]}
          aoFechar={() => setVendaAberta(null)}
          aoSalvar={salvarVendaAberta}
          aoApagar={async () => {
            try {
              await apiClient.delete(`/api/v1/vendas/${vendaAberta.venda.id}`);
              await queryClient.invalidateQueries({ queryKey: ["clientes"] });
              await queryClient.invalidateQueries({ queryKey: ["vendas"] });
            } catch (e) {
              showApiError(e);
            }
          }}
        />
      ) : null}

      {cadenciaFiltro ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span>
            {t("Mostrando só quem está em")}{" "}
            <strong>
              {cadenciaFiltro === "ativa"
                ? t("cadência")
                : `${t("cadência")} · ${t("passo")} ${cadenciaFiltro}`}
            </strong>{" "}
            · {visiveis.length}{" "}
            {simples
              ? visiveis.length === 1
                ? t("cliente")
                : t("clientes")
              : visiveis.length === 1
                ? t("lead")
                : t("leads")}
          </span>
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => {
              const p = new URLSearchParams(parametros.toString());
              p.delete("cadencia");
              const qs = p.toString();
              router.replace(qs ? `${caminho}?${qs}` : caminho, { scroll: false });
            }}
          >
            {t("Limpar")}
          </button>
        </p>
      ) : null}

      {destaque ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span>
            {t("Mostrando só quem compõe")}{" "}
            <strong>
              {destaque === "ligarhoje"
                ? t("Ligar hoje")
                : destaque === "proximos5"
                  ? t("Próximos 5 dias")
                  : destaque === "cadencia"
                    ? t("Cadência de hoje")
                    : [...numeros, ...numerosDeOportunidades].find((n) => n.id === destaque)
                        ?.rotulo}
            </strong>{" "}
            · {visiveis.length}{" "}
            {simples
              ? visiveis.length === 1
                ? t("cliente")
                : t("clientes")
              : visiveis.length === 1
                ? t("lead")
                : t("leads")}
          </span>
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => setDestaque(null)}
          >
            {t("Limpar")}
          </button>
        </p>
      ) : null}

      {comNegocio && !simples && paineis.visiveis ? (
        <SeletorDeFunis
          funis={funisNaOrdem}
          arquivados={arquivados}
          filtros={{
            status: barra.preferencias.funis?.status ?? [],
            canais: barra.preferencias.funis?.canais ?? [],
          }}
          aoFiltrar={(f) =>
            salvarFunis((atual) => ({ ...atual, status: f.status, canais: f.canais }))
          }
          escolhidos={idsEscolhidos}
          podeOrganizar
          aoEscolher={(ids) => {
            setEtapasFiltro(null);
            ir({ funil: ids.length === 0 ? TODOS : ids.join(",") });
          }}
          aoReordenar={(ids) => salvarFunis((f) => ({ ...f, ordem: ids }))}
          aoArquivar={(ids, arquivar) =>
            salvarFunis((f) => {
              const atuais = new Set(f.arquivados ?? []);
              for (const id of ids) {
                if (arquivar) atuais.add(id);
                else atuais.delete(id);
              }
              return { ...f, arquivados: [...atuais] };
            })
          }
        />
      ) : null}

      {/* Os desenhos das etapas só aparecem com UM funil escolhido, e abrem em toggle. */}
      {comNegocio && paineis.visiveis && funilAtual ? (
        <QuadroDeEtapas
          grupos={gruposDeEtapas}
          escolhidas={etapasFiltro ? new Set(etapasFiltro) : null}
          aoEscolher={setEtapasFiltro}
          emToggle
        />
      ) : null}

      {novaOportunidade ? (
        <DialogoDaVenda
          venda={null}
          titulo={t("Nova oportunidade")}
          clientes={(dados?.clientes ?? []).map((c) => ({
            contact_id: c.contact_id,
            nome: c.nome,
            telefone: c.telefone,
          }))}
          funis={(dados?.funis ?? []).map((f) => ({ id: f.id, nome: f.name }))}
          funilInicial={funilAtual?.id ?? null}
          aoFechar={() => setNovaOportunidade(false)}
          aoSalvar={async (v: DadosDaVenda) => {
            try {
              const { id: _id, ...corpo } = v;
              await apiClient.post("/api/v1/vendas", corpo);
              await queryClient.invalidateQueries({ queryKey: ["clientes"] });
              await queryClient.invalidateQueries({ queryKey: ["vendas"] });
              return true;
            } catch (e) {
              showApiError(e);
              return false;
            }
          }}
        />
      ) : null}

      {!funilValido && !consulta.isLoading ? (
        <p className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
          {t("Este funil não existe mais.")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <AbasDeVisualizacao
              aoReordenar={reordenarAbasNaTela}
              abas={abas}
              ativaId={ativaId}
              podeEditar={podeEditar}
              tipos={simples ? SO_TABELA : TIPOS_DO_CRM}
              aoEscolher={(id) => ir({ aba: id })}
              aoCriar={(nome, tipo) =>
                void criarVisao({ name: nome, type: tipo, config: preferencias }).then(
                  (v) => v && ir({ aba: v.id }),
                )
              }
              modelos={modelos}
              aoCriarModelo={(id) => {
                const modelo = modelos.find((m) => m.id === id);
                if (!modelo) return;
                // Já existe uma aba com o nome do modelo? Abre essa em vez de duplicar.
                const existente = visoes.find((v) => v.name === modelo.nome);
                if (existente) return ir({ aba: existente.id });
                void criarVisao({
                  name: modelo.nome,
                  type: modelo.tipo,
                  config: modelo.config,
                }).then((v) => v && ir({ aba: v.id }));
              }}
              aoConfigurar={() => setConfigurando(true)}
              direita={
                vista === "quadro" && !comNegocio ? undefined : (
                  <>
                    <BuscaEmLupa
                      valor={busca}
                      aoMudar={setBusca}
                      placeholder={t("Buscar por nome, telefone, e-mail ou tag")}
                    />
                    <BarraDeConsulta
                      salvamento={salvamento}
                      campos={camposDaBarra}
                      consulta={{
                        filtros: preferencias.filtros,
                        ordenacao: preferencias.ordenacao,
                        agrupar: preferencias.agrupar,
                        agruparPor: preferencias.agruparPor,
                        ordemDosGrupos: preferencias.ordemDosGrupos,
                      }}
                      aoMudar={mudarConsulta}
                      painelDeFiltro={{ aberto: filtrando, aoMudar: setFiltrando }}
                    />
                  </>
                )
              }
            />
            {ehOportunidades || simples ? null : (
              <JanelaDoAtivo podeEditar={dados?.pode_gerir === true} />
            )}
          </div>

          {vista === "quadro" && !comNegocio ? (
            <QuadroDoCiclo clientes={resultado.linhas} />
          ) : (
            <>
              {!consulta.isLoading && resultado.linhas.length === 0 ? (
                <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed px-6 py-14 text-center">
                  <p className="text-sm font-medium">
                    {simples
                      ? consulta.isError
                        ? t("Não foi possível carregar os clientes.")
                        : busca.trim() !== "" || preferencias.filtros?.length || destaque
                          ? t("Nenhum cliente combina com a busca e os filtros.")
                          : t("Nenhum cliente ainda. Toque em Novo cliente para começar.")
                      : consulta.isError
                        ? t("Não foi possível carregar os leads.")
                        : busca.trim() !== "" || preferencias.filtros?.length
                          ? t("Nenhum lead combina com a busca e os filtros.")
                          : funilAtual
                            ? t("Nenhum lead neste funil ainda.")
                            : t("Nenhum lead por aqui ainda.")}
                  </p>
                  {!consulta.isError &&
                  funilAtual &&
                  !busca.trim() &&
                  !preferencias.filtros?.length ? (
                    <p className="text-xs text-muted-foreground">
                      {t("Os leads aparecem aqui assim que entrarem no funil.")}
                    </p>
                  ) : null}
                </div>
              ) : ehQuadroDeOportunidades ? (
                <QuadroDeOportunidades
                  grupos={gruposDoQuadro}
                  linhas={resultado.linhas}
                  idDe={(l) => l.chave}
                  etapaDe={(l) => l.participacao?.etapa_id}
                  funilDe={(l) => l.participacao?.funil_id}
                  tituloDe={(l) => l.participacao?.titulo || l.nome}
                  colunas={mostradas.filter((c) => c.id !== "nome" && c.id !== "etapa")}
                  podeEditar={podeEditar}
                  aoMover={(l, etapaId) => {
                    if (l.participacao) escolherEtapa(l, l.participacao, etapaId);
                  }}
                  aoAbrir={(l) => {
                    if (l.participacao) void abrirVenda(l, l.participacao.lead_id);
                  }}
                  totalDe={(itens) => {
                    const soma = itens.reduce(
                      (s2, l) => s2 + (l.participacao?.valor_cents ?? 0),
                      0,
                    );
                    return soma > 0 ? moeda(soma) : null;
                  }}
                />
              ) : (
                <TabelaDoMotor
                  planilha
                  menuDaColuna={menuDaColuna}
                  ordenacao={preferencias.ordenacao}
                  linhas={resultado.linhas}
                  idDe={(l) => l.chave}
                  colunas={mostradas}
                  grupos={grupos}
                  carregando={consulta.isLoading}
                  aoMoverColuna={(movido, alvo) =>
                    atualizar((p) => ({
                      ...p,
                      ordem: moverColuna(
                        resolvidas.filter((c) => !c.fixa).map((c) => c.id),
                        movido,
                        alvo,
                      ),
                    }))
                  }
                  aoRedimensionarColuna={(id, largura) =>
                    atualizar((p) => ({ ...p, larguras: { ...p.larguras, [id]: largura } }))
                  }
                  filhasDe={ehUnica && !simples ? outrosNegocios : undefined}
                  aoReordenar={() => undefined}
                  podeReordenar={false}
                  rotuloDaTabela={simples ? t("Clientes") : t("Leads")}
                  selecionadas={selecionadas}
                  aoSelecionar={(id, { faixa }) =>
                    setSelecionadas((atual) => {
                      const proximo = new Set(atual);
                      const ids = resultado.linhas.map((l) => l.chave);
                      if (faixa && atual.size > 0) {
                        const ultimo = ids.findLastIndex((x) => atual.has(x));
                        const alvo = ids.indexOf(id);
                        if (ultimo >= 0 && alvo >= 0) {
                          const [de, ate] = ultimo < alvo ? [ultimo, alvo] : [alvo, ultimo];
                          for (const x of ids.slice(de, ate + 1)) proximo.add(x);
                          return proximo;
                        }
                      }
                      if (proximo.has(id)) proximo.delete(id);
                      else proximo.add(id);
                      return proximo;
                    })
                  }
                  aoSelecionarTodas={(marcar) =>
                    setSelecionadas(
                      marcar ? new Set(resultado.linhas.map((l) => l.chave)) : new Set(),
                    )
                  }
                />
              )}
              {podeEditar && comNegocio && !simples && selecionadasNaOrdem.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setComentariosEmMassa("")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-secondary"
                >
                  {t("Editar comentários")}
                </button>
              ) : null}
              {podeEditar ? (
                <AcoesEmMassaDeClientes
                  contatoIds={[
                    ...new Set(
                      resultado.linhas
                        .filter((l) => selecionadas.has(l.chave))
                        .map((l) => l.contact_id),
                    ),
                  ]}
                  podeGerir={ROLE_RANK[role] >= ROLE_RANK.manager}
                  tagsExistentes={todasAsTags}
                  aoExcluir={ehOportunidades ? () => void excluirOportunidades() : undefined}
                  rotuloExcluir={ehOportunidades ? t("Excluir oportunidade") : undefined}
                  aoLimpar={() => setSelecionadas(new Set())}
                />
              ) : null}
            </>
          )}

          <ConfigurarVisualizacao
            aberto={configurando}
            aoFechar={() => setConfigurando(false)}
            nome={visaoAtiva?.name ?? nomeDaPadrao}
            tipo={visaoAtiva?.type ?? tipoDaPadrao}
            tipos={simples ? SO_TABELA : TIPOS_DO_CRM}
            podeEditar={podeEditar && (visaoAtiva?.editavel ?? true)}
            ehPadrao={false}
            aoArquivar={
              visaoAtiva && visaoAtiva.editavel === false
                ? () => void arquivarVisao(visaoAtiva.id)
                : undefined
            }
            aoRenomear={(nome) =>
              visaoAtiva
                ? void editarVisao(visaoAtiva.id, { name: nome })
                : padrao.atualizar((p) => ({ ...p, nome }))
            }
            aoTrocarTipo={(tipo) =>
              visaoAtiva
                ? void editarVisao(visaoAtiva.id, { type: tipo })
                : padrao.atualizar((p) => ({
                    ...p,
                    visualizacao: tipo === "kanban" ? "kanban" : "tabela",
                  }))
            }
            aoDuplicar={() => {
              const origem = visaoAtiva ?? { name: nomeDaPadrao, type: tipoDaPadrao };
              void criarVisao({
                name: `${t("Cópia de")} ${origem.name}`.slice(0, 60),
                type: origem.type,
                config: preferencias,
              }).then((v) => v && ir({ aba: v.id }));
            }}
            aoMoverAba={moverAba}
            podeMoverAba={{
              esquerda: indiceDaAba > 0,
              direita: indiceDaAba >= 0 && indiceDaAba < ordemDasAbas.length - 1,
            }}
            propriedades={resolvidas.map((c) => ({
              id: c.id,
              titulo: c.titulo,
              icone: c.icone,
              visivel: c.visivel,
              obrigatoria: c.fixa || c.semOcultar,
            }))}
            aoMover={(movido, alvo) =>
              atualizar((p) => ({
                ...p,
                ordem: moverColuna(
                  resolvidas.filter((c) => !c.fixa).map((c) => c.id),
                  movido,
                  alvo,
                ),
              }))
            }
            aoAlternar={(id) => {
              const atual = resolvidas.find((c) => c.id === id);
              if (!atual || atual.fixa || atual.semOcultar) return;
              atualizar((p) => alternarVisibilidade(p, resolvidas, id));
            }}
            aoMostrarTodas={(mostrar) =>
              atualizar((p) => ({
                ...p,
                visiveis: Object.fromEntries(
                  resolvidas.filter((c) => !c.fixa && !c.semOcultar).map((c) => [c.id, mostrar]),
                ),
              }))
            }
            aoApagar={
              visaoAtiva
                ? () => {
                    void apagarVisao(visaoAtiva.id);
                    setConfigurando(false);
                    ir({
                      aba: padraoOculta
                        ? (visoes.find((v) => v.id !== visaoAtiva.id)?.id ?? ID_DA_PADRAO)
                        : ID_DA_PADRAO,
                    });
                  }
                : visoes.length > 0
                  ? () => {
                      padrao.atualizar((p) => ({ ...p, oculta: true }));
                      setConfigurando(false);
                      ir({ aba: visoes[0]!.id });
                    }
                  : undefined
            }
          />
        </>
      )}

      {perdendo ? (
        <LoseLeadDialog
          open
          leadId={perdendo.leadId}
          pipelineId={perdendo.funilId}
          stageId={perdendo.etapaId}
          onOpenChange={(aberto) => {
            if (aberto) return;
            setPerdendo(null);
            void queryClient.invalidateQueries({ queryKey: ["clientes"] });
          }}
        />
      ) : null}
    </div>
  );
}
