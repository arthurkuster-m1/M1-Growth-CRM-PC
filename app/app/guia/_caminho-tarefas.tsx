"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { useCriarTarefasDoCaminho } from "@/hooks/guia/useCaminhoDoGuia";
import type { RespostaDaTrilha, TarefaDaAcao } from "@/hooks/guia/useTrilhaDoGuia";
import {
  NOME_DO_GRUPO,
  NOME_DO_SERVICO,
  PRAZO_DA_ETAPA,
  jaCriada,
  type Caminho,
  type EtapaDoCaminho,
  type GrupoDaTarefa,
  type Servico,
  type TarefaDoCaminho,
} from "@/lib/guia/caminho";
import { comRetornoAoGuia } from "@/lib/guia/retorno";
import { somarDias } from "@/lib/guia/trilha-calculos";
import { estiloDaEtiqueta } from "@/lib/motor/cores";
import { CaretDown, Check, CheckCircle, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const COR_DO_GRUPO: Record<GrupoDaTarefa, Parameters<typeof estiloDaEtiqueta>[0]> = {
  base: "brown",
  oferta: "purple",
  anuncios: "blue",
  conhecidos: "green",
  conteudo: "pink",
  fria: "orange",
  vendas: "orange",
  clientes: "pink",
  medir: "yellow",
};

const ETAPAS: ReadonlyArray<readonly [EtapaDoCaminho, string]> = [
  [1, "Semana 1"],
  [2, "Semana 2"],
  [3, "Semanas 3 e 4"],
];

const QUEM = { agencia: "Agência", cliente: "Cliente", ambos: "Agência e cliente" } as const;

const hoje = (): string => new Date().toLocaleDateString("sv-SE");
const diaEMes = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
const quantas = (n: number) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`;

/**
 * As tarefas do caminho, por semana. A pessoa vê tudo, tira o que não quer e cria em Tarefas com um
 * clique: nada nasce sem aprovação. O que o contrato não cobre fica à parte, desmarcado.
 */
export function TarefasDoCaminho({
  caminho,
  trilha,
}: {
  caminho: Caminho;
  trilha: RespostaDaTrilha;
}) {
  const criar = useCriarTarefasDoCaminho();
  const [inicio, setInicio] = useState(hoje);
  // Só guarda o que a pessoa mudou do padrão (contratada = marcada; fora do contrato = desmarcada).
  const [trocadas, setTrocadas] = useState<ReadonlySet<string>>(new Set());

  const vinculo = (t: TarefaDoCaminho): TarefaDaAcao | undefined => trilha.tarefas[t.id];
  const existe = (t: TarefaDoCaminho) => jaCriada(t, vinculo(t));
  const marcada = (t: TarefaDoCaminho) => !existe(t) && t.contratada !== trocadas.has(t.id);
  const alternar = (id: string) =>
    setTrocadas((x) => {
      const y = new Set(x);
      if (!y.delete(id)) y.add(id);
      return y;
    });

  const doContrato = caminho.tarefas.filter((t) => t.contratada);
  const fora = caminho.tarefas.filter((t) => !t.contratada);
  const escolhidas = caminho.tarefas.filter(marcada);
  const criadas = caminho.tarefas.filter((t) => vinculo(t)?.taskId);
  const prontas = criadas.filter((t) => vinculo(t)?.status === "done");
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(inicio);
  const servicosFora = [...new Set(fora.map((t) => t.servico!))];

  const enviar = () =>
    criar.mutate(
      { inicio, tarefas: escolhidas.map((t) => t.id) },
      {
        onSuccess: (r) => {
          setTrocadas(new Set());
          toast.success(
            r.criadas.length === 0
              ? "Nenhuma tarefa nova: o caminho mudou. Confira a lista."
              : `${quantas(r.criadas.length)} em Tarefas.`,
          );
        },
        onError: (e) =>
          toast.error(e instanceof Error && e.message ? e.message : "Não foi possível criar."),
      },
    );

  const cartao = (t: TarefaDoCaminho) => (
    <CartaoDaTarefa
      key={t.id}
      tarefa={t}
      vinculo={vinculo(t)}
      criada={existe(t)}
      marcada={marcada(t)}
      aoAlternar={() => alternar(t.id)}
    />
  );

  return (
    <section
      aria-label="Tarefas do caminho"
      className="grid gap-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid gap-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            O que fazer nas próximas 4 semanas
          </h2>
          <p className="text-base text-muted-foreground">
            Desmarque o que não quiser e crie tudo de uma vez.
          </p>
        </div>
        {criadas.length > 0 ? (
          <div className="grid w-full gap-1.5 sm:w-56">
            <span className="flex justify-between text-base">
              <span>Prontas</span>
              <b className="tabular-nums">
                {prontas.length} de {criadas.length}
              </b>
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
              <span
                className="block h-full rounded-full bg-success"
                style={{ width: `${(100 * prontas.length) / criadas.length}%` }}
              />
            </span>
          </div>
        ) : null}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        {ETAPAS.map(([etapa, nome]) => {
          const lista = doContrato.filter((t) => t.etapa === etapa);
          return (
            <section key={etapa} aria-label={nome} className="grid content-start gap-2.5">
              <h3 className="flex items-baseline justify-between gap-2 border-b-2 border-primary pb-2">
                <span className="text-lg font-semibold">{nome}</span>
                {dataValida ? (
                  <span className="text-sm text-muted-foreground">
                    até {diaEMes(somarDias(inicio, PRAZO_DA_ETAPA[etapa]))}
                  </span>
                ) : null}
              </h3>
              {lista.length > 0 ? (
                <ul className="grid gap-2.5">{lista.map(cartao)}</ul>
              ) : (
                <p className="rounded-2xl bg-secondary p-4 text-base text-muted-foreground">
                  Nada novo aqui: termine as semanas anteriores.
                </p>
              )}
            </section>
          );
        })}
      </div>

      {fora.length > 0 ? (
        <section
          aria-label="Fora do contrato"
          className="grid gap-4 rounded-2xl border border-dashed p-4 sm:p-5"
        >
          <div className="grid gap-1">
            <h3 className="text-lg font-semibold">O plano precisa, mas não foi contratado</h3>
            <p className="text-base text-muted-foreground">
              Ofereça como ampliação do serviço ou combine que o cliente faz:{" "}
              {servicosFora.map((s: Servico) => NOME_DO_SERVICO[s].toLowerCase()).join(", ")}.
              Marque o que for entrar.
            </p>
          </div>
          <ul className="grid items-start gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {fora.map(cartao)}
          </ul>
        </section>
      ) : null}

      {trilha.tarefasDisponivel ? (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-end justify-between gap-3 rounded-2xl border bg-card p-3 shadow-lg sm:p-4">
          <label className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-base font-medium">
            Começar em
            <input
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className="min-h-11 rounded-xl border bg-background px-3 text-base"
            />
          </label>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            {criadas.length > 0 ? (
              <Link
                href="/app/tarefas"
                className="inline-flex min-h-12 items-center rounded-xl border px-4 text-base font-medium"
              >
                Ver em Tarefas
              </Link>
            ) : null}
            <button
              type="button"
              onClick={enviar}
              disabled={escolhidas.length === 0 || !dataValida || criar.isPending}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50 sm:flex-none"
            >
              <Plus size={18} weight="bold" aria-hidden />
              {criar.isPending ? "Criando…" : `Criar ${quantas(escolhidas.length)}`}
            </button>
          </div>
        </div>
      ) : (
        <p className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Para criar as tarefas, o banco precisa da migration 0709. Peça para aplicá-la na VPS.
        </p>
      )}
    </section>
  );
}

function CartaoDaTarefa({
  tarefa: t,
  vinculo,
  criada,
  marcada,
  aoAlternar,
}: {
  tarefa: TarefaDoCaminho;
  vinculo?: TarefaDaAcao;
  criada: boolean;
  marcada: boolean;
  aoAlternar: () => void;
}) {
  const [aberta, setAberta] = useState(false);
  const pronta = vinculo?.status === "done";
  return (
    <li
      className={cn(
        "rounded-2xl border transition-colors",
        criada ? "bg-secondary" : marcada ? "bg-card shadow-sm" : "bg-card opacity-70",
      )}
    >
      <div className="flex items-start gap-1 p-2">
        {criada ? (
          <span className="grid size-11 shrink-0 place-items-center text-success-fg">
            {pronta ? (
              <CheckCircle size={24} weight="fill" aria-hidden />
            ) : (
              <Check size={20} weight="bold" aria-hidden />
            )}
          </span>
        ) : (
          <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
            <input
              type="checkbox"
              checked={marcada}
              onChange={aoAlternar}
              aria-label={t.titulo}
              className="size-5 accent-primary"
            />
          </label>
        )}
        <button
          type="button"
          aria-expanded={aberta}
          onClick={() => setAberta((x) => !x)}
          className="flex min-w-0 flex-1 items-start gap-2 py-2 pr-2 text-left"
        >
          <span className="grid min-w-0 flex-1 gap-2">
            <span
              className={cn(
                "text-base leading-snug font-semibold",
                pronta && "text-muted-foreground line-through",
              )}
            >
              {t.titulo}
            </span>
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              <span
                className="rounded-full px-2.5 py-0.5 font-medium"
                style={estiloDaEtiqueta(COR_DO_GRUPO[t.grupo])}
              >
                {NOME_DO_GRUPO[t.grupo]}
              </span>
              {criada ? (pronta ? "Pronta" : "Já está em Tarefas") : QUEM[t.quem]}
            </span>
          </span>
          <CaretDown
            size={18}
            aria-hidden
            className={cn("mt-1 shrink-0 transition-transform", aberta && "rotate-180")}
          />
        </button>
      </div>
      {aberta ? (
        <div className="grid gap-3 border-t p-4 text-base leading-relaxed">
          <p>
            <b>Por quê:</b> {t.porque}
          </p>
          <p className="whitespace-pre-line text-muted-foreground">{t.como}</p>
          {t.onde ? (
            <Link
              href={
                t.onde.href.startsWith("/app/guia?")
                  ? t.onde.href
                  : comRetornoAoGuia(t.onde.href, "caminho")
              }
              className="inline-flex min-h-11 w-fit items-center rounded-xl border px-4 font-medium text-primary hover:bg-accent-soft"
            >
              Abrir {t.onde.rotulo}
            </Link>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
