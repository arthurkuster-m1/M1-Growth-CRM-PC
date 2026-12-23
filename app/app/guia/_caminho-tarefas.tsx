"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useCriarTarefasDoCaminho } from "@/hooks/guia/useCaminhoDoGuia";
import { useEditarTarefaDoGuia } from "@/hooks/guia/useEditarTarefaDoGuia";
import {
  useReordenarTarefasDoGuia,
  type RespostaDaTrilha,
  type TarefaDaAcao,
  type TarefaEscolhida,
} from "@/hooks/guia/useTrilhaDoGuia";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import {
  NOME_DO_GRUPO,
  NOME_DO_SERVICO,
  PRAZO_DA_ETAPA,
  jaCriada,
  tarefaDoCaminhoParaCriar,
  type Caminho,
  type EtapaDoCaminho,
  type GrupoDaTarefa,
  type Servico,
  type TarefaDoCaminho,
} from "@/lib/guia/caminho";
import { naOrdem } from "@/lib/guia/ordem";
import { comRetornoAoGuia } from "@/lib/guia/retorno";
import { estiloDaEtiqueta } from "@/lib/motor/cores";
import { deCampoLocal } from "@/lib/motor/datas-do-campo";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { SituacaoDaTarefa } from "@/lib/tarefas/tipos";
import { Plus } from "@/lib/ui/icons";

