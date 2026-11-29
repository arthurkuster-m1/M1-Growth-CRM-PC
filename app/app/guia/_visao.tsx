"use client";

import { useMemo, useState } from "react";

import {
  DURACAO_DA_FASE,
  FASES_DA_TRILHA,
  NOME_DA_AREA,
  NOME_DA_FASE,
  OBJETIVO_DA_FASE,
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
  contextoDoPerfil,
  estadoDaAcao,
  faseAtual,
  passoDoApp,
  progressoDaFase,
  type EstadoDaAcao,
  type ProgressoDaFase,
} from "@/lib/guia/trilha-calculos";
import type { PerfilGravado } from "@/lib/guia/tipos";
import type { RespostaDaTrilha, TarefaDaAcao } from "@/hooks/guia/useTrilhaDoGuia";
import { contextoDasRespostas } from "@/lib/guia/onboarding";
import { MOTORES, type MotorId } from "@/lib/guia/trilha";
import { CaretRight } from "@/lib/ui/icons";
import { GavetaDeTarefas, dataBR } from "./_gaveta-de-tarefas";
import { MotoresDoGuia } from "./_motores";
import { cn } from "@/lib/utils";

const ESTADO: Record<EstadoDaAcao, { rotulo: string; classe: string }> = {
  concluida: { rotulo: "Concluída", classe: "bg-success-bg text-success-fg" },
  em_andamento: { rotulo: "Em andamento", classe: "bg-info-bg text-info-fg" },
  nao_iniciada: { rotulo: "Não iniciada", classe: "bg-secondary text-muted-foreground" },
};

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
  "rounded-full bg-secondary px-2.5 py-0.5 text-sm sm:text-xs font-medium text-muted-foreground";

