"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { estiloDaTagDoCliente } from "@/lib/agencia/cor-do-cliente";
import {
  agrupar,
  filtrar,
  type Agrupamento,
  type FiltroDasTarefas,
  type GrupoDeTarefas,
  type Situacao,
} from "@/lib/agencia/tarefas";
import { hojeNoFuso } from "@/lib/motor/datas-do-campo";
import type { Tarefa } from "@/lib/tarefas/tipos";
import {
  CalendarBlank,
  CaretDown,
  CheckCircle,
  Kanban,
  ListBullets,
  MagnifyingGlass,
  Plus,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import type { ContextoDaAgencia } from "./comum";
import { useJanelasDaTarefa } from "./JanelasDaTarefa";
import { COLUNAS_DA_LISTA, LinhaDaTarefa } from "./LinhaDaTarefa";
import { QuadroDaAgencia } from "./QuadroDaAgencia";

const Calendario = dynamic(
  () =>
    import("@/app/app/tarefas/_components/CalendarioDeTarefas").then((m) => m.CalendarioDeTarefas),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full rounded-2xl" /> },
);

const LEMBRAR_EM = "agencia:tarefas:visao";
const POR_VEZ = 100;

type Visao = "lista" | "quadro" | "calendario";
const VISOES = [
  { id: "lista", rotulo: "Lista", Icone: ListBullets },
  { id: "quadro", rotulo: "Quadro", Icone: Kanban },
  { id: "calendario", rotulo: "Calendário", Icone: CalendarBlank },
] as const;

interface Preferencias {
  visao: Visao;
  por: Agrupamento;
  responsavel: string;
}

function lembradas(): Partial<Preferencias> {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(LEMBRAR_EM) ?? "{}");
    return v && typeof v === "object" ? (v as Partial<Preferencias>) : {};
  } catch {
    return {};
  }
}