import { CriarTarefas, type ItemParaCriar } from "./_criar-tarefas";
import { mudancaDeStatus, useDadosDasTarefas } from "./_tarefa-celulas";
import { ListaDeTarefas, type LinhaDoGuia } from "./_tarefa-lista";
import { PopupDaTarefa } from "./_tarefa-popup";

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
const quantas = (n: number) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`;

/**
 * As tarefas do caminho, por semana: uma linha por tarefa, com prazo, responsável e status editáveis ali
 * mesmo. "Criar tarefas" abre a escolha: a pessoa marca o que entra e preenche cada uma. O que o contrato
 * não cobre fica à parte e vem desmarcado.
 */
export function TarefasDoCaminho({
  caminho,
  trilha,
}: {
  caminho: Caminho;
  trilha: RespostaDaTrilha;
}) {
  const dados = useDadosDasTarefas();
  const criar = useCriarTarefasDoCaminho();
  const reordenar = useReordenarTarefasDoGuia();
  const [inicio, setInicio] = useState(hoje);
  const [criando, setCriando] = useState(false);
  const [abertaId, setAbertaId] = useState<string | null>(null);

  const vinculo = (t: TarefaDoCaminho): TarefaDaAcao | undefined => trilha.tarefas[t.id];
  const existe = (t: TarefaDoCaminho) => jaCriada(t, vinculo(t));

  const tarefas = naOrdem(caminho.tarefas, trilha.ordem);
  const doContrato = tarefas.filter((t) => t.contratada);
  const fora = tarefas.filter((t) => !t.contratada);
  const criadas = tarefas.filter((t) => vinculo(t)?.taskId);
  const prontas = criadas.filter((t) => vinculo(t)?.status === "done");
  const servicosFora = [...new Set(fora.map((t) => t.servico!))];
  const paraCriar = tarefas.filter((t) => !existe(t));

  const criarUma = (id: string, ajuste: AjusteDaTarefa) =>
    criar.mutateAsync({ inicio: hoje(), tarefas: [id], ajustes: { [id]: ajuste } });
  const editar = useEditarTarefaDoGuia(criarUma);
  /** Tarefa que nasce de um toque na linha: só com o que a pessoa escolheu, sem inventar prazo. */
  const editarOuCriar = (id: string, enviar: AjusteDaTarefa, local = {}) =>
    void editar(id, trilha.tarefas[id]?.taskId ? enviar : { due_date: null, ...enviar }, local);
  const mudarStatus = (id: string, opcao: OpcaoDeStatus) => {
    const semTarefa = !trilha.tarefas[id]?.taskId;
    if (semTarefa && opcao.id === dados.opcoes.find((o) => o.grupo === "pending")?.id) return;
    if (!trilha.tarefasDisponivel) {
      toast.error("Para guardar o andamento, o banco precisa da migration 0709.");
      return;
    }
    const { enviar, local } = mudancaDeStatus(opcao);
    editarOuCriar(id, enviar, local);
  };

  const linhaDe = (t: TarefaDoCaminho): LinhaDoGuia => {
    const v = vinculo(t);
    return {
      id: t.id,
      titulo: t.titulo,
      nota: `${NOME_DO_GRUPO[t.grupo]} · ${QUEM[t.quem]}`,
      situacao: v?.taskId && v.status ? (v.status as SituacaoDaTarefa) : "pending",
      tarefa: v?.taskId ? (v.tarefa ?? null) : null,
    };
  };
  const lista = (rotulo: string, itens: TarefaDoCaminho[]) => (
    <ListaDeTarefas
      rotulo={rotulo}
      linhas={itens.map(linhaDe)}
      dados={dados}
      podeEditar
      podeMudarTarefa={trilha.tarefasDisponivel}
      aoAbrir={setAbertaId}
      aoMudar={(id, enviar) => editarOuCriar(id, enviar, enviar)}
      aoMudarStatus={mudarStatus}
      aoReordenar={
        trilha.ordemDisponivel
          ? (ids) => reordenar.mutate(ids, { onError: showApiError })
          : undefined
      }
    />
  );

  const inicioValido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) ? inicio : hoje();
  const itemDe = (t: TarefaDoCaminho): ItemParaCriar => ({
    ...tarefaDoCaminhoParaCriar(t, inicioValido),
    marcada: t.contratada,
    nota: `${NOME_DO_GRUPO[t.grupo]} · ${QUEM[t.quem]}`,
  });
  const criarEscolhidas = (escolhidas: TarefaEscolhida[]) =>
    criar.mutate(
      {
        inicio: inicioValido,
        tarefas: escolhidas.map((e) => e.id),
        ajustes: Object.fromEntries(escolhidas.map((e) => [e.id, e.ajuste])),
      },
      {
        onSuccess: (r) => {
          setCriando(false);
          if (r.criadas.length === 0)
            toast.info("Nenhuma tarefa nova: o caminho mudou. Confira a lista.");
          else toast.success(`${quantas(r.criadas.length)} em Tarefas.`);
        },
        onError: showApiError,
      },
    );

  const aberta = abertaId ? tarefas.find((t) => t.id === abertaId) : undefined;
  const sugestao = (t: TarefaDoCaminho) => {
    const base = tarefaDoCaminhoParaCriar(t, hoje());
    return {
      title: base.titulo,
      description: base.descricao,
      due_date: base.prazo ? deCampoLocal(`${base.prazo}T00:00`, dados.fuso) : null,
      cronograma_lado: base.lado,
    };
  };
  async function criarDoPopup(id: string, ajuste: AjusteDaTarefa): Promise<boolean> {
    try {
      const { criadas: novas } = await criarUma(id, ajuste);
      toast.success(novas.length > 0 ? "Tarefa criada em Tarefas." : "Esta tarefa já existia.");
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  }

  return (
    <section
      aria-label="Tarefas do caminho"
      className="grid gap-5 rounded-3xl border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid gap-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            O que fazer nas próximas 4 semanas
          </h2>
          <p className="text-base text-muted-foreground">
            Toque no título para ver o que fazer e onde. Prazo, responsável e status se mudam na
            própria linha.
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

      {trilha.tarefasDisponivel ? (
        <div className="flex flex-wrap items-center gap-2">
          {paraCriar.length > 0 ? (
            <button
              type="button"
              onClick={() => setCriando(true)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground sm:flex-none"
            >
              <Plus size={18} weight="bold" aria-hidden />
              Criar tarefas
            </button>
          ) : null}
          {criadas.length > 0 ? (
            <Link
              href="/app/tarefas"
              className="inline-flex min-h-12 items-center rounded-xl border px-4 text-base font-medium"
            >
              Ver em Tarefas
            </Link>
          ) : null}
        </div>
      ) : (
        <p className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Para criar as tarefas, o banco precisa da migration 0709. Peça para aplicá-la na VPS.
        </p>
      )}

      {ETAPAS.map(([etapa, nome]) => {
        const itens = doContrato.filter((t) => t.etapa === etapa);
        const feitas = itens.filter((t) => vinculo(t)?.status === "done").length;
        return (
          <section
            key={etapa}
            aria-label={nome}
            className="overflow-hidden rounded-2xl border bg-card"
          >
            <h3 className="flex items-baseline justify-between gap-2 border-b bg-secondary/60 px-4 py-3">
              <span className="text-lg font-semibold">{nome}</span>
              <span className="text-sm text-muted-foreground">
                {itens.length > 0
                  ? `${feitas} de ${itens.length} prontas`
                  : `até o dia ${PRAZO_DA_ETAPA[etapa]}`}
              </span>
            </h3>
            {itens.length > 0 ? (
              lista(`Tarefas: ${nome}`, itens)
            ) : (
              <p className="p-4 text-base text-muted-foreground">
                Nada novo aqui: termine as semanas anteriores.
              </p>
            )}
          </section>
        );
      })}

      {fora.length > 0 ? (
        <section
          aria-label="Fora do contrato"
          className="overflow-hidden rounded-2xl border border-dashed"
        >
          <div className="grid gap-1 border-b border-dashed p-4">
            <h3 className="text-lg font-semibold">O plano precisa, mas não foi contratado</h3>
            <p className="text-base text-muted-foreground">
              Ofereça como ampliação do serviço ou combine que o cliente faz:{" "}
              {servicosFora.map((s: Servico) => NOME_DO_SERVICO[s].toLowerCase()).join(", ")}.
            </p>
          </div>
          {lista("Tarefas fora do contrato", fora)}
        </section>
      ) : null}

      {criando ? (
        <CriarTarefas
          titulo="Criar as tarefas do caminho"
          descricao="Marque o que entra e preencha o que quiser. Só vai para Tarefas quando você clicar em Criar."
          rotuloDoInicio="Começar em"
          inicio={inicio}
          aoMudarInicio={setInicio}
          grupos={[
            ...ETAPAS.map(([etapa, nome]) => ({
              nome,
              itens: paraCriar.filter((t) => t.contratada && t.etapa === etapa).map(itemDe),
            })),
            {
              nome: "Fora do contrato",
              itens: paraCriar.filter((t) => !t.contratada).map(itemDe),
            },
          ]}
          criando={criar.isPending}
          aoCriar={criarEscolhidas}
          aoFechar={() => setCriando(false)}
        />
      ) : null}
      {aberta ? (
        <PopupDaTarefa
          key={aberta.id}
          tarefa={vinculo(aberta)?.taskId ? (vinculo(aberta)?.tarefa ?? null) : null}
          sugestao={sugestao(aberta)}
          info={<InfoDoCaminho tarefa={aberta} />}
          podeEditar={trilha.tarefasDisponivel}
          aoCriar={(ajuste) => criarDoPopup(aberta.id, ajuste)}
          aoFechar={() => setAbertaId(null)}
        />
      ) : null}
    </section>
  );
}

/** Por que fazer, como e onde: o topo do pop-up de uma tarefa do Caminho. */
function InfoDoCaminho({ tarefa: t }: { tarefa: TarefaDoCaminho }) {
  return (
    <section
      aria-label="O que fazer"
      className="grid shrink-0 gap-3 rounded-2xl border bg-secondary/50 p-4 text-base leading-relaxed"
    >
      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
        <span
          className="inline-flex items-center rounded-full px-3 py-1"
          style={estiloDaEtiqueta(COR_DO_GRUPO[t.grupo])}
        >
          {NOME_DO_GRUPO[t.grupo]}
        </span>
        <span className="inline-flex items-center rounded-full border bg-card px-3 py-1 text-muted-foreground">
          {QUEM[t.quem]}
        </span>
        {t.contratada ? null : (
          <span className="inline-flex items-center rounded-full border bg-card px-3 py-1 text-muted-foreground">
            Fora do contrato
          </span>
        )}
      </div>
      <p>
        <b>Por quê:</b> {t.porque}
      </p>
      <p className="whitespace-pre-line">{t.como}</p>
      {t.onde ? (
        <Link
          href={
            t.onde.href.startsWith("/app/guia?")
              ? t.onde.href
              : comRetornoAoGuia(t.onde.href, "caminho")
          }
          className="inline-flex min-h-11 w-fit items-center rounded-xl border bg-card px-4 font-medium text-primary hover:bg-accent-soft"
        >
          Abrir {t.onde.rotulo}
        </Link>
      ) : null}
    </section>
  );
}