function CartaoDaAcao({
  acao,
  estado,
  passosFeitos,
  feitas,
  onMarcar,
  tarefa,
  fase,
  configuracoes,
}: {
  acao: AcaoDaTrilha;
  estado: EstadoDaAcao;
  passosFeitos: ReadonlySet<string>;
  feitas: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  tarefa?: TarefaDaAcao;
  fase: FaseDaTrilha;
  configuracoes: ReturnType<typeof configuracoesQueValem>;
}) {
  const [aberto, setAberto] = useState(false);
  const e = ESTADO[estado];
  const doApp = passoDoApp(acao.passo);
  return (
    <li className="rounded-xl border bg-card shadow-sm">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="grid w-full gap-2 p-3 text-left"
      >
        <span className="text-base font-medium sm:text-sm">{acao.titulo}</span>
        <span className="flex flex-wrap gap-1.5">
          <span
            className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium sm:text-xs", e.classe)}
          >
            {e.rotulo}
          </span>
          {acao.tipo === "arte" ? (
            <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 text-sm font-semibold text-violet-600 sm:text-xs dark:text-violet-400">
              Decisão
            </span>
          ) : null}
          {acao.opcional ? <span className={ETIQUETA}>Opcional</span> : null}
          {tarefa?.taskId ? (
            <span className={ETIQUETA}>
              {tarefa.status === "done" ? "Tarefa concluída" : "Tarefa criada"}
            </span>
          ) : null}
        </span>
      </button>
      {aberto ? (
        <div className="grid gap-2 border-t px-3 py-3 text-base sm:text-sm">
          <div className="flex flex-wrap gap-1.5">
            <span className={ETIQUETA}>{QUEM[acao.quem]}</span>
            <span className={ETIQUETA}>{rotuloDoPrazo(fase, acao.prazo)}</span>
          </div>
          {acao.dica ? <p className="text-muted-foreground">{acao.dica}</p> : null}
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">No app:</span> {acao.onde}
          </p>
          <p className="text-sm text-muted-foreground sm:text-xs">{SUPORTE[acao.suporte]}</p>
          {tarefa?.taskId ? (
            <p className="text-sm text-muted-foreground sm:text-xs">
              Tarefa em Tarefas{tarefa.prazo ? `, prazo ${dataBR(tarefa.prazo)}` : ""}.
              {tarefa.status === "done" && estado !== "concluida"
                ? " A tarefa foi concluída: marque a ação como feita se estiver pronta."
                : ""}
            </p>
          ) : null}
          {configuracoes.length === 0 && doApp ? (
            <p
              className={`rounded-xl px-4 py-3 text-base sm:text-sm ${
                passosFeitos.has(acao.passo!)
                  ? "bg-success-bg text-success-fg"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              {passosFeitos.has(acao.passo!)
                ? "Feita no app (já publicada ou configurada). Se você desfizer lá, volta a ficar pendente aqui."
                : "O app marca como feita sozinho quando você publicar ou configurar. Faça lá em cima, em “No app”."}
            </p>
          ) : null}
          {configuracoes.length === 0 && !doApp && onMarcar ? (
            <label className="flex items-center gap-2 text-base font-medium sm:text-sm">
              <input
                type="checkbox"
                className="accent-primary"
                checked={feitas.has(acao.id)}
                onChange={(e) => onMarcar(acao.id, e.target.checked)}
              />
              Marcar como feita
            </label>
          ) : null}
          {configuracoes.length > 0 ? (
            <ul className="grid gap-1.5" aria-label="Configurações no app">
              {configuracoes.map((c) => {
                const detectada = c.passo !== undefined && passosFeitos.has(c.passo);
                const marcada = feitas.has(c.id);
                return (
                  <li key={c.id}>
                    <label className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-sm sm:text-xs">
                      {onMarcar ? (
                        <input
                          type="checkbox"
                          className="mt-0.5 accent-primary"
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
                        {c.passo ? (
                          <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                            Guia {c.passo}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * A VISÃO GERAL do Guia (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): o caminho de 3 fases em cima e, embaixo,
 * um quadro com uma coluna por área da empresa e um cartão por ação, com o status de cada uma.
 *
 * O status vem dos passos que o diagnóstico já detecta. Ainda não há marcação à mão das ações nem
 * as perguntas iniciais (Fase 0): o contexto sai do perfil do Guia e a tela avisa.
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
  const comRespostas = !!trilha?.disponivel && Object.keys(trilha.respostas).length > 0;
  const ctx = useMemo(() => {
    const base =
      comRespostas && trilha ? contextoDasRespostas(trilha.respostas) : contextoDoPerfil(perfil);
    const ids = new Set<string>(MOTORES.map((m) => m.id));
    const ligados = (trilha?.motores ?? [])
      .map((m) => m.motorId)
      .filter((id): id is MotorId => ids.has(id));
    return comMotoresLigados(base, ligados);
  }, [comRespostas, trilha, perfil]);
  const nenhuma = useMemo<ReadonlySet<string>>(
    () => new Set(trilha?.feitas ?? []),
    [trilha?.feitas],
  );
  const marcar = trilha?.disponivel ? onMarcar : undefined;
  const atual = faseAtual(ctx, nenhuma, passosFeitos);
  const [escolhida, setEscolhida] = useState<FaseDaTrilha | null>(null);
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const fase = escolhida ?? atual;

  const progresso: Record<FaseDaTrilha, ProgressoDaFase> = {
    1: progressoDaFase(1, ctx, nenhuma, passosFeitos),
    2: progressoDaFase(2, ctx, nenhuma, passosFeitos),
    3: progressoDaFase(3, ctx, nenhuma, passosFeitos),
  };
  const validas = acoesQueValem(fase, ctx);
  const resumo = progresso[fase];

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
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              Fase {fase} · {NOME_DA_FASE[fase]}
            </h2>
            <div className="flex flex-wrap gap-1.5 text-sm font-medium sm:text-xs">
              <span className="min-h-10 rounded-full bg-success-bg px-3 py-1.5 text-success-fg">
                {resumo.concluidas} concluídas
              </span>
              <span className="min-h-10 rounded-full bg-info-bg px-3 py-1.5 text-info-fg">
                {resumo.emAndamento} em andamento
              </span>
              <span className="min-h-10 rounded-full bg-secondary px-3 py-1.5 text-muted-foreground">
                {resumo.naoIniciadas} não iniciadas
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

        <div className="flex gap-3 overflow-x-auto pb-2">
          {areasComAcoes(fase, ctx).map((area) => {
            const lista = validas.filter((x) => x.area === area);
            return (
              <section
                key={area}
                aria-label={NOME_DA_AREA[area]}
                className="grid w-72 shrink-0 content-start gap-2 rounded-2xl bg-secondary p-2.5"
              >
                <h3 className="flex items-center justify-between px-1.5 py-1 text-base font-semibold sm:text-sm">
                  <span>{NOME_DA_AREA[area]}</span>
                  <span className="text-sm font-normal text-muted-foreground sm:text-xs">
                    {lista.length}
                  </span>
                </h3>
                <ul className="grid gap-2">
                  {lista.map((x) => (
                    <CartaoDaAcao
                      key={x.id}
                      acao={x}
                      fase={fase}
                      estado={estadoDaAcao(x, ctx, nenhuma, passosFeitos)}
                      passosFeitos={passosFeitos}
                      feitas={nenhuma}
                      onMarcar={marcar}
                      tarefa={trilha?.tarefas?.[x.id]}
                      configuracoes={configuracoesQueValem(x, ctx)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <p className="flex items-center gap-1 rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground sm:text-xs">
          <CaretRight size={12} aria-hidden /> Toque num cartão para ver quem faz, o prazo, a tela
          do app e as configurações.
        </p>

        {trilha?.disponivel && trilha.tarefasDisponivel ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setGavetaAberta(true)}
              className="rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground shadow-sm sm:text-sm"
            >
              Gerar tarefas desta fase
            </button>
            <span className="text-sm text-muted-foreground sm:text-xs">
              As tarefas nascem em Tarefas, com quem faz e o prazo. Você vê a prévia antes.
            </span>
          </div>
        ) : null}
      </section>
      {gavetaAberta && trilha ? (
        <GavetaDeTarefas
          fase={fase}
          ctx={ctx}
          feitas={nenhuma}
          passosFeitos={passosFeitos}
          tarefas={trilha.tarefas ?? {}}
          inicioDaFase={trilha.inicios?.[fase]}
          onFechar={() => setGavetaAberta(false)}
        />
      ) : null}
    </div>
  );
}
