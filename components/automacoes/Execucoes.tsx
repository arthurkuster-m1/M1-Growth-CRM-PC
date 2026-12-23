"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDetalheDaExecucao,
  useDetalheDaRodada,
  useExecucoes,
} from "@/hooks/automacoes/useAutomacoes";
import { abrirDesenho, type NoDoEditor } from "@/lib/automation/editor-de-fluxo";
import type {
  DetalheDaExecucao,
  ExecucaoDeAutomacao,
  OrigemDaExecucao,
  PassoExecutado,
  ResultadoDoPasso,
  RodadaDeAutomacao,
  SituacaoDaExecucao,
} from "@/lib/automation/leitura-das-automacoes";
import {
  rotuloDoCampo,
  tipoDoPasso,
  variaveisDoPasso,
  type Variavel,
} from "@/lib/automation/variaveis";
import type { FlowGraph } from "@/lib/followup/graph-schema";
import { ArrowLeft, CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { DadosDoLead, Grupo, ListaDeVariaveis } from "./Dados";
import { aparenciaDo } from "./editor/aparencia";
import { Quadro, type AparenciaDoNo } from "./editor/Quadro";
import { Icone } from "./icones";
import { quando } from "./quando";

const SITUACAO: Record<SituacaoDaExecucao, { rotulo: string; cor: string }> = {
  concluida: { rotulo: "Concluída", cor: "bg-success-bg text-success-fg" },
  andando: { rotulo: "Andando", cor: "bg-info-bg text-info-fg" },
  esperando: { rotulo: "Esperando", cor: "bg-warning-bg text-warning-fg" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
  parada: { rotulo: "Parada", cor: "bg-secondary text-muted-foreground" },
};

const PASSO: Record<ResultadoDoPasso, { rotulo: string; cor: string }> = {
  ok: { rotulo: "Feito", cor: "bg-success-bg text-success-fg" },
  pulou: { rotulo: "Pulou", cor: "bg-warning-bg text-warning-fg" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
  esperando: { rotulo: "Esperando", cor: "bg-info-bg text-info-fg" },
};

const TOM: Record<RodadaDeAutomacao["tom"], { rotulo: string; cor: string }> = {
  ok: { rotulo: "Rodou", cor: "bg-success-bg text-success-fg" },
  nada: { rotulo: "Não começou", cor: "bg-secondary text-foreground" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
};

const ORIGEM: Record<OrigemDaExecucao, string> = {
  gatilho: "Pelo gatilho",
  manual: "Executada à mão",
  rotina: "Pela rotina",
  teste: "Teste de um passo",
};

type Item = { tipo: "execucao"; e: ExecucaoDeAutomacao } | { tipo: "rodada"; e: RodadaDeAutomacao };

/** Tudo o que as automações fizeram, inclusive as vezes em que rodaram e não acharam ninguém. */
export function Execucoes({ automacaoId }: { automacaoId?: string }) {
  const { data, isLoading, isError } = useExecucoes(automacaoId);
  const [escolhida, setEscolhida] = useState<string | null>(null);

  const itens = useMemo<Item[]>(
    () =>
      [
        ...(data?.execucoes ?? []).map((e) => ({ tipo: "execucao" as const, e })),
        ...(data?.rodadas ?? []).map((e) => ({ tipo: "rodada" as const, e })),
      ].sort((a, b) => b.e.comecou.localeCompare(a.e.comecou)),
    [data],
  );

  if (isLoading) return <Skeleton className="h-48 w-full rounded-2xl" />;
  if (isError || !data) {
    return (
      <p role="alert" className="rounded-2xl border border-border bg-card p-6 text-sm">
        Não foi possível carregar as execuções agora. A lista tenta de novo sozinha.
      </p>
    );
  }
  if (itens.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="font-semibold">Nenhuma execução ainda</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Quando o gatilho acontecer com a automação ligada, ou quando você clicar em «Executar»,
          cada passo aparece aqui com os dados que passaram por ele.
        </p>
      </div>
    );
  }

  // Na tela larga a mais recente já abre ao lado; no celular a lista vem primeiro.
  const aberta = itens.find((i) => i.e.id === escolhida) ?? itens[0]!;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <ul
        aria-label="Execuções"
        className={cn(
          "divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-0 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto",
          escolhida && "hidden lg:block",
        )}
      >
        {itens.map((i) => (
          <li key={i.e.id}>
            <Linha
              i={i}
              mostrarNome={!automacaoId}
              aberta={i === aberta}
              onAbrir={() => setEscolhida(i.e.id)}
            />
          </li>
        ))}
      </ul>
      <section
        aria-label="Detalhe da execução"
        className={cn(
          "min-w-0 rounded-2xl border border-border bg-card",
          !escolhida && "hidden lg:block",
        )}
      >
        <div className="border-b border-border p-2 lg:hidden">
          <Button type="button" variant="ghost" className="h-11" onClick={() => setEscolhida(null)}>
            <ArrowLeft size={18} aria-hidden className="mr-1.5" />
            Todas as execuções
          </Button>
        </div>
        {aberta.tipo === "execucao" ? (
          <DaExecucao key={aberta.e.id} e={aberta.e} />
        ) : (
          <DaRodada key={aberta.e.id} e={aberta.e} />
        )}
      </section>
    </div>
  );
}

function Selinho({ rotulo, cor }: { rotulo: string; cor: string }) {
  return (
    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", cor)}>
      {rotulo}
    </span>
  );
}

function Linha({
  i,
  mostrarNome,
  aberta,
  onAbrir,
}: {
  i: Item;
  mostrarNome: boolean;
  aberta: boolean;
  onAbrir: () => void;
}) {
  const problemas =
    i.tipo === "execucao"
      ? i.e.passos.filter((p) => p.resultado === "falhou" || p.resultado === "pulou").length
      : 0;
  return (
    <button
      type="button"
      aria-current={aberta}
      onClick={onAbrir}
      data-testid={`execucao-${i.e.id}`}
      className={cn(
        "flex min-h-14 w-full flex-col gap-1 border-l-4 border-transparent px-4 py-3 text-left transition-colors hover:bg-secondary/60",
        aberta && "lg:border-primary lg:bg-secondary/60",
      )}
    >
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">
          {i.tipo === "execucao" ? i.e.quem : ORIGEM[i.e.origem]}
        </span>
        <Selinho {...(i.tipo === "execucao" ? SITUACAO[i.e.situacao] : TOM[i.e.tom])} />
      </span>
      {mostrarNome && (
        <span className="truncate text-sm text-muted-foreground">{i.e.automacao.nome}</span>
      )}
      {i.tipo === "rodada" && <span className="line-clamp-2 text-sm">{i.e.resumo}</span>}
      <span className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
        {quando(i.e.comecou)}
        {i.tipo === "execucao" && i.e.origem !== "gatilho" && <span>{ORIGEM[i.e.origem]}</span>}
        {problemas > 0 && (
          <span className="text-warning-fg">
            {problemas === 1 ? "1 passo não saiu" : `${problemas} passos não saíram`}
          </span>
        )}
      </span>
    </button>
  );
}

function Cabecalho({
  titulo,
  automacao,
  detalhe,
  selo,
}: {
  titulo: string;
  automacao: string;
  detalhe: string;
  selo: { rotulo: string; cor: string };
}) {
  return (
    <header className="flex flex-wrap items-start gap-3 border-b border-border p-4">
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-lg font-bold tracking-tight">{titulo}</h3>
        <p className="text-sm text-muted-foreground">
          {automacao}. {detalhe}
        </p>
      </div>
      <Selinho {...selo} />
    </header>
  );
}

function DaExecucao({ e }: { e: ExecucaoDeAutomacao }) {
  const { data, isError } = useDetalheDaExecucao(e.id);
  return (
    <>
      <Cabecalho
        titulo={e.quem}
        automacao={e.automacao.nome}
        detalhe={`${ORIGEM[e.origem]}, ${quando(e.comecou)}`}
        selo={SITUACAO[e.situacao]}
      />
      {data ? (
        <PorDentro d={data} />
      ) : isError ? (
        <p role="alert" className="p-4 text-sm">
          Não foi possível abrir esta execução agora.
        </p>
      ) : (
        <Skeleton className="m-4 h-64 rounded-xl" />
      )}
    </>
  );
}

const nada = () => {};

/** O diagrama que rodou, com o resultado em cada passo, e embaixo os dados que passaram. */
function PorDentro({ d }: { d: DetalheDaExecucao }) {
  // O último é onde parou, ou onde está: é o que se quer ver primeiro.
  const [aberto, setAberto] = useState<number | null>(d.passos.length - 1);
  const desenho = useMemo(
    () => abrirDesenho({ nodes: d.nos, edges: d.setas } as unknown as FlowGraph).desenho,
    [d.nos, d.setas],
  );
  const ultimo = useMemo(() => new Map(d.passos.map((p, i) => [p.noId, i])), [d.passos]);

  const aparencias = useMemo(() => {
    const m = new Map<string, AparenciaDoNo>();
    for (const no of desenho.nos) {
      const p = d.passos[ultimo.get(no.id) ?? -1];
      const base = aparenciaDo(no, null, { etapas: new Map(), nomes: {} });
      m.set(no.id, {
        ...base,
        resumo: p ? (p.explicacao ?? PASSO[p.resultado].rotulo) : "Não passou por aqui",
        resultado: p ? { tom: p.resultado } : null,
        apagado: !p,
      });
    }
    return m;
  }, [desenho, d.passos, ultimo]);

  const percorridas = useMemo(() => {
    const seguidos = new Set(d.passos.slice(1).map((p, i) => `${d.passos[i]!.noId}>${p.noId}`));
    return new Set(
      desenho.setas.filter((s) => seguidos.has(`${s.source}>${s.target}`)).map((s) => s.id),
    );
  }, [desenho.setas, d.passos]);

  return (
    <div>
      {desenho.nos.length > 0 && (
        <div
          className="h-[300px] border-b border-border sm:h-[340px]"
          data-testid="quadro-da-execucao"
        >
          <Quadro
            somenteLeitura
            desenho={desenho}
            aparencias={aparencias}
            selecionado={aberto === null ? null : (d.passos[aberto]?.noId ?? null)}
            setaSelecionada={null}
            percorridas={percorridas}
            onSelecionarSeta={nada}
            onMudar={nada}
            abrir={(id) => setAberto(ultimo.get(id) ?? null)}
            duplicar={nada}
            excluir={nada}
            adicionar={nada}
            soltar={nada}
          />
        </div>
      )}
      <div className="space-y-3 p-4">
        {d.erro && <p className="rounded-xl bg-error-bg p-3 text-sm text-error-fg">{d.erro}</p>}
        {d.passos.length === 0 && (
          <p className="text-sm">Ainda não andou. O próximo passo sai em até um minuto.</p>
        )}
        <ol className="space-y-2">
          {d.passos.map((p, i) => (
            <li key={i}>
              <Passo
                p={p}
                no={d.nos.find((n) => n.id === p.noId) ?? null}
                aberto={aberto === i}
                onAbrir={() => setAberto(aberto === i ? null : i)}
              />
            </li>
          ))}
        </ol>
        {d.proximoPassoEm && (d.situacao === "andando" || d.situacao === "esperando") && (
          <p className="text-sm text-muted-foreground">
            Próximo passo: {quando(d.proximoPassoEm)}.
          </p>
        )}
      </div>
    </div>
  );
}

/** Os valores com o nome que a tela usa; o que o catálogo não conhece aparece com o próprio nome. */
function produzidos(
  p: PassoExecutado,
  no: Pick<NoDoEditor, "type"> & { config: unknown },
): Variavel[] {
  const valores = p.dados?.valores ?? {};
  const conhecidas = variaveisDoPasso({ id: p.noId, tipo: tipoDoPasso(no) }, valores);
  const vistas = new Set(conhecidas.map((v) => v.chave.split(".").at(-1)));
  return [
    ...conhecidas,
    ...Object.entries(valores)
      .filter(([k]) => !vistas.has(k))
      .map(([k, valor]) => ({ chave: k, rotulo: rotuloDoCampo(k), valor })),
  ].filter((v) => v.valor);
}

function Passo({
  p,
  no,
  aberto,
  onAbrir,
}: {
  p: PassoExecutado;
  no: (Pick<NoDoEditor, "type"> & { config: unknown }) | null;
  aberto: boolean;
  onAbrir: () => void;
}) {
  const valores = no ? produzidos(p, no) : [];
  const { entrada = null, saida = null } = p.dados ?? {};
  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={onAbrir}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
      >
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
            PASSO[p.resultado].cor,
          )}
        >
          <Icone nome={p.icone} size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{p.titulo}</span>
          <span className="block text-sm text-muted-foreground">
            {PASSO[p.resultado].rotulo}, {quando(p.quando)}
          </span>
          {p.explicacao && <span className="block text-sm">{p.explicacao}</span>}
        </span>
        <CaretDown
          size={16}
          aria-hidden
          className={cn(
            "shrink-0 text-muted-foreground transition-transform",
            aberto && "rotate-180",
          )}
        />
      </button>
      {aberto && (
        <div className="grid items-start gap-3 border-t border-border bg-secondary/40 p-3 md:grid-cols-2">
          <Grupo titulo="Entrada" detalhe="O lead quando chegou no passo" aberto>
            {entrada ? <DadosDoLead foto={entrada} /> : <SemRegistro />}
          </Grupo>
          <Grupo titulo="Saída" detalhe="O que seguiu para o próximo passo" aberto>
            {valores.length > 0 && <ListaDeVariaveis variaveis={valores} />}
            {saida ? <DadosDoLead foto={saida} /> : valores.length === 0 && <SemRegistro />}
          </Grupo>
        </div>
      )}
    </div>
  );
}

const SemRegistro = () => (
  <p className="p-2 text-sm text-muted-foreground">Sem dados guardados para este passo.</p>
);

function DaRodada({ e }: { e: RodadaDeAutomacao }) {
  const { data, isError } = useDetalheDaRodada(e.id);
  return (
    <>
      <Cabecalho
        titulo={ORIGEM[e.origem]}
        automacao={e.automacao.nome}
        detalhe={quando(e.comecou)}
        selo={TOM[e.tom]}
      />
      <div className="space-y-3 p-4">
        <p className="text-sm">{e.resumo}</p>
        {isError ? (
          <p role="alert" className="text-sm">
            Não foi possível abrir os leads agora.
          </p>
        ) : !data ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          data.leads.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {data.leads.map((l, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.nome}</span>
                  {l.resultado && <Selinho {...PASSO[l.resultado]} />}
                  {l.explicacao && <span className="w-full text-sm">{l.explicacao}</span>}
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </>
  );
}
