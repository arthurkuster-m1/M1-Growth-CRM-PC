"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  DURACAO_DA_FASE,
  FASES_DA_TRILHA,
  NOME_DA_AREA,
  NOME_DA_FASE,
  OBJETIVO_DA_FASE,
  acaoPorId,
  type AcaoDaTrilha,
  type FaseDaTrilha,
  type PrazoDaAcao,
  type QuemFaz,
  type SuporteDoApp,
} from "@/lib/guia/trilha";
import {
  acoesQueValem,
  areasComAcoes,
  configuracoesQueValem,
  comMotoresLigados,
  comTarefasLigadas,
  contextoDoPerfil,
  estadoDaAcao,
  faseAtual,
  passoDoApp,
  progressoDaFase,
  tarefaDaAcao,
  type EstadoDaAcao,
  type ProgressoDaFase,
} from "@/lib/guia/trilha-calculos";
import type { PerfilGravado } from "@/lib/guia/tipos";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useEditarTarefaDoGuia } from "@/hooks/guia/useEditarTarefaDoGuia";
import {
  useGerarTarefasDaFase,
  useReordenarTarefasDoGuia,
  type RespostaDaTrilha,
  type TarefaEscolhida,
} from "@/hooks/guia/useTrilhaDoGuia";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import { naOrdem } from "@/lib/guia/ordem";
import { ROTULO_DO_RITMO, previsaoDaFase, tarefaParaCriar } from "@/lib/guia/trilha-tarefas";
import { deCampoLocal } from "@/lib/motor/datas-do-campo";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { SituacaoDaTarefa } from "@/lib/tarefas/tipos";
import { type Destino, destinosDaAcao, destinosDaConfiguracao } from "@/lib/guia/destinos";
import { contextoDasRespostas } from "@/lib/guia/onboarding";
import { comRetornoAoGuia } from "@/lib/guia/retorno";
import { MOTORES, type MotorId } from "@/lib/guia/trilha";
import {
  Briefcase,
  CaretDown,
  CaretRight,
  CheckCircle,
  Circle,
  ClipboardText,
  ListChecks,
  Gear,
  Handshake,
  Megaphone,
  Target,
  UsersThree,
  Wallet,
} from "@/lib/ui/icons";
import type { AreaDaTrilha } from "@/lib/guia/trilha";
import { CriarTarefas, type ItemParaCriar } from "./_criar-tarefas";
import { MotoresDoGuia } from "./_motores";
import { mudancaDeStatus, useDadosDasTarefas } from "./_tarefa-celulas";
import { ListaDeTarefas, type LinhaDoGuia } from "./_tarefa-lista";
import { PopupDaTarefa } from "./_tarefa-popup";
import { cn } from "@/lib/utils";

const QUEM: Record<QuemFaz, string> = {
  agencia: "Agência",
  cliente: "Cliente",
  ambos: "Agência e cliente",
};

const SUPORTE: Record<SuporteDoApp, string> = {
  completo: "O app faz",
  parcial: "O app ajuda, parte é manual",
  lacuna: "O app ainda não tem (plano de lacunas)",
};

const RITMO = {
  semanal: "Toda semana",
  quinzenal: "A cada 2 semanas",
  mensal: "Todo mês",
  trimestral: "Todo trimestre",
  semestral: "A cada 6 meses",
} as const;

export function rotuloDoPrazo(fase: FaseDaTrilha, prazo: PrazoDaAcao): string {
  if ("recorrencia" in prazo) return RITMO[prazo.recorrencia];
  if ("sobDemanda" in prazo) return "Quando houver demanda";
  const [ini, fim] = prazo.dias;
  const sufixo = fase === 1 ? "" : " da fase";
  return ini === fim ? `Dia ${ini}${sufixo}` : `Dias ${ini} a ${fim}${sufixo}`;
}

const ETIQUETA =
  "inline-flex items-center rounded-full border bg-card px-3 py-1 text-sm font-medium text-muted-foreground";

