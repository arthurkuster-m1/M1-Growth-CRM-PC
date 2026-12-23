"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CHAVE_DO_GUIA } from "@/hooks/guia/useDiagnosticoDoGuia";
import {
  CHAVE_DA_TRILHA,
  useAlterarTravaDaFase0,
  useSalvarRespostas,
  useTrilhaDoGuia,
  type EntradaDeResposta,
} from "@/hooks/guia/useTrilhaDoGuia";
import { ApiError } from "@/lib/api/types";
import { formatCentsBRL } from "@/lib/money";
import {
  BLOCOS,
  MOMENTOS,
  OBRIGATORIAS,
  PRINCIPAIS,
  perguntaPorId,
  perguntasDoBloco,
  progressoDosBlocos,
  tratada,
  type BlocoDaFase0,
  type PerguntaDaFase0,
} from "@/lib/guia/onboarding";
import { paraLevantar, presencaQueFalta } from "@/lib/guia/respostas-em-texto";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { CaretDown, Check, Play } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { PerguntaCompleta, aoApertarEnter, primeiroCampoDeTexto } from "./_campo";
import { ModoGuia, inicioDoGuia } from "./_modo-guia";

/**
 * A FASE 0: as perguntas iniciais em três momentos (antes, na reunião e depois), na ordem da conversa
 * (docs/PLANO-TRILHA-FASE-0-E-1-M1.md). Cada resposta salva sozinha. Abrir um bloco leva à primeira
 * pergunta sem resposta dele; o modo guia faz uma pergunta por vez, em tela cheia.
 */