/** O banco único de tarefas da agência: todos os clientes numa lista, num quadro ou num calendário. */
export function TarefasDaAgencia({
  contexto,
  clienteInicial = "",
}: {
  contexto: ContextoDaAgencia;
  clienteInicial?: string;
}) {
  const { clientes, fuso } = contexto;
  const tag = useTagDeIdioma();
  const banco = useTarefasDaAgencia();
  const { equipe, abrir, apagar, criar, janelas } = useJanelasDaTarefa(contexto, banco);
  const hoje = hojeNoFuso(new Date(contexto.agoraIso), fuso);

  const [prefs, setPrefs] = useState<Preferencias>({
    visao: "lista",
    por: "prazo",
    responsavel: "todas",
  });
  const [busca, setBusca] = useState("");
  const [cliente, setCliente] = useState(clienteInicial);
  const [situacao, setSituacao] = useState<Situacao>("abertas");

  // O jeito de ver fica neste navegador: lê depois da hidratação, não no useState.
  useEffect(() => {
    const l = lembradas();
    setPrefs((p) => ({
      visao: VISOES.some((v) => v.id === l.visao) ? l.visao! : p.visao,
      por: (["prazo", "cliente", "responsavel", "prioridade"] as const).includes(
        l.por as Agrupamento,
      )
        ? l.por!
        : p.por,
      responsavel: typeof l.responsavel === "string" ? l.responsavel : p.responsavel,
    }));
  }, []);
  const mudar = (m: Partial<Preferencias>) => {
    const novas = { ...prefs, ...m };
    setPrefs(novas);
    try {
      window.localStorage.setItem(LEMBRAR_EM, JSON.stringify(novas));
    } catch {
      // sem armazenamento: só não lembra
    }
  };

  const pessoas = [
    ...new Map(
      clientes.flatMap((c) => (equipe[c.id] ?? []).map((p) => [p.id, p] as const)),
    ).values(),
  ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const nomeDe = (id: string) => clientes.find((c) => c.id === id)?.name ?? "";
  // A seleção de clientes do topo da tela vale sempre; o filtro daqui afina dentro dela.
  const filtro: FiltroDasTarefas = {
    busca,
    clientes: cliente ? [cliente] : clientes.map((c) => c.id),
    responsavel: prefs.responsavel,
    situacao: prefs.visao === "quadro" ? "todas" : situacao,
  };
  const visiveis = filtrar(banco.tarefas, filtro, nomeDe);
  const grupos = agrupar(visiveis, prefs.por, { hoje, fuso, clientes, pessoas });
  const filtrando = busca !== "" || cliente !== "" || prefs.responsavel !== "todas";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-60">
            <span className="sr-only">Buscar tarefa</span>
            <MagnifyingGlass
              size={18}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por tarefa ou cliente"
              className="h-11 w-full rounded-xl border bg-background pr-3 pl-10 text-base outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </label>
          <div
            role="group"
            aria-label="Jeito de ver"
            className="flex rounded-xl bg-secondary p-1 max-sm:flex-1"
          >
            {VISOES.map(({ id, rotulo, Icone }) => (
              <button
                key={id}
                type="button"
                aria-pressed={prefs.visao === id}
                onClick={() => mudar({ visao: id })}
                className={cn(
                  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors max-sm:min-h-10 max-sm:flex-1",
                  prefs.visao === id
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icone size={16} aria-hidden />
                {rotulo}
              </button>
            ))}
          </div>
          <Button type="button" className="h-11 max-sm:w-full" onClick={() => criar({ cliente })}>
            <Plus size={18} weight="bold" aria-hidden className="mr-1.5" />
            Nova tarefa
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <SeletorEmPopup
            rotulo="Filtrar por cliente"
            valor={cliente}
            aoEscolher={setCliente}
            rotuloVazio="Todos os clientes"
            opcoes={clientes.map((c) => ({ id: c.id, rotulo: c.name }))}
            className="min-h-11 lg:w-52"
          />
          <SeletorEmPopup
            rotulo="Filtrar por responsável"
            valor={prefs.responsavel}
            aoEscolher={(responsavel) => mudar({ responsavel })}
            opcoes={[
              { id: "todas", rotulo: "Toda a equipe" },
              { id: contexto.usuarioId, rotulo: "Só as minhas" },
              { id: "ninguem", rotulo: "Sem responsável" },
              ...pessoas
                .filter((p) => p.id !== contexto.usuarioId)
                .map((p) => ({ id: p.id, rotulo: p.nome })),
            ]}
            className="min-h-11 lg:w-48"
          />
          {prefs.visao !== "quadro" ? (
            <SeletorEmPopup
              rotulo="Situação"
              valor={situacao}
              aoEscolher={(s) => setSituacao(s as Situacao)}
              opcoes={[
                { id: "abertas", rotulo: "Abertas" },
                { id: "encerradas", rotulo: "Encerradas (30 dias)" },
                { id: "todas", rotulo: "Abertas e encerradas" },
              ]}
              className="min-h-11 lg:w-52"
            />
          ) : null}
          {prefs.visao === "lista" ? (
            <SeletorEmPopup
              rotulo="Agrupar"
              valor={prefs.por}
              aoEscolher={(por) => mudar({ por: por as Agrupamento })}
              opcoes={[
                { id: "prazo", rotulo: "Agrupar por prazo" },
                { id: "cliente", rotulo: "Agrupar por cliente" },
                { id: "responsavel", rotulo: "Agrupar por responsável" },
                { id: "prioridade", rotulo: "Agrupar por prioridade" },
              ]}
              className="min-h-11 lg:w-56"
            />
          ) : null}
        </div>
      </div>

      {banco.truncado ? (
        <p className="rounded-2xl border bg-warning-bg p-4 text-sm text-warning-fg">
          São mais de 5.000 tarefas abertas. Aqui aparecem as de prazo mais próximo; feche as
          antigas para ver todas.
        </p>
      ) : null}

      {banco.carregando ? (
        <div className="grid gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : banco.falhou ? (
        <div
          role="alert"
          className="grid justify-items-center gap-3 rounded-2xl border bg-card p-8"
        >
          <p className="text-sm text-muted-foreground">Não consegui carregar as tarefas agora.</p>
          <Button variant="outline" className="h-11" onClick={() => void banco.recarregar()}>
            Tentar de novo
          </Button>
        </div>
      ) : prefs.visao === "quadro" ? (
        <QuadroDaAgencia
          tarefas={visiveis}
          banco={banco}
          equipe={equipe}
          contexto={contexto}
          aoAbrir={abrir}
        />
      ) : prefs.visao === "calendario" ? (
        <div className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
          <Calendario
            tarefas={visiveis}
            opcoes={banco.opcoes}
            fuso={fuso}
            tag={tag}
            hoje={hoje}
            podeEditar
            estiloDe={(t) =>
              estiloDaTagDoCliente(clientes.find((c) => c.id === t.organization_id)!.cor)
            }
            aoMudarPrazo={(t, due_date) => banco.editar(t, { due_date })}
            aoCriarNoDia={(dia) => criar({ cliente, dia })}
            aoAbrir={abrir}
          />
        </div>
      ) : grupos.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-2xl border bg-card px-4 py-12 text-center shadow-sm">
          <span className="grid size-12 place-items-center rounded-full bg-success-bg text-success-fg">
            <CheckCircle size={28} aria-hidden />
          </span>
          <p className="font-medium">
            {filtrando ? "Nada com esses filtros" : "Nenhuma tarefa por aqui"}
          </p>
          {filtrando ? (
            <Button
              variant="outline"
              className="mt-1 h-11"
              onClick={() => {
                setBusca("");
                setCliente("");
                mudar({ responsavel: "todas" });
              }}
            >
              Limpar filtros
            </Button>
          ) : null}
        </div>
      ) : (
        grupos.map((g) => (
          <Grupo
            key={`${prefs.por}:${g.id}`}
            grupo={g}
            aoCriar={
              prefs.por === "cliente"
                ? () => criar({ cliente: g.id })
                : g.id === "hoje"
                  ? () => criar({ cliente, dia: hoje })
                  : undefined
            }
            linha={(t) => (
              <LinhaDaTarefa
                key={t.id}
                tarefa={t}
                cliente={clientes.find((c) => c.id === t.organization_id)}
                banco={banco}
                membros={equipe[t.organization_id] ?? []}
                contexto={contexto}
                semCliente={prefs.por === "cliente"}
                aoAbrir={abrir}
                aoApagar={apagar}
              />
            )}
          />
        ))
      )}
      {janelas}
    </div>
  );
}

function Grupo({
  grupo,
  linha,
  aoCriar,
}: {
  grupo: GrupoDeTarefas;
  linha: (t: Tarefa) => React.ReactNode;
  aoCriar?: () => void;
}) {
  const [aberto, setAberto] = useState(true);
  const [quantas, setQuantas] = useState(POR_VEZ);
  const resto = grupo.tarefas.length - quantas;
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex items-center gap-1 px-2 md:px-3">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAberto((a) => !a)}
            className="flex min-h-12 w-full items-center gap-2 text-left text-base font-semibold"
          >
            <CaretDown
              size={16}
              weight="bold"
              aria-hidden
              className={cn(
                "shrink-0 text-muted-foreground transition-transform",
                !aberto && "-rotate-90",
              )}
            />
            {grupo.cor ? (
              <span
                aria-hidden
                style={{ backgroundColor: grupo.cor }}
                className="size-3 shrink-0 rounded-full"
              />
            ) : null}
            <span className={cn("truncate", grupo.id === "atrasadas" && "text-error-fg")}>
              {grupo.titulo}
            </span>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {grupo.tarefas.length}
            </span>
          </button>
        </h2>
        {aoCriar ? (
          <button
            type="button"
            onClick={aoCriar}
            aria-label={`Nova tarefa em ${grupo.titulo}`}
            className="grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Plus size={18} aria-hidden />
          </button>
        ) : null}
      </div>
      {aberto ? (
        <>
          <div
            aria-hidden
            className={cn(
              "hidden gap-2 border-y bg-secondary/40 px-3 py-1.5 text-xs font-medium text-muted-foreground md:grid",
              COLUNAS_DA_LISTA,
            )}
          >
            <span />
            <span className="pl-1.5">Tarefa</span>
            <span>Cliente</span>
            <span>Status</span>
            <span className="pl-2">Prazo</span>
            <span>Prioridade</span>
            <span className="text-center">Quem</span>
            <span />
          </div>
          <ul className="divide-y max-md:border-t">{grupo.tarefas.slice(0, quantas).map(linha)}</ul>
          {resto > 0 ? (
            <button
              type="button"
              onClick={() => setQuantas((q) => q + POR_VEZ)}
              className="min-h-11 w-full border-t text-sm font-medium text-primary hover:bg-secondary"
            >
              Mostrar mais {Math.min(POR_VEZ, resto)}
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