/** O ícone e o tom de cada área da empresa (a lista de áreas do celular). */
const VISUAL_DA_AREA: Record<AreaDaTrilha, { icone: typeof Target; tom: string }> = {
  onboarding: { icone: ClipboardText, tom: "bg-success-bg text-success-fg" },
  produto: { icone: Target, tom: "bg-success-bg text-success-fg" },
  marketing: { icone: Megaphone, tom: "bg-info-bg text-info-fg" },
  vendas: { icone: UsersThree, tom: "bg-warning-bg text-warning-fg" },
  financeiro: { icone: Wallet, tom: "bg-info-bg text-info-fg" },
  motores: { icone: Gear, tom: "bg-info-bg text-info-fg" },
  cs: { icone: Handshake, tom: "bg-success-bg text-success-fg" },
  gestao: { icone: Briefcase, tom: "bg-secondary text-muted-foreground" },
};

/** Concluída, em andamento ou falta fazer: o selo da área, pelo que as ações dela já têm. */
function seloDaArea(concluidas: number, emAndamento: number, total: number) {
  if (total > 0 && concluidas === total) {
    return { rotulo: "Completo", classe: "bg-success-bg text-success-fg", icone: CheckCircle };
  }
  if (concluidas > 0 || emAndamento > 0) {
    return { rotulo: "Em andamento", classe: "bg-info-bg text-info-fg", icone: Circle };
  }
  return { rotulo: "Falta fazer", classe: "bg-warning-bg text-warning-fg", icone: Circle };
}

/** "dias 2 a 7": a janela que as ações datadas da área ocupam; sem datas (Fase 3), nada. */
function janelaDaArea(lista: readonly AcaoDaTrilha[]): string | null {
  const dias = lista.flatMap((x) => ("dias" in x.prazo ? [x.prazo.dias] : []));
  if (dias.length === 0) return null;
  const ini = Math.min(...dias.map((d) => d[0]));
  const fim = Math.max(...dias.map((d) => d[1]));
  if (ini === fim) return ini === 1 ? "1 dia" : `dia ${ini}`;
  return `dias ${ini} a ${fim}`;
}

/**
 * Os botões que levam direto à tela do app onde se preenche. Quem sai chega lá com o "Voltar" para o
 * Guia (`comRetornoAoGuia`); o que não é tela do app aparece como texto.
 */