export function Fase0DoGuia() {
  const q = useTrilhaDoGuia();
  const salvarMut = useSalvarRespostas();
  const travaMut = useAlterarTravaDaFase0();
  const qc = useQueryClient();
  const [por, setPor] = useState<"cliente" | "agencia">("agencia");
  const [aberto, setAberto] = useState<BlocoDaFase0 | null>(null);
  /** Em que pergunta o modo guia começa; `null` = fechado. */
  const [guiaDesde, setGuiaDesde] = useState<number | null>(null);
  /** Para onde a tela rola depois de abrir um bloco (`n` muda a cada pedido, mesmo repetido). */
  const [alvo, setAlvo] = useState<{ id: string; n: number } | null>(null);

  // Roda depois que o bloco novo abriu e o antigo fechou: a posição já é a final.
  useEffect(() => {
    if (!alvo) return;
    const el = document.getElementById(alvo.id);
    el?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    // Com o dedo, focar o campo abriria o teclado por cima da pergunta.
    if (window.matchMedia?.("(pointer: coarse)").matches) return;
    primeiroCampoDeTexto(el)?.focus({ preventScroll: true });
  }, [alvo]);

  // As respostas mudam o Perfil do negócio: ao sair daqui, o diagnóstico é relido uma vez.
  useEffect(() => () => void qc.invalidateQueries({ queryKey: CHAVE_DO_GUIA }), [qc]);

  if (q.isLoading) return <div className="h-40 animate-pulse rounded-3xl bg-secondary" aria-busy />;
  if (q.isError || !q.data) {
    const semMigration = q.error instanceof ApiError && q.error.code === "guia_sem_migration";
    return (
      <p
        role="alert"
        className="rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-sm text-warning-fg"
      >
        {semMigration
          ? "O banco ainda não recebeu a atualização da Fase 0 (migration 0708). Peça para aplicá-la na VPS."
          : "Não foi possível carregar as perguntas iniciais."}
      </p>
    );
  }
  const t = q.data;
  if (!t.disponivel) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-sm text-warning-fg"
      >
        O banco ainda não recebeu a atualização da Fase 0 e da trilha (migration 0708). Peça para
        aplicá-la na VPS. Enquanto isso o Guia segue funcionando.
      </p>
    );
  }

  function salvar(id: string, entrada: EntradaDeResposta) {
    const p = perguntaPorId(id);
    const antes = t.respostas[id];
    const comPor = entrada && p?.bloco === "antes" ? { ...entrada, por } : entrada;
    salvarMut.mutate(
      { [id]: comPor },
      {
        onSuccess: () => {
          registrarDesfazer({
            rotulo: p?.rotulo ?? "Resposta",
            desfazer: async () => {
              await salvarMut.mutateAsync({
                [id]: antes ?? null,
              });
              await qc.invalidateQueries({ queryKey: CHAVE_DA_TRILHA });
            },
          });
        },
        onError: () =>
          toast.error("Não foi possível salvar a resposta.", {
            action: { label: "Tentar de novo", onClick: () => salvar(id, entrada) },
          }),
      },
    );
  }

  const faltam = t.faltando.length;
  const progresso = progressoDosBlocos(t.respostas);
  const feitas = PRINCIPAIS.filter((p) => tratada(t.respostas[p.id])).length;
  const pct = Math.round((100 * feitas) / PRINCIPAIS.length);
  const faltantes = t.faltando
    .map((id) => perguntaPorId(id))
    .filter((x): x is PerguntaDaFase0 => !!x);
  const levantar = paraLevantar(t.respostas);
  const presenca = presencaQueFalta(t.respostas);

  /** Abre o bloco já na pergunta certa: a pedida, ou a primeira ainda sem resposta. */
  function abrir(bloco: BlocoDaFase0, perguntaId?: string) {
    const perguntas = perguntasDoBloco(bloco);
    const id =
      perguntaId ?? (perguntas.find((p) => !tratada(t.respostas[p.id])) ?? perguntas[0])?.id ?? "";
    // Na primeira do bloco, o título dele vai junto para o alto da tela.
    const ancora = id === perguntas[0]?.id ? `bloco-${bloco}` : `pergunta-${id}`;
    setAberto(bloco);
    setAlvo((x) => ({ id: ancora, n: (x?.n ?? 0) + 1 }));
  }

  const listaDePerguntas = (titulo: string, perguntas: readonly PerguntaDaFase0[]) => (
    <details className="rounded-xl bg-secondary text-base">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-3 font-medium">
        <span>{titulo}</span>
        <span aria-hidden className="text-muted-foreground">
          ver
        </span>
      </summary>
      <ul className="grid gap-1 px-2 pb-2">
        {perguntas.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => abrir(p.bloco as BlocoDaFase0, p.id)}
              className="min-h-11 w-full rounded-lg px-3 py-2 text-left text-base hover:bg-card"
            >
              {p.rotulo}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );

  return (
    <div className="flex flex-col gap-4">
      {guiaDesde !== null ? (
        <ModoGuia
          inicio={guiaDesde}
          respostas={t.respostas}
          salvar={salvar}
          aoFechar={() => setGuiaDesde(null)}
        />
      ) : null}
      <section
        aria-label="Resumo da Fase 0"
        className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Perguntas iniciais</h2>
            <p className="text-base text-muted-foreground">
              {feitas} de {PRINCIPAIS.length} respondidas · {OBRIGATORIAS.length - faltam} de{" "}
              {OBRIGATORIAS.length} obrigatórias
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGuiaDesde(inicioDoGuia(t.respostas))}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground sm:w-auto"
          >
            <Play size={18} weight="fill" aria-hidden />
            {feitas === 0 ? "Começar o modo guia" : "Continuar no modo guia"}
          </button>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        {faltam === 0 ? (
          <p className="rounded-xl bg-success-bg px-4 py-3 text-base text-success-fg">
            As obrigatórias estão respondidas.
          </p>
        ) : (
          listaDePerguntas(
            faltam === 1 ? "Falta 1 obrigatória" : `Faltam ${faltam} obrigatórias`,
            faltantes,
          )
        )}
        {levantar.length > 0
          ? listaDePerguntas(`Para levantar depois: ${levantar.length} com "Não sei"`, levantar)
          : null}
        {presenca.quer.length > 0 || presenca.nao.length > 0 ? (
          <dl className="grid gap-3 rounded-xl border p-4 text-base sm:grid-cols-2">
            {presenca.quer.length > 0 ? (
              <div>
                <dt className="text-sm text-muted-foreground">Oportunidades: ainda não têm</dt>
                <dd className="font-medium">{presenca.quer.join(", ")}</dd>
              </div>
            ) : null}
            {presenca.nao.length > 0 ? (
              <div>
                <dt className="text-sm text-muted-foreground">Fora do plano: sem interesse</dt>
                <dd className="font-medium">{presenca.nao.join(", ")}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {t.alvo.cacCents !== null || t.alvo.vendasNecessarias !== null ? (
          <dl
            className="grid grid-cols-2 gap-3 rounded-xl border p-4 text-base sm:grid-cols-4"
            aria-label="O alvo do período"
          >
            {[
              ["CAC (CPL ÷ conversão)", t.alvo.cacCents, "dinheiro"],
              ["Vendas necessárias", t.alvo.vendasNecessarias, "numero"],
              ["Leads necessários", t.alvo.leadsNecessarios, "numero"],
              ["Investimento necessário", t.alvo.investimentoNecessarioCents, "dinheiro"],
            ].map(([rotulo, valor, tipo]) => (
              <div key={String(rotulo)}>
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="font-semibold">
                  {valor === null
                    ? "—"
                    : tipo === "dinheiro"
                      ? formatCentsBRL(valor as number)
                      : (valor as number).toLocaleString("pt-BR")}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <label className="flex items-start gap-3 rounded-xl border p-4 text-base">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-primary"
            checked={t.exigida}
            onChange={(e) =>
              travaMut.mutate(e.target.checked, {
                onError: () => toast.error("Não foi possível alterar a trava."),
              })
            }
          />
          <span>
            <span className="font-medium">Exigir estas perguntas antes de liberar o app</span>
            <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
              Até responder, quem administra só vê o Guia. O atendimento segue normal.
            </span>
          </span>
        </label>
        <p className="text-sm text-muted-foreground">
          Cada resposta salva sozinha.{" "}
          <button
            type="button"
            className="min-h-9 font-medium text-primary hover:underline"
            onClick={() => void desfazerUltimo()}
          >
            Desfazer
          </button>
        </p>
      </section>

      <div className="flex flex-col gap-4">
        {MOMENTOS.map((m) => {
          const blocos = BLOCOS.filter((b) => b.momento === m.id);
          return (
            <section
              key={m.id}
              aria-label={m.titulo}
              className="rounded-2xl border bg-card shadow-sm"
            >
              <header className="p-4 sm:px-5">
                <h2 className="text-lg font-semibold">{m.titulo}</h2>
                <p className="text-sm text-muted-foreground">{m.ajuda}</p>
              </header>
              {blocos.map((b) => {
                const prog = progresso.find((x) => x.bloco === b.id)!;
                const aberta = aberto === b.id;
                const completo = prog.respondidas + prog.naoSei === prog.total;
                const perguntas = perguntasDoBloco(b.id);
                const proximo = BLOCOS[BLOCOS.findIndex((x) => x.id === b.id) + 1];
                return (
                  <section
                    key={b.id}
                    id={`bloco-${b.id}`}
                    aria-label={b.titulo}
                    className="scroll-mt-20 border-t"
                  >
                    <h3>
                      <button
                        type="button"
                        aria-expanded={aberta}
                        onClick={() => (aberta ? setAberto(null) : abrir(b.id))}
                        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/50 sm:px-5"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold",
                            completo
                              ? "bg-success-bg text-success-fg"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          {completo ? (
                            <Check size={18} />
                          ) : (
                            prog.total - prog.respondidas - prog.naoSei
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base leading-snug font-semibold">
                            {b.titulo}
                          </span>
                          <span className="block text-sm text-muted-foreground">
                            {prog.respondidas} de {prog.total} respondidas
                            {prog.naoSei > 0 ? ` · ${prog.naoSei} não sei` : ""}
                          </span>
                        </span>
                        <CaretDown
                          size={18}
                          aria-hidden
                          className={cn("shrink-0 transition-transform", aberta && "rotate-180")}
                        />
                      </button>
                    </h3>
                    {aberta ? (
                      <div
                        className="grid gap-3 px-4 pb-5 sm:px-5"
                        onKeyDown={(e) => aoApertarEnter(e, { textoLongoAvanca: false })}
                      >
                        {"ajuda" in b ? (
                          <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed">
                            {b.ajuda}
                          </p>
                        ) : null}
                        {b.id === "antes" ? (
                          <div
                            role="radiogroup"
                            aria-label="Quem está respondendo"
                            className="flex flex-wrap items-center gap-2.5 text-base"
                          >
                            <span className="text-muted-foreground">Quem está respondendo:</span>
                            {(["agencia", "cliente"] as const).map((v) => (
                              <button
                                key={v}
                                type="button"
                                role="radio"
                                aria-checked={por === v}
                                onClick={() => setPor(v)}
                                className={cn(
                                  "min-h-11 rounded-full border px-4 py-2 text-base font-medium",
                                  por === v
                                    ? "border-primary bg-accent-soft text-primary"
                                    : "bg-card",
                                )}
                              >
                                {v === "agencia" ? "Agência" : "Cliente"}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {perguntas.map((p) => (
                          <div
                            key={p.id}
                            id={`pergunta-${p.id}`}
                            className="scroll-mt-20 rounded-xl border p-4 transition-colors focus-within:border-primary"
                          >
                            <PerguntaCompleta p={p} respostas={t.respostas} salvar={salvar} />
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-2.5">
                          {proximo ? (
                            <button
                              type="button"
                              onClick={() => abrir(proximo.id)}
                              className="min-h-12 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground"
                            >
                              Próximo: {proximo.titulo}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              setGuiaDesde(
                                inicioDoGuia(t.respostas, PRINCIPAIS.indexOf(perguntas[0]!)),
                              )
                            }
                            className="min-h-12 rounded-xl border bg-card px-5 text-base font-medium"
                          >
                            Seguir daqui no modo guia
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
