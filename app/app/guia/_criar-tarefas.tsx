"use client";

import { useState, type ReactNode } from "react";

import { CelulaDeCliente } from "@/app/app/tarefas/_components/CelulaDeCliente";
import { CelulaDePropriedade } from "@/app/app/tarefas/_components/CelulaDePropriedade";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { TarefaEscolhida } from "@/hooks/guia/useTrilhaDoGuia";
import { usePropriedadesDaTarefa } from "@/hooks/tarefas/usePropriedadesDaTarefa";
import type { TarefaParaCriar } from "@/lib/guia/trilha-tarefas";
import { deCampoLocal } from "@/lib/motor/datas-do-campo";
import type { PropriedadeDaTarefa } from "@/lib/tarefas/propriedades";
import type { Tarefa } from "@/lib/tarefas/tipos";
import { CaretDown, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import {
  CelulaDePrazo,
  CelulaDePrioridade,
  CelulaDeResponsavel,
  CelulaDeStatus,
  mudancaDeStatus,
  useDadosDasTarefas,
  type DadosDasTarefas,
} from "./_tarefa-celulas";
import { ajusteDoRascunho } from "./_tarefa-popup";

export interface ItemParaCriar extends TarefaParaCriar {
  /** Já vem marcada? */
  marcada: boolean;
  /** Uma linha embaixo do título ("Toda semana", "Quando houver demanda"). */
  nota?: string;
  /** O que o app já viu começado nasce em andamento; sem isto, nasce a fazer. */
  emAndamento?: boolean;
}

export interface GrupoParaCriar {
  nome: string;
  itens: ItemParaCriar[];
}

const LADOS = [
  { id: "agencia", rotulo: "Agência", cor: "blue" },
  { id: "cliente", rotulo: "Cliente", cor: "orange" },
] as const;

const quantas = (n: number) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`;

/**
 * O POP-UP DE CRIAR TAREFAS: a pessoa marca quais entram e já preenche cada uma (prazo, responsável,
 * status e, em "Mais", todas as outras propriedades de Tarefas). Nada nasce sem o clique em "Criar". O
 * que ela mudar numa linha fica, mesmo que depois troque a data de início.
 */
export function CriarTarefas({
  titulo,
  descricao,
  rotuloDoInicio,
  inicio,
  aoMudarInicio,
  grupos,
  avisos,
  criando,
  aoCriar,
  aoFechar,
}: {
  titulo: string;
  descricao: string;
  rotuloDoInicio: string;
  /** YYYY-MM-DD */
  inicio: string;
  aoMudarInicio: (d: string) => void;
  grupos: GrupoParaCriar[];
  avisos?: ReactNode;
  criando: boolean;
  aoCriar: (escolhidas: TarefaEscolhida[]) => void;
  aoFechar: () => void;
}) {
  const dados = useDadosDasTarefas();
  const { propriedades } = usePropriedadesDaTarefa();
  // Só guarda o que a pessoa mudou: o resto segue o plano.
  const [trocadas, setTrocadas] = useState<ReadonlySet<string>>(new Set());
  const [mudancas, setMudancas] = useState<Readonly<Record<string, Partial<Tarefa>>>>({});

  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(inicio);
  const itens = grupos.flatMap((g) => g.itens);
  const marcada = (i: ItemParaCriar) => i.marcada !== trocadas.has(i.acaoId);
  const escolhidas = itens.filter(marcada);

  const marcar = (lista: ItemParaCriar[], valor: boolean) =>
    setTrocadas((antes) => {
      const novo = new Set(antes);
      for (const i of lista) {
        if (i.marcada === valor) novo.delete(i.acaoId);
        else novo.add(i.acaoId);
      }
      return novo;
    });
  const mudar = (ids: string[], m: Partial<Tarefa>) =>
    setMudancas((antes) => {
      const novo = { ...antes };
      for (const id of ids) novo[id] = { ...novo[id], ...m };
      return novo;
    });
  /** A tarefa como nasceria agora: o que o plano sugere, com o que a pessoa mudou por cima. */
  const comoNasce = (i: ItemParaCriar): Partial<Tarefa> => ({
    title: i.titulo,
    // Só a data, sem hora, no fuso da empresa: vale o dia inteiro.
    due_date: i.prazo ? deCampoLocal(`${i.prazo}T00:00`, dados.fuso) : null,
    priority: "medium",
    status: i.emAndamento ? "in_progress" : "pending",
    assigned_to: null,
    cronograma_lado: i.lado,
    description: i.descricao,
    ...mudancas[i.acaoId],
  });

  const criar = () =>
    aoCriar(
      escolhidas.map((i) => ({
        id: i.acaoId,
        ajuste: ajusteDoRascunho({
          ...(i.emAndamento ? { status: "in_progress" as const } : {}),
          ...mudancas[i.acaoId],
          due_date: comoNasce(i).due_date ?? null,
        }),
      })),
    );

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && !criando && aoFechar()}>
      <DialogContent
        // O foco vai para a janela: no campo de data, o celular abriria o calendário sozinho.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0"
      >
        <div className="grid gap-2 border-b px-4 pt-5 pb-3 sm:gap-4 sm:px-6 sm:pb-4">
          <div className="grid gap-1 pr-10">
            <DialogTitle className="text-xl font-bold tracking-tight sm:text-2xl">
              {titulo}
            </DialogTitle>
            <DialogDescription className="text-base max-sm:text-sm">{descricao}</DialogDescription>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <label className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-base font-medium">
              {rotuloDoInicio}
              <input
                type="date"
                value={inicio}
                onChange={(e) => aoMudarInicio(e.target.value)}
                className="min-h-11 rounded-xl border bg-background px-3 text-base"
              />
            </label>
            <div className="flex min-h-11 items-center gap-1 text-base font-medium whitespace-nowrap">
              Responsável por todas
              <div className="w-40 [&_button]:min-h-11">
                <CelulaDeResponsavel
                  dados={dados}
                  valor={responsavelComum(escolhidas, mudancas)}
                  podeEditar={escolhidas.length > 0}
                  rotulo="Responsável por todas as marcadas"
                  aoEscolher={(assigned_to) =>
                    mudar(
                      escolhidas.map((i) => i.acaoId),
                      { assigned_to },
                    )
                  }
                />
              </div>
            </div>
          </div>
          {avisos}
          {dataValida ? null : (
            <p
              role="alert"
              className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg"
            >
              Escolha uma data de início válida.
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-secondary/50 p-3 sm:p-5">
          {grupos
            .filter((g) => g.itens.length > 0)
            .map((g) => {
              const doGrupo = g.itens.filter(marcada).length;
              return (
                <section
                  key={g.nome}
                  aria-label={g.nome}
                  className="shrink-0 overflow-hidden rounded-2xl border bg-card shadow-sm"
                >
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b px-3 py-2 sm:px-4">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-primary"
                      checked={doGrupo === g.itens.length}
                      ref={(el) => {
                        if (el) el.indeterminate = doGrupo > 0 && doGrupo < g.itens.length;
                      }}
                      onChange={(e) => marcar(g.itens, e.target.checked)}
                      aria-label={`Marcar tudo: ${g.nome}`}
                    />
                    <span className="flex-1 text-base font-semibold">{g.nome}</span>
                    <span className="text-sm text-muted-foreground">
                      {doGrupo} de {g.itens.length}
                    </span>
                  </label>
                  <ul className="divide-y">
                    {g.itens.map((i) => (
                      <LinhaParaCriar
                        key={i.acaoId}
                        item={i}
                        tarefa={comoNasce(i)}
                        marcada={marcada(i)}
                        dados={dados}
                        propriedades={propriedades}
                        aoMarcar={(v) => marcar([i], v)}
                        aoMudar={(m) => {
                          mudar([i.acaoId], m);
                          // Quem preenche uma linha quer que ela entre.
                          if (!marcada(i)) marcar([i], true);
                        }}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          {itens.length === 0 ? (
            <p className="rounded-2xl border bg-card p-4 text-base text-muted-foreground">
              Não há tarefa nova para criar aqui: todas já estão em Tarefas ou já foram concluídas.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-6">
          <span role="status" className="text-base text-muted-foreground">
            {escolhidas.length} de {itens.length} marcadas
          </span>
          <div className="flex flex-1 justify-end gap-2">
            <button
              type="button"
              onClick={aoFechar}
              disabled={criando}
              className="inline-flex min-h-12 items-center rounded-xl border px-4 text-base font-medium hover:bg-secondary disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={criar}
              disabled={escolhidas.length === 0 || !dataValida || criando}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Plus size={18} weight="bold" aria-hidden />
              {criando ? "Criando…" : `Criar ${quantas(escolhidas.length)}`}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** O responsável que todas as marcadas têm em comum (nenhum, se variam). */
function responsavelComum(
  itens: ItemParaCriar[],
  mudancas: Readonly<Record<string, Partial<Tarefa>>>,
): string | null {
  const ids = new Set(itens.map((i) => mudancas[i.acaoId]?.assigned_to ?? null));
  return ids.size === 1 ? [...ids][0]! : null;
}

function LinhaParaCriar({
  item,
  tarefa: t,
  marcada,
  dados,
  propriedades,
  aoMarcar,
  aoMudar,
}: {
  item: ItemParaCriar;
  tarefa: Partial<Tarefa>;
  marcada: boolean;
  dados: DadosDasTarefas;
  propriedades: PropriedadeDaTarefa[];
  aoMarcar: (valor: boolean) => void;
  aoMudar: (m: Partial<Tarefa>) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const nome = item.titulo;
  const lado = LADOS.find((l) => l.id === t.cronograma_lado);
  return (
    <li className={cn("transition-opacity", !marcada && !aberta && "opacity-60")}>
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-x-1 px-1 py-1.5 sm:px-2 lg:grid-cols-[2.75rem_minmax(0,1fr)_9.5rem_10.5rem_9rem_2.75rem]">
        <label className="grid size-11 cursor-pointer place-items-center">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={marcada}
            onChange={(e) => aoMarcar(e.target.checked)}
            aria-label={nome}
          />
        </label>
        <div className="min-w-0">
          <textarea
            rows={1}
            maxLength={255}
            value={t.title ?? ""}
            aria-label={`Título: ${nome}`}
            onChange={(e) => aoMudar({ title: e.target.value.replace(/\n/g, " ") })}
            className="block field-sizing-content w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-base leading-snug font-medium hover:border-border focus:border-primary/50 focus:bg-background focus:outline-hidden"
          />
          {item.nota ? (
            <span className="block px-2 text-sm text-muted-foreground">{item.nota}</span>
          ) : null}
        </div>
        <button
          type="button"
          aria-expanded={aberta}
          aria-label={`Mais propriedades: ${nome}`}
          title="Mais propriedades"
          onClick={() => setAberta((v) => !v)}
          className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary lg:order-last"
        >
          <CaretDown
            size={18}
            aria-hidden
            className={cn("transition-transform", aberta && "rotate-180")}
          />
        </button>
        <div className="col-span-3 flex flex-wrap items-center gap-x-2 pl-11 lg:contents [&_button]:min-h-11">
          <div className="min-w-0 max-lg:max-w-40">
            <CelulaDePrazo
              dados={dados}
              valor={t.due_date ?? null}
              podeEditar
              rotulo={`Prazo: ${nome}`}
              vazio="Sem prazo"
              aoSalvar={(due_date) => aoMudar({ due_date })}
            />
          </div>
          <div className="min-w-0 max-lg:max-w-44">
            <CelulaDeResponsavel
              dados={dados}
              valor={t.assigned_to ?? null}
              podeEditar
              rotulo={`Responsável: ${nome}`}
              aoEscolher={(assigned_to) => aoMudar({ assigned_to })}
            />
          </div>
          <CelulaDeStatus
            dados={dados}
            tarefa={{ status: t.status ?? "pending", status_option_id: t.status_option_id }}
            podeEditar
            rotulo={`Status: ${nome}`}
            aoEscolher={(o) => aoMudar(mudancaDeStatus(o).local)}
          />
        </div>
      </div>
      {aberta ? (
        <div className="grid gap-4 border-t bg-secondary/40 px-4 py-4 sm:pl-14">
          <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2 [&_button]:min-h-11">
            <Campo nome="Prioridade">
              <CelulaDePrioridade
                valor={t.priority ?? "medium"}
                rotulo={`Prioridade: ${nome}`}
                aoEscolher={(priority) => aoMudar({ priority })}
              />
            </Campo>
            <Campo nome="Início">
              <CelulaDePrazo
                dados={dados}
                valor={t.start_date ?? null}
                situacao="done"
                podeEditar
                rotulo={`Início: ${nome}`}
                aoSalvar={(start_date) => aoMudar({ start_date })}
              />
            </Campo>
            <Campo nome="Quem faz">
              <SeletorDeOpcao
                opcoes={LADOS}
                valorId={lado?.id}
                podeEditar
                rotulo={`Quem faz: ${nome}`}
                aoEscolher={(id) => aoMudar({ cronograma_lado: id as "agencia" | "cliente" })}
                aoLimpar={() => aoMudar({ cronograma_lado: null })}
              >
                {lado ? (
                  <Etiqueta cor={lado.cor} className="text-sm">
                    {lado.rotulo}
                  </Etiqueta>
                ) : (
                  <span className="text-sm text-text-subtle">Os dois</span>
                )}
              </SeletorDeOpcao>
            </Campo>
            <Campo nome="Cliente">
              <CelulaDeCliente
                contactId={t.contact_id ?? null}
                nome={t.cliente_nome}
                organizacao={dados.organizacao}
                podeEditar
                aoEscolher={(c) => aoMudar({ contact_id: c.id, cliente_nome: c.nome })}
              />
            </Campo>
            {propriedades.map((p) => (
              <Campo key={p.id} nome={p.name}>
                <CelulaDePropriedade
                  propriedade={p}
                  valor={t.custom_fields?.[p.id]}
                  podeEditar
                  podeConfigurar={false}
                  tag={dados.tag}
                  aoSalvar={(v) => aoMudar({ custom_fields: { ...t.custom_fields, [p.id]: v } })}
                  aoMudarOpcoes={() => undefined}
                />
              </Campo>
            ))}
          </div>
          <label className="grid gap-1.5 text-sm text-muted-foreground">
            Descrição
            <textarea
              value={t.description ?? ""}
              onChange={(e) => aoMudar({ description: e.target.value })}
              className="field-sizing-content max-h-72 min-h-24 w-full rounded-xl border bg-background px-3 py-2 text-base text-foreground"
            />
          </label>
        </div>
      ) : null}
    </li>
  );
}

function Campo({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-2">
      <span className="truncate text-sm text-muted-foreground" title={nome}>
        {nome}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