function LinksDeDestino({ destinos, titulo }: { destinos: Destino[]; titulo: string }) {
  if (destinos.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={titulo}>
      {destinos.map((d) =>
        d.href && d.href.startsWith("https://") ? (
          <a
            key={`${d.rotulo}-${d.href}`}
            href={d.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground sm:text-sm"
          >
            {titulo}: {d.rotulo}
            <CaretRight size={16} aria-hidden />
          </a>
        ) : d.href ? (
          <Link
            key={`${d.rotulo}-${d.href}`}
            href={
              d.href.startsWith("/app/guia") && !d.href.startsWith("/app/guia/ir/")
                ? d.href
                : comRetornoAoGuia(d.href, "guia")
            }
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground sm:text-sm"
          >
            {titulo}: {d.rotulo}
            <CaretRight size={16} aria-hidden />
          </Link>
        ) : (
          <span
            key={d.rotulo}
            className="inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-base text-muted-foreground sm:text-sm"
          >
            {d.rotulo}
          </span>
        ),
      )}
    </div>
  );
}

/** O que fazer numa ação, onde, e as configurações do app que ela pede. Vai no topo do pop-up. */
function InfoDaAcao({
  acao,
  passosFeitos,
  feitas,
  onMarcar,
  configuracoes,
}: {
  acao: AcaoDaTrilha;
  passosFeitos: ReadonlySet<string>;
  feitas: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  configuracoes: ReturnType<typeof configuracoesQueValem>;
}) {
  const doApp = passoDoApp(acao.passo);
  return (
    <section
      aria-label="O que fazer"
      className="grid shrink-0 gap-3 rounded-2xl border bg-secondary/50 p-4 text-base"
    >
      <div className="flex flex-wrap gap-1.5">
        <span className={ETIQUETA}>{NOME_DA_AREA[acao.area]}</span>
        <span className={ETIQUETA}>{QUEM[acao.quem]}</span>
        <span className={ETIQUETA}>{rotuloDoPrazo(acao.fase, acao.prazo)}</span>
        {acao.tipo === "arte" ? <span className={ETIQUETA}>Decisão</span> : null}
        {acao.opcional ? <span className={ETIQUETA}>Opcional</span> : null}
        <span className={ETIQUETA}>{SUPORTE[acao.suporte]}</span>
      </div>
      {acao.dica ? <p className="leading-relaxed">{acao.dica}</p> : null}
      <LinksDeDestino destinos={destinosDaAcao(acao)} titulo="Onde fazer" />
      {configuracoes.length === 0 && doApp ? (
        <p
          className={cn(
            "rounded-xl px-4 py-3",
            passosFeitos.has(acao.passo!) ? "bg-success-bg text-success-fg" : "border bg-card",
          )}
        >
          {passosFeitos.has(acao.passo!)
            ? "Feita no app (já publicada ou configurada). Se você desfizer lá, volta a ficar pendente aqui."
            : "O app conclui sozinho quando você publicar ou configurar."}
        </p>
      ) : null}
      {configuracoes.length > 0 ? (
        <ul className="grid gap-2" aria-label="Configurações no app">
          {configuracoes.map((c) => {
            const detectada = c.passo !== undefined && passosFeitos.has(c.passo);
            const marcada = feitas.has(c.id);
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-3"
              >
                <label className="flex min-w-56 flex-1 items-start gap-3">
                  {onMarcar ? (
                    <input
                      type="checkbox"
                      className="mt-0.5 size-5 shrink-0 accent-primary"
                      checked={detectada || (!passoDoApp(c.passo) && marcada)}
                      disabled={passoDoApp(c.passo)}
                      onChange={(e) => onMarcar(c.id, e.target.checked)}
                    />
                  ) : (
                    <span
                      aria-hidden
                      className={detectada ? "text-success-fg" : "text-muted-foreground"}
                    >
                      {detectada ? "✓" : "○"}
                    </span>
                  )}
                  <span>
                    {c.texto}
                    {detectada ? (
                      <span className="ml-2 text-sm font-medium text-success-fg">Feito no app</span>
                    ) : null}
                  </span>
                </label>
                {detectada ? null : (
                  <LinksDeDestino destinos={destinosDaConfiguracao(c, acao)} titulo="Configurar" />
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** Hoje, no relógio de quem está na tela, em YYYY-MM-DD. */
const hoje = (): string => new Date().toLocaleDateString("sv-SE");

const SITUACAO: Record<EstadoDaAcao, SituacaoDaTarefa> = {
  concluida: "done",
  em_andamento: "in_progress",
  nao_iniciada: "pending",
};

/**
 * A VISÃO GERAL do Guia (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): o caminho de 3 fases em cima e, embaixo,
 * as áreas da empresa com uma linha por ação: ordem, prazo, quem faz e status, tudo editável ali.
 *
 * Ação com tarefa É a tarefa de Tarefas: o que muda lá muda aqui, e o contrário. Mudar o prazo, a pessoa
 * ou o andamento de uma ação sem tarefa cria a tarefa dela; concluir direto só marca como feita.
 */
export function VisaoDoGuia({
  passosFeitos,
  perfil,
  trilha,
  onMarcar,
}: {
  passosFeitos: ReadonlySet<string>;
  perfil: PerfilGravado | null;
  /** A Fase 0 e as marcas à mão; sem ela (ou sem a migration 0708) a tela usa o perfil. */
  trilha?: RespostaDaTrilha | null;
  onMarcar?: (itemId: string, feito: boolean) => void;
}) {
  const dados = useDadosDasTarefas();
  const gerar = useGerarTarefasDaFase();
  const reordenar = useReordenarTarefasDoGuia();
  const comRespostas = !!trilha?.disponivel && Object.keys(trilha.respostas).length > 0;
  const ctx = useMemo(() => {
    const base =
      comRespostas && trilha ? contextoDasRespostas(trilha.respostas) : contextoDoPerfil(perfil);
    const ids = new Set<string>(MOTORES.map((m) => m.id));
    const ligados = (trilha?.motores ?? [])
      .map((m) => m.motorId)
      .filter((id): id is MotorId => ids.has(id));
    return comTarefasLigadas(comMotoresLigados(base, ligados), trilha?.tarefas);
  }, [comRespostas, trilha, perfil]);
  const nenhuma = useMemo<ReadonlySet<string>>(
    () => new Set(trilha?.feitas ?? []),
    [trilha?.feitas],
  );
  const marcar = trilha?.disponivel ? onMarcar : undefined;
  const atual = faseAtual(ctx, nenhuma, passosFeitos);
  const [escolhida, setEscolhida] = useState<FaseDaTrilha | null>(null);
  const [criando, setCriando] = useState(false);
  const [inicioEscolhido, setInicioEscolhido] = useState<string | null>(null);
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [vista, setVista] = useState<"lista" | "geral">("lista");
  const [areaAberta, setAreaAberta] = useState<AreaDaTrilha | null>(null);
  const fase = escolhida ?? atual;

  const progresso: Record<FaseDaTrilha, ProgressoDaFase> = {
    1: progressoDaFase(1, ctx, nenhuma, passosFeitos),
    2: progressoDaFase(2, ctx, nenhuma, passosFeitos),
    3: progressoDaFase(3, ctx, nenhuma, passosFeitos),
  };
  const validas = naOrdem(acoesQueValem(fase, ctx), trilha?.ordem);
  const resumo = progresso[fase];

  const comTarefas = !!trilha?.disponivel && trilha.tarefasDisponivel;
  const contexto = {
    tipo: ctx.tipo,
    motores: [...ctx.motores],
    fechamento: [...ctx.fechamento],
    temTime: ctx.temTime,
  };
  const criarUma = (acaoId: string, ajuste: AjusteDaTarefa) => {
    const daFase = acaoPorId(acaoId)?.fase ?? fase;
    return gerar.mutateAsync({
      fase: daFase,
      inicio: trilha?.inicios?.[daFase] ?? hoje(),
      contexto,
      acoes: [acaoId],
      ajustes: { [acaoId]: ajuste },
      comecarFase: false,
    });
  };
  const editar = useEditarTarefaDoGuia(criarUma);
  /** Tarefa que nasce de um toque na linha: só com o que a pessoa escolheu, sem inventar prazo. */
  const editarOuCriar = (id: string, enviar: AjusteDaTarefa, local = {}) =>
    void editar(id, trilha?.tarefas[id]?.taskId ? enviar : { due_date: null, ...enviar }, local);

  function mudarStatus(id: string, opcao: OpcaoDeStatus) {
    const acao = acaoPorId(id);
    if (!acao) return;
    const { enviar, local } = mudancaDeStatus(opcao);
    const temTarefa = !!trilha?.tarefas[id]?.taskId;
    const pronta = opcao.grupo === "done";
    if (!pronta) {
      const semMarca = new Set([...nenhuma].filter((x) => x !== id));
      const semTarefa = { ...ctx, situacoes: {} };
      if (estadoDaAcao(acao, semTarefa, semMarca, passosFeitos) === "concluida") {
        toast.info(
          "As configurações desta ação já estão prontas. Abra e desmarque uma para reabrir.",
        );
        return;
      }
      if (nenhuma.has(id)) marcar?.(id, false);
    }
    if (temTarefa) return editarOuCriar(id, enviar, local);
    if (pronta && !passoDoApp(acao.passo)) return marcar?.(id, true);
    // Voltar para "A fazer" o que não tem tarefa é só tirar a marca.
    if (opcao.id === dados.opcoes.find((o) => o.grupo === "pending")?.id) return;
    if (!comTarefas) {
      toast.error("Para guardar o andamento, o banco precisa da migration 0709.");
      return;
    }
    editarOuCriar(id, enviar, local);
  }

  /** Marcar a última configuração conclui a ação: a tarefa dela, se houver, conclui junto. */
  const marcarConfiguracao = (acao: AcaoDaTrilha) => (itemId: string, feito: boolean) => {
    marcar?.(itemId, feito);
    const depois = new Set(nenhuma);
    if (feito) depois.add(itemId);
    const ligada = trilha?.tarefas[acao.id];
    const concluido = dados.opcoes.find((o) => o.grupo === "done");
    if (!feito || !concluido || !ligada?.taskId || ligada.status === "done") return;
    if (estadoDaAcao(acao, { ...ctx, situacoes: {} }, depois, passosFeitos) !== "concluida") return;
    const { enviar, local } = mudancaDeStatus(concluido);
    editarOuCriar(acao.id, enviar, local);
  };

  const linhaDe = (x: AcaoDaTrilha): LinhaDoGuia => {
    const ligada = trilha?.tarefas?.[x.id];
    const estado = estadoDaAcao(x, ctx, nenhuma, passosFeitos);
    return {
      id: x.id,
      titulo: x.titulo,
      nota: x.opcional ? "Opcional" : undefined,
      sugestaoDePrazo: ligada?.taskId ? undefined : rotuloDoPrazo(x.fase, x.prazo),
      situacao:
        estado !== "concluida" && ligada?.taskId && ligada.status
          ? (ligada.status as SituacaoDaTarefa)
          : SITUACAO[estado],
      tarefa: ligada?.taskId ? (ligada.tarefa ?? null) : null,
      statusTravado:
        passoDoApp(x.passo) && passosFeitos.has(x.passo!)
          ? "O app detectou que isto já está pronto."
          : undefined,
    };
  };
  const listaDaArea = (area: AreaDaTrilha, lista: AcaoDaTrilha[]) => (
    <ListaDeTarefas
      rotulo={`Tarefas de ${NOME_DA_AREA[area]}`}
      linhas={lista.map(linhaDe)}
      dados={dados}
      podeEditar={!!marcar}
      podeMudarTarefa={comTarefas}
      aoAbrir={setAbertaId}
      aoMudar={(id, enviar) => editarOuCriar(id, enviar, enviar)}
      aoMudarStatus={mudarStatus}
      aoReordenar={
        trilha?.ordemDisponivel
          ? (ids) => reordenar.mutate(ids, { onError: showApiError })
          : undefined
      }
    />
  );

  const inicio = inicioEscolhido ?? trilha?.inicios?.[fase] ?? hoje();
  const inicioValido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) ? inicio : hoje();
  const jaTem = new Set(
    Object.entries(trilha?.tarefas ?? {})
      .filter(([, l]) => l.taskId !== null)
      .map(([id]) => id),
  );
  const previsao = criando
    ? previsaoDaFase(fase, ctx, inicioValido, nenhuma, passosFeitos, jaTem)
    : null;
  const itensDaArea = (area: AreaDaTrilha): ItemParaCriar[] => {
    if (!previsao) return [];
    const deAgora = new Map(previsao.criar.map((i) => [i.acaoId, i]));
    const semData = new Map(previsao.semData.map((i) => [i.acaoId, i]));
    return validas
      .filter((x) => x.area === area)
      .flatMap((x) => {
        const agora = deAgora.get(x.id);
        const item = agora ?? semData.get(x.id);
        if (!item) return [];
        const nota = item.ritmo
          ? `Repete ${ROTULO_DO_RITMO[item.ritmo]}: esta é a primeira vez`
          : agora
            ? undefined
            : "Quando houver demanda";
        return [{ ...item, marcada: !!agora, nota }];
      });
  };

  function criarEscolhidas(escolhidas: TarefaEscolhida[]) {
    gerar.mutate(
      {
        fase,
        inicio: inicioValido,
        contexto,
        acoes: escolhidas.map((e) => e.id),
        ajustes: Object.fromEntries(escolhidas.map((e) => [e.id, e.ajuste])),
      },
      {
        onSuccess: (r) => {
          toast.success(
            `${r.criadas.length} ${r.criadas.length === 1 ? "tarefa criada" : "tarefas criadas"} em Tarefas.`,
          );
          setCriando(false);
        },
        onError: showApiError,
      },
    );
  }

  const aberta = abertaId ? acaoPorId(abertaId) : undefined;
  const sugestao = () => {
    const base = tarefaParaCriar(
      tarefaDaAcao(aberta!, ctx, trilha?.inicios?.[aberta!.fase] ?? hoje(), nenhuma, passosFeitos),
      aberta!.fase,
    );
    return {
      title: base.titulo,
      description: base.descricao,
      due_date: base.prazo ? deCampoLocal(`${base.prazo}T00:00`, dados.fuso) : null,
      cronograma_lado: base.lado,
      status: SITUACAO[estadoDaAcao(aberta!, ctx, nenhuma, passosFeitos)],
    };
  };
  async function criarDoPopup(id: string, ajuste: AjusteDaTarefa): Promise<boolean> {
    try {
      const { criadas } = await criarUma(id, ajuste);
      toast.success(criadas.length > 0 ? "Tarefa criada em Tarefas." : "Esta tarefa já existia.");
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-label="Sua trilha"
        className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">Sua trilha</h2>
          <span className="text-base text-muted-foreground sm:text-sm">
            Fase atual: <b className="text-foreground">{NOME_DA_FASE[atual]}</b>
          </span>
        </div>
        <div role="group" aria-label="Fases" className="grid gap-3 sm:grid-cols-3">
          {FASES_DA_TRILHA.map((f) => {
            const p = progresso[f];
            const ativa = f === fase;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={ativa}
                onClick={() => setEscolhida(f)}
                className={cn(
                  "grid gap-2 rounded-2xl border p-3 text-left transition-colors",
                  ativa ? "border-primary bg-accent-soft" : "bg-card hover:border-accent-200",
                )}
              >
                <span className="text-sm text-muted-foreground sm:text-xs">Fase {f}</span>
                <span className="text-base font-semibold sm:text-sm">{NOME_DA_FASE[f]}</span>
                <span className="flex justify-between text-sm text-muted-foreground sm:text-xs">
                  <span>{DURACAO_DA_FASE[f]}</span>
                  <span>{p.pct}%</span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${p.pct}%` }}
                  />
                </span>
              </button>
            );
          })}
        </div>
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground sm:text-xs">
          {comRespostas
            ? "Esta visão usa as respostas das perguntas iniciais, os passos que o sistema já detecta e o que foi marcado à mão."
            : trilha?.disponivel
              ? "Responda as perguntas iniciais para formatar a trilha: modelo de venda, motores, time e trilha rápida ou completa. Até lá a tela usa o perfil do Guia."
              : "Esta visão usa o perfil do Guia e os passos que o sistema já detecta. Para salvar as perguntas iniciais e marcar ações à mão, o banco precisa da migration 0708."}
        </p>
      </section>

      {fase >= 2 && trilha?.disponivel && trilha.motoresDisponivel ? (
        <MotoresDoGuia trilha={trilha} />
      ) : null}

      <section
        aria-label={`Quadro da Fase ${fase}`}
        className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm"
      >
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              Fase {fase} · {NOME_DA_FASE[fase]}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
              <span className="inline-flex min-h-9 items-center rounded-full bg-success-bg px-3.5 text-success-fg">
                {resumo.concluidas} {resumo.concluidas === 1 ? "concluída" : "concluídas"}
              </span>
              <span className="inline-flex min-h-9 items-center rounded-full bg-info-bg px-3.5 text-info-fg">
                {resumo.emAndamento} em andamento
              </span>
              <span className="inline-flex min-h-9 items-center rounded-full bg-secondary px-3.5 text-muted-foreground">
                {resumo.naoIniciadas} {resumo.naoIniciadas === 1 ? "não iniciada" : "não iniciadas"}
              </span>
            </div>
          </div>
          <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm">
            <span className="block text-[11px] font-semibold tracking-wider text-primary uppercase">
              Objetivo final
            </span>
            {OBJETIVO_DA_FASE[fase]}
          </p>
        </div>

        <div
          role="group"
          aria-label="Como ver as áreas"
          className="flex w-fit gap-1 rounded-xl bg-secondary p-1 text-base sm:text-sm"
        >
          {(
            [
              ["lista", "Áreas"],
              ["geral", "Visão geral"],
            ] as const
          ).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              aria-pressed={vista === id}
              onClick={() => setVista(id)}
              className={cn(
                "min-h-11 rounded-lg px-4 py-2 font-medium",
                vista === id ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <div
          className={cn(
            "grid-flow-dense items-start gap-3 lg:grid-cols-2",
            vista === "lista" ? "grid" : "hidden",
          )}
          data-testid="areas-em-lista"
        >
          {areasComAcoes(fase, ctx).map((area) => {
            const lista = validas.filter((x) => x.area === area);
            const estados = lista.map((x) => estadoDaAcao(x, ctx, nenhuma, passosFeitos));
            const concluidas = estados.filter((e) => e === "concluida").length;
            const emAndamento = estados.filter((e) => e === "em_andamento").length;
            const selo = seloDaArea(concluidas, emAndamento, lista.length);
            const visual = VISUAL_DA_AREA[area];
            const Icone = visual.icone;
            const SeloIcone = selo.icone;
            const areaEstaAberta = areaAberta === area;
            const janela = janelaDaArea(lista);
            const pct = lista.length === 0 ? 0 : Math.round((100 * concluidas) / lista.length);
            return (
              <section
                key={area}
                aria-label={`Área ${NOME_DA_AREA[area]}`}
                className={cn(
                  "overflow-hidden rounded-2xl border bg-card shadow-sm",
                  // Aberta, ocupa a largura toda: cada tarefa cabe numa linha só.
                  areaEstaAberta && "lg:col-span-2",
                )}
              >
                <button
                  type="button"
                  aria-expanded={areaEstaAberta}
                  onClick={() => setAreaAberta(areaEstaAberta ? null : area)}
                  className="grid w-full gap-3 p-4 text-left"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex size-12 shrink-0 items-center justify-center rounded-xl",
                        visual.tom,
                      )}
                    >
                      <Icone size={24} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg leading-snug font-semibold">
                        {NOME_DA_AREA[area]}
                      </span>
                      <span className="block text-base text-muted-foreground">
                        {janela ? `${janela} · ` : ""}
                        {concluidas}/{lista.length} ações
                      </span>
                    </span>
                    <span
                      className={cn(
                        "hidden shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium min-[420px]:flex",
                        selo.classe,
                      )}
                    >
                      <SeloIcone size={16} aria-hidden />
                      {selo.rotulo}
                    </span>
                    <CaretDown
                      size={20}
                      aria-hidden
                      className={cn(
                        "shrink-0 transition-transform",
                        areaEstaAberta && "rotate-180",
                      )}
                    />
                  </span>
                  <span
                    className={cn(
                      "flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium min-[420px]:hidden",
                      selo.classe,
                    )}
                  >
                    <SeloIcone size={16} aria-hidden />
                    {selo.rotulo}
                  </span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                </button>
                {areaEstaAberta ? <div className="border-t">{listaDaArea(area, lista)}</div> : null}
              </section>
            );
          })}
        </div>

        <div
          className={cn(
            // As áreas se encaixam em colunas que cabem na tela: nada rola para o lado.
            "gap-3 sm:columns-2 xl:columns-3",
            vista === "lista" && "hidden",
          )}
          data-testid="visao-geral-das-areas"
        >
          {areasComAcoes(fase, ctx).map((area) => {
            const lista = validas.filter((x) => x.area === area);
            return (
              <section
                key={area}
                aria-label={NOME_DA_AREA[area]}
                className="mb-3 grid break-inside-avoid gap-2 rounded-2xl bg-secondary p-2.5"
              >
                <h3 className="flex items-center justify-between px-1.5 py-1 text-base font-semibold sm:text-sm">
                  <span>{NOME_DA_AREA[area]}</span>
                  <span className="text-sm font-normal text-muted-foreground sm:text-xs">
                    {lista.length}
                  </span>
                </h3>
                <div className="overflow-hidden rounded-xl border bg-card">
                  {listaDaArea(area, lista)}
                </div>
              </section>
            );
          })}
        </div>
        <p className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          <ListChecks size={18} className="shrink-0" aria-hidden />
          Toque no título para ver o que fazer e onde. O prazo, a pessoa e o status se mudam na
          própria linha, e valem também em Tarefas.
        </p>

        {comTarefas ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setCriando(true)}
              className="min-h-11 rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground shadow-sm"
            >
              Criar tarefas desta fase
            </button>
            <span className="text-sm text-muted-foreground">
              Você escolhe quais entram e já preenche prazo, responsável e status.
            </span>
          </div>
        ) : null}
      </section>
      {criando && trilha ? (
        <CriarTarefas
          titulo={`Criar as tarefas: ${NOME_DA_FASE[fase]}`}
          descricao="Marque o que entra e preencha o que quiser. Só vai para Tarefas quando você clicar em Criar."
          rotuloDoInicio="Início da fase"
          inicio={inicio}
          aoMudarInicio={setInicioEscolhido}
          grupos={areasComAcoes(fase, ctx).map((area) => ({
            nome: NOME_DA_AREA[area],
            itens: itensDaArea(area),
          }))}
          criando={gerar.isPending}
          aoCriar={criarEscolhidas}
          aoFechar={() => setCriando(false)}
        />
      ) : null}
      {aberta ? (
        <PopupDaTarefa
          key={aberta.id}
          tarefa={trilha?.tarefas[aberta.id]?.tarefa ?? null}
          sugestao={sugestao()}
          info={
            <InfoDaAcao
              acao={aberta}
              passosFeitos={passosFeitos}
              feitas={nenhuma}
              onMarcar={marcar ? marcarConfiguracao(aberta) : undefined}
              configuracoes={configuracoesQueValem(aberta, ctx)}
            />
          }
          podeEditar={!!marcar && comTarefas}
          aoCriar={(ajuste) => criarDoPopup(aberta.id, ajuste)}
          aoFechar={() => setAbertaId(null)}
        />
      ) : null}
    </div>
  );
}
