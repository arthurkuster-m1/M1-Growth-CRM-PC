"use client";

import { usePalavrasDaAgenda } from "@/hooks/agenda/usePalavrasDaAgenda";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { abrirNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { compromissosDeTrabalho } from "@/lib/agenda/compromissos-de-trabalho";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Tag } from "@/components/agenda/CamposDoCompromisso";
import {
  PaginaDoCompromisso,
  statusDoCompromisso,
  VENDIDAS,
} from "@/components/agenda/PaginaDoCompromisso";
import { NotasDoInicio } from "@/components/anotacoes/NotasDoInicio";
import { ProximosPassosDoGuia } from "@/components/guia/ProximosPassosDoGuia";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { alertaDaCentral } from "@/lib/alertas/da-central";
import { TarefasMotorClient } from "@/app/app/tarefas/_components/TarefasMotorClient";

import {
  ContagemDeAlertas,
  ListaDeAlertas,
  useListaDeAlertas,
} from "@/components/alertas/ListaDeAlertas";
import { MarcarComoResolvido } from "@/components/alertas/MarcarComoResolvido";

import { useAgendamentos } from "@/hooks/agenda/useAgendamentos";
import { useAgentInbox } from "@/hooks/ai/useAgentInbox";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import type { Venda } from "@/lib/vendas";
import { useTarefasDoMotor } from "@/hooks/tarefas/useTarefasDoMotor";
import {
  chaveDoDia,
  diasDaSemana,
  inicioDoDia,
  partesNoFuso,
  saudacaoDaHora,
  somarDias,
} from "@/lib/inicio/datas";
import { tarefasDaAgenda, tarefasDoDia } from "@/lib/inicio/tarefas-do-dia";
import { estaEncerrada, prazoSemHorario, type Tarefa } from "@/lib/tarefas/tipos";
import {
  Bell,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ListChecks,
  Plus,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const CHAVE_DA_VISAO_DO_CALENDARIO = "m1:inicio:visao-do-calendario";

interface Props {
  nome: string;
  fuso: string;
  usuarioId: string;
  podeEditar: boolean;
  /** O instante em que o servidor pintou a tela — ver `page.tsx`. */
  agoraIso: string;
}

const COR_DA_PRIORIDADE: Record<Tarefa["priority"], string> = {
  urgent: "bg-error",
  high: "bg-warning",
  medium: "bg-info",
  low: "bg-border-strong",
};

/** Quantas linhas de alerta o cartão mostra; o resto fica na Central. */
const MAXIMO_DE_ALERTAS = 6;

const CARTAO =
  "flex min-h-[22rem] min-w-0 flex-1 basis-[22rem] flex-col rounded-[22px] border bg-card p-4 shadow-sm sm:p-6";

/** O bloco inteiro é clicável: um botão invisível cobre o cartão e os controles internos ficam por cima. */
const COBERTURA_CLICAVEL =
  "absolute inset-0 rounded-xl outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40";

type Evento = {
  id: string;
  dia: string;
  inicio: number;
  hora: string;
  titulo: string;
  detalhe?: string;
  tipo: "agenda" | "tarefa";
  /** O id de verdade (do compromisso ou da tarefa), para abrir no lugar. */
  refId: string;
  /** O status da reunião (só em agendamento): uma das cinco tags. */
  status?: { rotulo: string; cor: Parameters<typeof Tag>[0]["cor"] };
};

function Vazio({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-success-bg text-success">
        <CheckCircle size={28} aria-hidden />
      </span>
      <p className="text-sm font-medium text-muted-foreground">{titulo}</p>
      {texto ? <p className="text-xs text-text-subtle">{texto}</p> : null}
    </div>
  );
}

function CabecalhoDoCartao({
  id,
  icone,
  titulo,
  children,
}: {
  id: string;
  icone?: ReactNode;
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 id={id} className="flex items-center gap-2 text-lg font-bold tracking-tight">
        {icone ? <span className="text-muted-foreground">{icone}</span> : null}
        {titulo}
      </h2>
      {children}
    </div>
  );
}

export function InicioClient({ nome, fuso, usuarioId, podeEditar, agoraIso }: Props) {
  const t = useT();
  const tag = useTagDeIdioma();

  const agora = useMemo(() => new Date(agoraIso), [agoraIso]);
  const hoje = chaveDoDia(agora, fuso);
  const [selecionada, setSelecionada] = useState(hoje);
  const [modo, setModoNaTela] = useState<"semana" | "dia">("semana");
  // A visão escolhida (Dia ou Semana) fica neste navegador: lê depois da hidratação, não no useState.
  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(CHAVE_DA_VISAO_DO_CALENDARIO);
      if (salvo === "dia" || salvo === "semana") setModoNaTela(salvo);
    } catch {
      // sem armazenamento: fica na semana
    }
  }, []);
  const setModo = (novo: "semana" | "dia") => {
    setModoNaTela(novo);
    try {
      window.localStorage.setItem(CHAVE_DA_VISAO_DO_CALENDARIO, novo);
    } catch {
      // sem armazenamento: só não lembra
    }
  };
  // O plano Essencial fica com o dia (tarefas e agenda); o resto do Início é do Completo.
  const { essencial } = usePalavrasDaAgenda();
  const temTarefas = usePlanoAbre("/app/tarefas");
  const temAlertas = usePlanoAbre("/app/ai/inbox");
  const temAnotacoes = usePlanoAbre("/app/anotacoes");
  const [escopo, setEscopo] = useState<"minhas" | "equipe">("minhas");
  // O que está aberto no lugar (sem sair do Início): a tarefa ou o compromisso.
  const [tarefaAbertaId, setTarefaAbertaId] = useState<string | null>(null);
  const [compromissoAbertoId, setCompromissoAbertoId] = useState<string | null>(null);

  const semana = useMemo(() => diasDaSemana(selecionada), [selecionada]);

  // ── dados: as mesmas rotas e hooks das telas de origem ──────────────────────
  // As tarefas vêm do MESMO hook (e do mesmo cache) da tela de Tarefas: concluir aqui muda lá
  // na hora, e o contrário também. As encerradas saem na hora de montar cada lista.
  const tarefas = useTarefasDoMotor();
  const recorte = useMemo(
    () => ({
      de: inicioDoDia(semana[0]!, fuso).toISOString(),
      ate: inicioDoDia(somarDias(semana[6]!, 1), fuso).toISOString(),
    }),
    [semana, fuso],
  );
  const agenda = useAgendamentos(recorte);
  const alertas = useAgentInbox("open");

  // ── formatadores (idioma da interface, fuso da organização) ─────────────────
  const fmtHora = useMemo(
    () => new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit", timeZone: fuso }),
    [tag, fuso],
  );
  const rotuloDoDia = (chave: string, opcoes: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { ...opcoes, timeZone: "UTC" }).format(
      new Date(`${chave}T12:00:00Z`),
    );

  // ── saudação, data por extenso e frase do dia ───────────────────────────────
  const saudacao = {
    bom_dia: t("Bom dia"),
    boa_tarde: t("Boa tarde"),
    boa_noite: t("Boa noite"),
  }[saudacaoDaHora(partesNoFuso(agora, fuso).hora)];
  const dataPorExtenso = (() => {
    const texto = new Intl.DateTimeFormat(tag, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: fuso,
    }).format(agora);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  })();
  const frases = [
    t("O progresso, não a perfeição, é o objetivo."),
    t("Grandes resultados nascem de pequenas ações repetidas todos os dias."),
    t("Foco no processo: o resultado é consequência."),
    t("Quem acompanha os números, melhora os números."),
    t("Vender é ajudar alguém a tomar uma boa decisão."),
    t("O que não é medido não é gerenciado."),
    t("Consistência vence intensidade."),
    t("Cada conversa é uma chance de resolver um problema real."),
    t("Organização hoje, tranquilidade amanhã."),
    t("Comece pelo mais importante, o resto se ajeita."),
    t("Clareza é o primeiro passo da execução."),
    t("Hoje é um bom dia para fechar o que ficou aberto."),
    t("Faça uma oferta tão boa que dizer não pareça bobagem."),
    t("Não podemos resolver nossos problemas com o mesmo pensamento que usamos para criá-los."),
    t("Ninguém compra o produto; compra a vida que ele promete."),
    t("Preço é o que você paga, valor é o que você recebe. Venda o valor."),
    t("Quanto maior o problema que você resolve, mais valioso você é."),
    t("Muitas vendas acontecem no follow-up: quem insiste com educação, vende."),
    t("A resposta rápida é a vantagem mais barata que existe."),
    t('Um "não" hoje é só um "ainda não" com informação nova.'),
    t("Entregue valor primeiro; a confiança paga a conta depois."),
    t("Reduza o risco do cliente e a decisão fica fácil."),
    t("Quem escuta mais, vende melhor."),
    t("Boas perguntas fecham mais vendas do que bons argumentos."),
    t("Um lead sem resposta é uma conversa que ainda não terminou."),
    t("Prospectar é o trabalho; fechar é a consequência."),
    t("Volume vence a sorte: quem tenta mais encontra mais respostas."),
    t("Não espere a motivação: é a ação que a traz."),
    t("Melhore 1% por dia e, daqui a um ano, você nem se reconhece."),
    t("Faça o básico bem feito, todos os dias, por mais tempo que os outros."),
    t("Pare de se comparar com o topo; compare-se com quem você era ontem."),
    t("O que você repete todo dia vira o seu resultado."),
    t("Não é sobre ter tempo, é sobre decidir o que vem primeiro."),
  ];
  // Uma frase por dia, escolhida pela data: muda sozinha e não pisca a cada render.
  const frase = frases[Number(hoje.replaceAll("-", "")) % frases.length]!;

  // ── tarefas do dia ──────────────────────────────────────────────────────────
  const daAgenda = tarefasDaAgenda(tarefas.tarefas, escopo, usuarioId);
  const { atrasadas, hoje: deHoje } = tarefasDoDia(daAgenda, hoje, fuso);
  const tarefasDoDiaLista = [...atrasadas, ...deHoje];

  // Quem compareceu mostra se comprou: a venda vem da oportunidade da reunião (só das concluídas).
  const leadsDosConcluidos = [
    ...new Set(
      compromissosDeTrabalho(agenda.data ?? [])
        .filter((a) => a.situacao === "completed" && a.leadId)
        .map((a) => a.leadId as string),
    ),
  ];
  const vendasDosLeads = useQueries({
    queries: leadsDosConcluidos.map((leadId) => ({
      queryKey: ["venda-da-oportunidade", leadId],
      staleTime: 30_000,
      queryFn: async () =>
        (await apiClient.get<{ data: { vendas: Venda[] } }>(`/api/v1/vendas?lead=${leadId}`)).data
          .vendas[0] ?? null,
    })),
  });
  const compraramPorLead = new Map(
    leadsDosConcluidos.map((leadId, i) => [
      leadId,
      Boolean(vendasDosLeads[i]?.data && VENDIDAS.has(vendasDosLeads[i]!.data!.status)),
    ]),
  );

  // ── eventos do calendário (agendamentos + prazos de tarefas) ────────────────
  const eventos = useMemo(() => {
    const lista: Evento[] = [];
    // Fora do Início: cancelados e a ocupação das outras agendas do Google (treino, meditação…).
    // Essa ocupação continua segurando o horário na Agenda e nos horários livres.
    for (const a of compromissosDeTrabalho(agenda.data ?? [])) {
      const inicio = new Date(a.comeca);
      lista.push({
        id: `a-${a.id}`,
        dia: chaveDoDia(inicio, fuso),
        inicio: inicio.getTime(),
        hora: fmtHora.format(inicio),
        titulo: a.titulo,
        detalhe: a.quemSeraAtendido,
        tipo: "agenda",
        refId: a.id,
        status: statusDoCompromisso(
          { status: a.situacao },
          Boolean(a.leadId && compraramPorLead.get(a.leadId)),
          essencial,
        ),
      });
    }
    for (const tarefa of tarefas.tarefas) {
      if (!tarefa.due_date || estaEncerrada(tarefa)) continue;
      const prazo = new Date(tarefa.due_date);
      const dia = chaveDoDia(prazo, fuso);
      if (dia < semana[0]! || dia > semana[6]!) continue;
      lista.push({
        id: `t-${tarefa.id}`,
        dia,
        inicio: prazo.getTime(),
        // Prazo só com data: vale o dia todo, não "00:00".
        hora: prazoSemHorario(tarefa.due_date, fuso) ? t("O dia todo") : fmtHora.format(prazo),
        titulo: tarefa.title,
        tipo: "tarefa",
        refId: tarefa.id,
      });
    }
    return lista.sort((x, y) => x.inicio - y.inicio);
  }, [agenda.data, tarefas.tarefas, semana, fuso, fmtHora, t, compraramPorLead]);

  const diasComEvento = new Set(eventos.map((e) => e.dia));
  const diasVisiveis = modo === "dia" ? [selecionada] : semana;

  // ── alertas e o "selo" do topo ──────────────────────────────────────────────
  const itensDeAlerta = useMemo(
    () => (alertas.data?.items ?? []).map((i) => alertaDaCentral(i, alertas.data?.empresa, t)),
    [alertas.data, t],
  );
  const listaDeAlertas = useListaDeAlertas(itensDeAlerta);
  const totalDeAlertas = Math.max(
    0,
    (alertas.data?.open_count ?? itensDeAlerta.length) - listaDeAlertas.totalEscondidos,
  );
  const pendencias = atrasadas.length + totalDeAlertas;

  const passo = modo === "dia" ? 1 : 7;

  return (
    <div className="mx-auto flex w-full max-w-[2000px] flex-col gap-4 p-0 sm:gap-5 sm:p-5 lg:p-6">
      {/* ── saudação ─────────────────────────────────────────────────────── */}
      <section
        aria-labelledby="inicio-saudacao"
        className="relative overflow-hidden rounded-[22px] bg-deep p-6 text-deep-foreground shadow-md sm:p-8"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-accent-400/25"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 id="inicio-saudacao" className="text-3xl font-bold tracking-tight sm:text-4xl">
              {saudacao}, {nome}!
            </h1>
            <p className="mt-1 text-sm text-deep-foreground opacity-85">{dataPorExtenso}</p>
            <blockquote className="mt-5 border-l-2 border-accent-200 pl-3 text-sm text-deep-foreground italic opacity-85">
              “{frase}”
            </blockquote>
          </div>
          {pendencias === 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-bold text-deep-foreground">
              <CheckCircle size={14} aria-hidden />
              {t("Tudo em dia!")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-bold text-deep-foreground">
              {pendencias} {t(pendencias === 1 ? "pendência" : "pendências")}
            </span>
          )}
        </div>
      </section>

      <div className="flex flex-wrap gap-4 sm:gap-5">
        {/* ── tarefas do dia ─────────────────────────────────────────────── */}
        <section aria-labelledby="inicio-tarefas" className={CARTAO}>
          <CabecalhoDoCartao
            id="inicio-tarefas"
            icone={<ListChecks size={18} aria-hidden />}
            titulo={t("Tarefas do Dia")}
          >
            <SeletorEmPopup
              rotulo={t("Quais tarefas mostrar")}
              valor={escopo}
              aoEscolher={(id) => setEscopo(id as "minhas" | "equipe")}
              opcoes={[
                { id: "minhas", rotulo: t("Minha agenda") },
                { id: "equipe", rotulo: t("Toda a equipe") },
              ]}
              className="h-8 w-auto min-w-[9.5rem] rounded-xl text-xs"
            />
          </CabecalhoDoCartao>

          {tarefas.carregando ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-secondary" />
              ))}
            </div>
          ) : tarefas.falhou ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t("Não foi possível carregar as tarefas.")}
            </p>
          ) : tarefasDoDiaLista.length === 0 ? (
            <Vazio titulo={t("Nenhuma tarefa pendente!")} texto={t("Você está em dia com tudo.")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {tarefasDoDiaLista.map((tarefa) => {
                const atrasada = atrasadas.includes(tarefa);
                const prazo = tarefa.due_date ? new Date(tarefa.due_date) : null;
                return (
                  <li
                    key={tarefa.id}
                    className="relative flex items-start gap-3 rounded-xl border bg-card px-3 py-2.5 transition-colors hover:bg-secondary/60"
                  >
                    <button
                      type="button"
                      aria-label={`${t("Abrir tarefa")}: ${tarefa.title}`}
                      onClick={() => setTarefaAbertaId(tarefa.id)}
                      className={COBERTURA_CLICAVEL}
                    />
                    <button
                      type="button"
                      aria-label={t("Concluir tarefa")}
                      disabled={!podeEditar}
                      onClick={() =>
                        void tarefas.editarTarefa(tarefa.id, { status: "done" }, { status: "done" })
                      }
                      className="relative z-10 mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-border-strong transition-colors hover:border-primary hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <div className="pointer-events-none min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{tarefa.title}</p>
                      <p
                        className={cn(
                          "text-xs",
                          atrasada ? "font-medium text-error-fg" : "text-muted-foreground",
                        )}
                      >
                        {!prazo
                          ? t("Começa hoje")
                          : atrasada
                            ? `${t("Atrasada")} · ${rotuloDoDia(chaveDoDia(prazo, fuso), { day: "numeric", month: "short" })}`
                            : prazoSemHorario(tarefa.due_date!, fuso)
                              ? t("O dia todo")
                              : fmtHora.format(prazo)}
                      </p>
                    </div>
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        COR_DA_PRIORIDADE[tarefa.priority],
                      )}
                    />
                  </li>
                );
              })}
            </ul>
          )}

          {temTarefas ? (
            <Link
              href="/app/tarefas"
              className="mt-auto pt-4 text-xs font-medium text-primary hover:underline max-lg:py-3 max-lg:text-sm"
            >
              {t("Ver todas as tarefas")} →
            </Link>
          ) : null}
        </section>

        {/* ── calendário ─────────────────────────────────────────────────── */}
        <section aria-labelledby="inicio-calendario" className={CARTAO}>
          <CabecalhoDoCartao
            id="inicio-calendario"
            icone={<CalendarBlank size={18} aria-hidden />}
            titulo={t("Calendário")}
          >
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => abrirNovoCompromisso()}
                aria-label={t("Novo agendamento")}
                title={t("Novo agendamento")}
                className="grid h-8 w-8 place-items-center rounded-lg border bg-background text-muted-foreground transition-colors hover:text-foreground"
              >
                <Plus size={16} aria-hidden />
              </button>
              <div className="flex rounded-lg bg-secondary p-0.5 text-xs">
                {(["dia", "semana"] as const).map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={modo === valor}
                    onClick={() => setModo(valor)}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors max-lg:min-h-9 max-lg:px-3",
                      modo === valor
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(valor === "dia" ? "Dia" : "Semana")}
                  </button>
                ))}
              </div>
            </div>
          </CabecalhoDoCartao>

          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <button
              type="button"
              aria-label={t("Período anterior")}
              onClick={() => setSelecionada(somarDias(selecionada, -passo))}
              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-secondary"
            >
              <CaretLeft size={14} aria-hidden />
            </button>
            <span>
              {rotuloDoDia(semana[0]!, { day: "numeric", month: "short" })} —{" "}
              {rotuloDoDia(semana[6]!, { day: "numeric", month: "short" })}
            </span>
            <button
              type="button"
              aria-label={t("Próximo período")}
              onClick={() => setSelecionada(somarDias(selecionada, passo))}
              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-secondary"
            >
              <CaretRight size={14} aria-hidden />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {semana.map((dia) => {
              const ativo = dia === selecionada;
              return (
                <button
                  key={dia}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setSelecionada(dia)}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 transition-colors",
                    ativo
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : dia === hoje
                        ? "text-primary ring-1 ring-primary/40 hover:bg-accent-soft"
                        : "text-muted-foreground hover:bg-secondary",
                  )}
                >
                  <span className="text-[11px] lowercase">
                    {rotuloDoDia(dia, { weekday: "short" }).replace(".", "")}
                  </span>
                  <span className="text-base leading-none font-bold">
                    {rotuloDoDia(dia, { day: "numeric" })}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "h-1 w-1 rounded-full",
                      diasComEvento.has(dia)
                        ? ativo
                          ? "bg-primary-foreground"
                          : "bg-primary"
                        : "bg-transparent",
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-1 flex-col">
            {agenda.isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-xl bg-secondary" />
                ))}
              </div>
            ) : !diasVisiveis.some((d) => diasComEvento.has(d)) ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                <CalendarBlank size={32} className="text-text-subtle" aria-hidden />
                <p className="text-sm text-muted-foreground">
                  {t(modo === "dia" ? "Nenhum evento neste dia" : "Nenhum evento esta semana")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {diasVisiveis
                  .filter((d) => diasComEvento.has(d))
                  .map((dia) => (
                    <div key={dia}>
                      <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
                        {rotuloDoDia(dia, { weekday: "short", day: "numeric", month: "short" })}
                      </p>
                      <ul className="flex flex-col gap-1.5">
                        {eventos
                          .filter((e) => e.dia === dia)
                          .map((e) => (
                            <li
                              key={e.id}
                              className="relative flex items-center gap-3 rounded-xl border bg-card px-3 py-2 transition-colors hover:bg-secondary/60"
                            >
                              <button
                                type="button"
                                aria-label={`${t(e.tipo === "agenda" ? "Abrir compromisso" : "Abrir tarefa")}: ${e.titulo}`}
                                onClick={() =>
                                  e.tipo === "agenda"
                                    ? setCompromissoAbertoId(e.refId)
                                    : setTarefaAbertaId(e.refId)
                                }
                                className={COBERTURA_CLICAVEL}
                              />
                              <span className="pointer-events-none w-11 shrink-0 text-xs font-semibold text-primary">
                                {e.hora}
                              </span>
                              <div className="pointer-events-none min-w-0 flex-1">
                                {/* Título e tag na mesma linha; sem espaço, a tag desce para baixo do título. */}
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <p className="max-w-full min-w-0 truncate text-sm font-medium">
                                    {e.titulo}
                                  </p>
                                  {e.status ? (
                                    <Tag
                                      cor={e.status.cor}
                                      className="shrink-0 px-2 py-0.5 text-[11px]"
                                    >
                                      {t(e.status.rotulo)}
                                    </Tag>
                                  ) : null}
                                </div>
                                <p className="truncate text-xs text-muted-foreground">
                                  {e.detalhe || t(e.tipo === "agenda" ? "Agendamento" : "Tarefa")}
                                </p>
                              </div>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>

        {/* ── alertas ────────────────────────────────────────────────────── */}
        {temAlertas ? (
          <section aria-labelledby="inicio-alertas" className={CARTAO}>
            <CabecalhoDoCartao
              id="inicio-alertas"
              icone={<Bell size={20} weight="fill" aria-hidden />}
              titulo={t("Alertas")}
            >
              <ContagemDeAlertas grupos={listaDeAlertas.visiveis} />
            </CabecalhoDoCartao>
            {alertas.isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded-[10px] bg-secondary" />
                ))}
              </div>
            ) : (
              <>
                <ListaDeAlertas
                  lista={listaDeAlertas}
                  maximo={MAXIMO_DE_ALERTAS}
                  vazio={
                    listaDeAlertas.totalEscondidos > 0 ? (
                      <Vazio titulo="Nada pendente com você agora." />
                    ) : (
                      <Vazio titulo={t("Nenhum alerta!")} texto={t("Tudo funcionando bem.")} />
                    )
                  }
                  acoes={
                    podeEditar ? (alerta) => <MarcarComoResolvido id={alerta.id} /> : undefined
                  }
                />
                <Link
                  href="/app/ai/inbox"
                  className="mt-auto pt-4 text-sm font-medium text-primary hover:underline max-lg:py-3"
                >
                  {listaDeAlertas.visiveis.length > MAXIMO_DE_ALERTAS
                    ? `Ver todos os ${listaDeAlertas.visiveis.length} alertas`
                    : t("Ver todos os alertas")}{" "}
                  →
                </Link>
              </>
            )}
          </section>
        ) : null}
      </div>

      {/* ── Guia de marketing: os próximos passos da empresa (só gerente ou acima) ── */}
      <ProximosPassosDoGuia />

      {/* ── notas: a página de Anotações fixada, para despejar ideias sem sair do Início ── */}
      {temAnotacoes ? <NotasDoInicio /> : null}

      {tarefaAbertaId ? (
        <TarefasMotorClient
          key={tarefaAbertaId}
          soPainel
          abrirInicial={tarefaAbertaId}
          aoFecharPainel={() => setTarefaAbertaId(null)}
          fuso={fuso}
          usuarioId={usuarioId}
          podeEditar={podeEditar}
          podeConfigurar={false}
          agoraIso={agoraIso}
        />
      ) : null}
      {compromissoAbertoId ? (
        <PaginaDoCompromisso
          id={compromissoAbertoId}
          podeEditar={podeEditar}
          onClose={() => setCompromissoAbertoId(null)}
        />
      ) : null}
    </div>
  );
}
