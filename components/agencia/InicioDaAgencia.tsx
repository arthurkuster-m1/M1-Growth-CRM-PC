"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { setActiveOrg } from "@/app/actions/shell/setActiveOrg";
import { dinheiro } from "@/components/agencia/CampanhasDeTodos";
import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import { PRIORIDADES, type ContextoDaAgencia } from "@/components/agencia/tarefas/comum";
import { useJanelasDaTarefa } from "@/components/agencia/tarefas/JanelasDaTarefa";
import { BotaoDeConcluir } from "@/components/agencia/tarefas/LinhaDaTarefa";
import { FotoDaEmpresa } from "@/components/empresa/FotoDaEmpresa";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  usePausarAutomacoesDoCliente,
  useResumoDaAgencia,
} from "@/hooks/agencia/useResumoDaAgencia";
import { useTarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { totalDeCampanhas, type ClienteNoResumo } from "@/lib/agencia/resumo";
import {
  contar,
  faixaDaTarefa,
  ordenar,
  type ClienteDasTarefas,
  type ContagemDeTarefas,
} from "@/lib/agencia/tarefas";
import { chaveDoDia, partesNoFuso, saudacaoDaHora, somarDias } from "@/lib/inicio/datas";
import { BASE_DA_COR } from "@/lib/motor/cores";
import { rotuloDaData } from "@/lib/motor/datas-do-campo";
import type { Tarefa } from "@/lib/tarefas/tipos";
import {
  ArrowRight,
  Bell,
  CalendarBlank,
  CheckCircle,
  Clock,
  DotsThree,
  ListChecks,
  Megaphone,
  Pause,
  Play,
  Plus,
  Warning,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const LEMBRAR_EM = "agencia:inicio:escopo";
const NA_LISTA = 12;
const SAUDACAO = { bom_dia: "Bom dia", boa_tarde: "Boa tarde", boa_noite: "Boa noite" } as const;

type Recorte = "foco" | "atrasadas" | "hoje" | "semana" | "concluidas";

export type ClienteDoInicio = ClienteDasTarefas & { logo_url: string | null };

/** O Início do Modo agência: o que fazer hoje, em todos os clientes, e como cada um está. */
export function InicioDaAgencia({
  nome,
  contexto,
  clientes,
  seletor,
}: {
  nome: string;
  contexto: ContextoDaAgencia;
  clientes: readonly ClienteDoInicio[];
  seletor: ReactNode;
}) {
  const { fuso, usuarioId } = contexto;
  const tag = useTagDeIdioma();
  const agora = new Date(contexto.agoraIso);
  const hoje = chaveDoDia(agora, fuso);
  const banco = useTarefasDaAgencia();
  const resumo = useResumoDaAgencia();
  const { equipe, abrir, criar, janelas } = useJanelasDaTarefa(contexto, banco);

  const [escopo, setEscopo] = useState<"equipe" | "minhas">("equipe");
  const [recorte, setRecorte] = useState<Recorte>("foco");
  useEffect(() => {
    try {
      if (window.localStorage.getItem(LEMBRAR_EM) === "minhas") setEscopo("minhas");
    } catch {
      // sem armazenamento: fica em "toda a equipe"
    }
  }, []);
  const mudarEscopo = (novo: "equipe" | "minhas") => {
    setEscopo(novo);
    try {
      window.localStorage.setItem(LEMBRAR_EM, novo);
    } catch {
      // sem armazenamento: só não lembra
    }
  };

  const ids = new Set(clientes.map((c) => c.id));
  const doTopo = banco.tarefas.filter((t) => ids.has(t.organization_id));
  const tarefas = escopo === "minhas" ? doTopo.filter((t) => t.assigned_to === usuarioId) : doTopo;
  const total = contar(tarefas, hoje, fuso);
  const inicioDosSete = somarDias(hoje, -6);
  const concluidas = tarefas.filter(
    (t) => t.status === "done" && chaveDoDia(new Date(t.updated_at), fuso) >= inicioDosSete,
  );
  const faixa = (t: Tarefa) => faixaDaTarefa(t, hoje, fuso);
  const lista = ordenar(
    recorte === "concluidas"
      ? concluidas
      : tarefas.filter((t) => {
          const f = faixa(t);
          if (recorte === "foco") return f === "atrasadas" || f === "hoje";
          if (recorte === "semana") return f === "amanha" || f === "semana";
          return f === recorte;
        }),
  );

  const dataPorExtenso = new Intl.DateTimeFormat(tag, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: fuso,
  }).format(agora);

  const quadros = [
    {
      id: "atrasadas",
      rotulo: "Atrasadas",
      valor: total.atrasadas,
      Icone: Warning,
      cor: "bg-error-bg text-error-fg",
    },
    {
      id: "hoje",
      rotulo: "Para hoje",
      valor: total.hoje,
      Icone: Clock,
      cor: "bg-warning-bg text-warning-fg",
    },
    {
      id: "semana",
      rotulo: "Próximos 7 dias",
      valor: total.semana,
      Icone: CalendarBlank,
      cor: "bg-info-bg text-info-fg",
    },
    {
      id: "concluidas",
      rotulo: "Feitas em 7 dias",
      valor: concluidas.length,
      Icone: CheckCircle,
      cor: "bg-success-bg text-success-fg",
    },
  ] as const;

  const titulos: Record<Recorte, string> = {
    foco: "Para fazer agora",
    atrasadas: "Tarefas atrasadas",
    hoje: "Tarefas de hoje",
    semana: "Próximos 7 dias",
    concluidas: "Feitas nos últimos 7 dias",
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 p-0 sm:p-5">
      <section
        aria-labelledby="inicio-da-agencia"
        className="relative overflow-hidden rounded-3xl bg-deep p-5 text-deep-foreground shadow-md sm:p-8"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-accent-400/30"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-85">
              Modo agência
            </p>
            <h1
              id="inicio-da-agencia"
              className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl"
            >
              {SAUDACAO[saudacaoDaHora(partesNoFuso(agora, fuso).hora)]}, {nome}!
            </h1>
            <p className="mt-2 text-sm opacity-90 sm:text-base">
              <span className="inline-block first-letter:uppercase">{dataPorExtenso}</span>
              {banco.carregando || banco.falhou ? null : <> · {frase(total)}</>}
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto [&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:justify-center max-sm:[&>button]:px-3">
            {seletor}
            <button
              type="button"
              onClick={() => criar({})}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold whitespace-nowrap text-deep shadow-sm transition-colors hover:bg-white/90"
            >
              <Plus size={18} weight="bold" aria-hidden />
              Nova tarefa
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {quadros.map(({ id, rotulo, valor, Icone, cor }) => (
          <button
            key={id}
            type="button"
            aria-pressed={recorte === id}
            onClick={() => setRecorte(recorte === id ? "foco" : id)}
            className={cn(
              "flex items-center gap-3 rounded-2xl border bg-card p-3 text-left shadow-sm transition-colors hover:border-primary/50 sm:p-4",
              recorte === id && "border-primary ring-2 ring-primary/25",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-xl max-sm:size-10",
                cor,
              )}
            >
              <Icone size={22} weight="duotone" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl leading-none font-bold tabular-nums">
                {banco.carregando ? "–" : valor}
              </span>
              <span className="mt-1 block text-[13px] leading-tight text-muted-foreground sm:text-sm">
                {rotulo}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="inicio-tarefas"
          className="flex min-w-0 flex-col rounded-2xl border bg-card shadow-sm"
        >
          <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <h2 id="inicio-tarefas" className="flex items-center gap-2 text-lg font-bold">
              <ListChecks size={20} aria-hidden className="text-muted-foreground" />
              {titulos[recorte]}
            </h2>
            <div role="group" aria-label="De quem" className="flex rounded-xl bg-secondary p-1">
              {(["equipe", "minhas"] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-pressed={escopo === e}
                  onClick={() => mudarEscopo(e)}
                  className={cn(
                    "min-h-9 rounded-lg px-3 text-sm font-medium",
                    escopo === e ? "bg-card shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {e === "equipe" ? "Toda a equipe" : "Minhas"}
                </button>
              ))}
            </div>
          </header>
          {banco.carregando ? (
            <div className="grid gap-2 p-4" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : banco.falhou ? (
            <Aviso titulo="Não consegui carregar as tarefas agora." />
          ) : lista.length === 0 ? (
            <Aviso
              titulo={recorte === "foco" ? "Tudo em dia por aqui!" : "Nada nesta lista"}
              texto={recorte === "foco" ? "Nenhuma tarefa atrasada nem para hoje." : undefined}
              bom={recorte !== "concluidas"}
            />
          ) : (
            <ul className="divide-y">
              {lista.slice(0, NA_LISTA).map((t) => (
                <TarefaCurta
                  key={t.id}
                  tarefa={t}
                  cliente={clientes.find((c) => c.id === t.organization_id)}
                  responsavel={equipe[t.organization_id]?.find((m) => m.id === t.assigned_to)?.nome}
                  atrasada={faixa(t) === "atrasadas"}
                  prazo={t.due_date ? rotuloDaData(t.due_date, fuso, tag, agora) : null}
                  concluir={<BotaoDeConcluir banco={banco} tarefa={t} />}
                  aoAbrir={() => abrir(t)}
                />
              ))}
            </ul>
          )}
          <Link
            href="/app/agencia/tarefas"
            className="mt-auto flex min-h-12 items-center justify-center gap-1.5 border-t text-sm font-medium text-primary hover:bg-secondary/50"
          >
            {lista.length > NA_LISTA
              ? `Ver mais ${lista.length - NA_LISTA} e todas as outras`
              : "Ver todas as tarefas"}
            <ArrowRight size={16} aria-hidden />
          </Link>
        </section>

        <ProximosDias
          tarefas={tarefas}
          clientes={clientes}
          hoje={hoje}
          fuso={fuso}
          tag={tag}
          aoAbrir={abrir}
          aoCriar={(dia) => criar({ dia })}
        />
      </div>

      <section
        aria-labelledby="inicio-clientes"
        className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      >
        <h2 id="inicio-clientes" className="text-lg font-bold">
          Como está cada cliente
        </h2>
        <p className="text-sm text-muted-foreground">
          Tarefas, campanhas ativas e avisos. Nos três pontinhos você vai direto para cada área.
        </p>
        <ul className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {clientes.map((c) => (
            <CartaoDoCliente
              key={c.id}
              cliente={c}
              tarefas={contar(
                doTopo.filter((t) => t.organization_id === c.id),
                hoje,
                fuso,
              )}
              carregandoTarefas={banco.carregando}
              resumo={resumo.data?.find((r) => r.id === c.id)}
              carregandoResumo={resumo.isLoading}
              aoCriar={() => criar({ cliente: c.id })}
            />
          ))}
        </ul>
      </section>
      {janelas}
    </div>
  );
}

function frase({ atrasadas, hoje }: ContagemDeTarefas): string {
  const partes = [
    atrasadas > 0
      ? `${atrasadas} ${atrasadas === 1 ? "tarefa atrasada" : "tarefas atrasadas"}`
      : "",
    hoje > 0 ? `${hoje} para hoje` : "",
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(" e ") : "tudo em dia";
}

function Aviso({ titulo, texto, bom = false }: { titulo: string; texto?: string; bom?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      {bom ? (
        <span className="grid size-12 place-items-center rounded-full bg-success-bg text-success-fg">
          <CheckCircle size={28} aria-hidden />
        </span>
      ) : null}
      <p className="font-medium">{titulo}</p>
      {texto ? <p className="text-sm text-muted-foreground">{texto}</p> : null}
    </div>
  );
}

function TarefaCurta({
  tarefa,
  cliente,
  responsavel,
  atrasada,
  prazo,
  concluir,
  aoAbrir,
}: {
  tarefa: Tarefa;
  cliente: ClienteDoInicio | undefined;
  responsavel: string | undefined;
  atrasada: boolean;
  prazo: string | null;
  concluir: ReactNode;
  aoAbrir: () => void;
}) {
  const prioridade = PRIORIDADES.find((p) => p.id === tarefa.priority)!;
  const feita = tarefa.status === "done";
  return (
    <li className="flex items-center gap-1 px-2 transition-colors hover:bg-secondary/40 sm:px-3">
      {concluir}
      <button
        type="button"
        disabled={cliente?.membro === false}
        onClick={aoAbrir}
        className="flex min-h-14 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-1 text-left"
      >
        <span
          className={cn(
            "line-clamp-2 min-w-0 flex-1 basis-full text-[15px] font-medium sm:basis-52 sm:text-sm",
            feita && "text-muted-foreground line-through",
          )}
        >
          {tarefa.title}
        </span>
        {cliente ? <TagDoCliente nome={cliente.name} cor={cliente.cor} /> : null}
        {tarefa.priority === "urgent" || tarefa.priority === "high" ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              aria-hidden
              style={{ backgroundColor: BASE_DA_COR[prioridade.cor] }}
              className="size-2 rounded-full"
            />
            {prioridade.rotulo}
          </span>
        ) : null}
        <span
          className={cn(
            "text-[13px] sm:w-24 sm:text-right",
            atrasada ? "font-semibold text-error-fg" : "text-muted-foreground",
          )}
        >
          {prazo ?? "Sem prazo"}
        </span>
        <span className="truncate text-[13px] text-muted-foreground max-sm:ml-auto sm:w-20">
          {responsavel ? responsavel.split(" ")[0] : "Ninguém"}
        </span>
      </button>
    </li>
  );
}

/** Hoje e os seis dias seguintes, com o que vence em cada um. */
function ProximosDias({
  tarefas,
  clientes,
  hoje,
  fuso,
  tag,
  aoAbrir,
  aoCriar,
}: {
  tarefas: readonly Tarefa[];
  clientes: readonly ClienteDoInicio[];
  hoje: string;
  fuso: string;
  tag: string;
  aoAbrir: (t: Tarefa) => void;
  aoCriar: (dia: string) => void;
}) {
  const [dia, setDia] = useState(hoje);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i));
  const porDia = new Map<string, Tarefa[]>(dias.map((d) => [d, []]));
  for (const t of ordenar(tarefas)) {
    if (t.due_date && t.status !== "done" && t.status !== "cancelled") {
      porDia.get(chaveDoDia(new Date(t.due_date), fuso))?.push(t);
    }
  }
  const rotulo = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const doDia = porDia.get(dia)!;

  return (
    <section
      aria-labelledby="inicio-dias"
      className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm"
    >
      <h2 id="inicio-dias" className="flex items-center gap-2 text-lg font-bold">
        <CalendarBlank size={20} aria-hidden className="text-muted-foreground" />
        Próximos 7 dias
      </h2>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {dias.map((d) => {
          const quantas = porDia.get(d)!.length;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={d === dia}
              aria-label={`${rotulo(d, { weekday: "long", day: "numeric", month: "long" })}: ${quantas} ${quantas === 1 ? "tarefa" : "tarefas"}`}
              onClick={() => setDia(d)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors",
                d === dia ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-secondary",
              )}
            >
              <span className="text-xs opacity-80">
                {rotulo(d, { weekday: "short" }).replace(".", "")}
              </span>
              <span className="text-base leading-none font-bold">{Number(d.slice(8))}</span>
              <span
                className={cn(
                  "mt-0.5 min-w-5 rounded-full px-1 text-center text-[11px] leading-4 font-semibold tabular-nums",
                  quantas === 0
                    ? "opacity-0"
                    : d === dia
                      ? "bg-white/25"
                      : "bg-secondary text-muted-foreground",
                )}
              >
                {quantas}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold first-letter:uppercase">
          {rotulo(dia, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <button
          type="button"
          onClick={() => aoCriar(dia)}
          aria-label="Nova tarefa neste dia"
          className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Plus size={18} aria-hidden />
        </button>
      </div>
      {doDia.length === 0 ? (
        <p className="rounded-xl border border-dashed px-3 py-8 text-center text-sm text-muted-foreground">
          Nada marcado para este dia.
        </p>
      ) : (
        <ul className="grid max-h-[26rem] gap-1.5 overflow-y-auto">
          {doDia.map((t) => {
            const c = clientes.find((x) => x.id === t.organization_id);
            return (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={c?.membro === false}
                  onClick={() => aoAbrir(t)}
                  style={{ borderLeftColor: c?.cor }}
                  className="flex min-h-12 w-full flex-col justify-center rounded-xl border border-l-4 px-3 py-2 text-left hover:bg-secondary/50"
                >
                  <span className="line-clamp-2 text-sm font-medium">{t.title}</span>
                  <span className="truncate text-xs text-muted-foreground">{c?.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const AREAS = [
  { rotulo: "Tarefas", href: "/app/agencia/tarefas" },
  { rotulo: "Cronograma", href: "/app/agencia/cronograma" },
  { rotulo: "Campanhas", href: "/app/agencia/campanhas" },
  { rotulo: "Conteúdo", href: "/app/agencia/conteudo" },
  { rotulo: "Dashboards", href: "/app/agencia/dashboards" },
] as const;

function CartaoDoCliente({
  cliente,
  tarefas,
  carregandoTarefas,
  resumo,
  carregandoResumo,
  aoCriar,
}: {
  cliente: ClienteDoInicio;
  tarefas: ContagemDeTarefas;
  carregandoTarefas: boolean;
  resumo: ClienteNoResumo | undefined;
  carregandoResumo: boolean;
  aoCriar: () => void;
}) {
  const pausar = usePausarAutomacoesDoCliente();
  const campanhas = resumo ? totalDeCampanhas(resumo.campanhas) : null;
  const pausadas = resumo?.automacoes.pausadas ?? false;

  async function entrar() {
    const r = await setActiveOrg(cliente.id);
    if (r.ok) window.location.assign("/app");
    else toast.error("Não foi possível entrar neste cliente. Seu acesso pode ter mudado.");
  }

  return (
    <li
      style={{ borderTopColor: cliente.cor }}
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-t-4 bg-background p-4"
    >
      <div className="flex items-center gap-3">
        <FotoDaEmpresa nome={cliente.name} logoUrl={cliente.logo_url} cor={cliente.cor} />
        <Link
          href={`/app/agencia/tarefas?cliente=${cliente.id}`}
          className="min-w-0 flex-1 truncate text-base font-semibold hover:text-primary"
        >
          {cliente.name}
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Opções de ${cliente.name}`}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <DotsThree size={22} weight="bold" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem className="min-h-10" onSelect={aoCriar}>
              Nova tarefa
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {AREAS.map((a) => (
              <DropdownMenuItem key={a.href} asChild className="min-h-10">
                <Link href={`${a.href}?cliente=${cliente.id}`}>{a.rotulo}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {resumo ? (
              <DropdownMenuItem
                className="min-h-10 gap-2"
                disabled={pausar.isPending}
                onSelect={() =>
                  pausar.mutate(
                    { id: cliente.id, pausar: !pausadas },
                    {
                      onSuccess: () =>
                        toast.success(
                          pausadas
                            ? `Automações de ${cliente.name} retomadas.`
                            : `Automações de ${cliente.name} pausadas.`,
                        ),
                    },
                  )
                }
              >
                {pausadas ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
                {pausadas ? "Retomar automações" : "Pausar automações"}
              </DropdownMenuItem>
            ) : null}
            {cliente.membro ? (
              <DropdownMenuItem className="min-h-10" onSelect={() => void entrar()}>
                Entrar neste cliente
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {carregandoTarefas ? (
        <Skeleton className="h-6 w-40 rounded-lg" />
      ) : (
        <p className="flex flex-wrap items-center gap-1.5 text-sm">
          {tarefas.atrasadas > 0 ? (
            <Selo cor="bg-error-bg text-error-fg">
              {tarefas.atrasadas} {tarefas.atrasadas === 1 ? "atrasada" : "atrasadas"}
            </Selo>
          ) : null}
          {tarefas.hoje > 0 ? (
            <Selo cor="bg-warning-bg text-warning-fg">{tarefas.hoje} para hoje</Selo>
          ) : null}
          <span className="text-muted-foreground">
            {tarefas.abertas === 0
              ? "Nenhuma tarefa aberta"
              : `${tarefas.abertas} ${tarefas.abertas === 1 ? "aberta" : "abertas"}`}
          </span>
        </p>
      )}

      {carregandoResumo ? (
        <Skeleton className="h-10 w-full rounded-lg" />
      ) : campanhas && resumo ? (
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-sm text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Megaphone size={16} aria-hidden className="shrink-0" />
            {campanhas.ativas === 0
              ? "Sem campanha ativa"
              : `${dinheiro(campanhas.investido, resumo.moeda)} · ${campanhas.leads} ${campanhas.leads === 1 ? "lead" : "leads"}${campanhas.cpl === null || campanhas.investido === 0 ? "" : ` · ${dinheiro(campanhas.cpl, resumo.moeda)} cada`}`}
          </span>
          {resumo.avisos > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Bell size={16} aria-hidden />
              {resumo.avisos} {resumo.avisos === 1 ? "aviso" : "avisos"}
            </span>
          ) : null}
          {pausadas ? (
            <Selo cor="bg-warning-bg text-warning-fg">Automações pausadas</Selo>
          ) : resumo.automacoes.modoDeTeste ? (
            <Selo cor="bg-info-bg text-info-fg">Automações em teste</Selo>
          ) : null}
        </div>
      ) : (
        <p className="mt-auto border-t pt-3 text-sm text-muted-foreground">
          Campanhas e avisos não carregaram agora.
        </p>
      )}
    </li>
  );
}

function Selo({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span className={cn("rounded-lg px-2 py-0.5 text-[13px] font-semibold", cor)}>{children}</span>
  );
}
