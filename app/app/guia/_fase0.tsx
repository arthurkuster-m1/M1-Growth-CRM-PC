"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  CHAVE_DA_TRILHA,
  useAlterarTravaDaFase0,
  useSalvarRespostas,
  useTrilhaDoGuia,
  type EntradaDeResposta,
} from "@/hooks/guia/useTrilhaDoGuia";
import { ApiError } from "@/lib/api/types";
import { formatCentsBRL, parseReaisToCents } from "@/lib/money";
import {
  BLOCOS,
  OBRIGATORIAS,
  perguntaPorId,
  perguntasDoBloco,
  progressoDosBlocos,
  respondida,
  type PerguntaDaFase0,
  type RespostaDaFase0,
} from "@/lib/guia/onboarding";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const CAMPO =
  "w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** O valor guardado → o texto que aparece no campo. */
function textoDoValor(p: PerguntaDaFase0, r: RespostaDaFase0 | undefined): string {
  if (!respondida(r)) return "";
  if (p.tipo === "dinheiro" && typeof r?.valor === "number")
    return (r.valor / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  return String(r?.valor ?? "");
}

/** O texto digitado → o valor para gravar; `undefined` se não deu para ler (não grava). */
function valorDoTexto(p: PerguntaDaFase0, texto: string): unknown {
  const t = texto.trim();
  if (p.tipo === "dinheiro") return parseReaisToCents(t) ?? undefined;
  if (p.tipo === "numero") return /^\d+$/.test(t) ? Number(t) : undefined;
  if (p.tipo === "percentual") {
    const n = Number(t.replace(",", "."));
    return t !== "" && Number.isFinite(n) ? n : undefined;
  }
  return t;
}

function Campo({
  p,
  r,
  salvar,
}: {
  p: PerguntaDaFase0;
  r: RespostaDaFase0 | undefined;
  salvar: (id: string, e: EntradaDeResposta) => void;
}) {
  const id = `f0-${p.id}`;
  const naoSei = r?.naoSei === true;
  const opcoes = p.opcoes ?? [];

  let controle;
  if (p.tipo === "longo") {
    controle = (
      <textarea
        id={id}
        rows={3}
        className={CAMPO}
        disabled={naoSei}
        defaultValue={textoDoValor(p, r)}
        key={textoDoValor(p, r)}
        onBlur={(e) => {
          const novo = e.target.value.trim();
          if (novo === textoDoValor(p, r)) return;
          salvar(p.id, novo === "" ? null : { valor: novo });
        }}
      />
    );
  } else if (["texto", "link", "numero", "dinheiro", "percentual"].includes(p.tipo)) {
    controle = (
      <input
        id={id}
        className={CAMPO}
        disabled={naoSei}
        inputMode={p.tipo === "texto" || p.tipo === "link" ? "text" : "decimal"}
        placeholder={p.tipo === "dinheiro" ? "R$ 0,00" : p.tipo === "percentual" ? "0%" : undefined}
        defaultValue={textoDoValor(p, r)}
        key={textoDoValor(p, r)}
        onBlur={(e) => {
          const bruto = e.target.value;
          if (bruto.trim() === textoDoValor(p, r)) return;
          if (bruto.trim() === "") return salvar(p.id, null);
          const valor = valorDoTexto(p, bruto);
          if (valor === undefined) {
            toast.error("Não consegui ler este valor. Confira o que foi digitado.");
            return;
          }
          salvar(p.id, { valor });
        }}
      />
    );
  } else if (p.tipo === "escolha" || p.tipo === "sim_nao") {
    const lista =
      p.tipo === "sim_nao"
        ? [
            { valor: "sim", rotulo: "Sim" },
            { valor: "nao", rotulo: "Não" },
          ]
        : opcoes;
    const atual =
      p.tipo === "sim_nao"
        ? r?.valor === true
          ? "sim"
          : r?.valor === false
            ? "nao"
            : ""
        : String(r?.valor ?? "");
    controle = (
      <div role="radiogroup" aria-labelledby={`${id}-r`} className="flex flex-wrap gap-2">
        {lista.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={!naoSei && atual === o.valor}
            disabled={naoSei}
            onClick={() =>
              salvar(p.id, { valor: p.tipo === "sim_nao" ? o.valor === "sim" : o.valor })
            }
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-50",
              !naoSei && atual === o.valor
                ? "border-primary bg-accent-soft text-primary"
                : "bg-card hover:border-accent-200",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    );
  } else {
    const marcados = Array.isArray(r?.valor) ? (r.valor as string[]) : [];
    controle = (
      <div role="group" aria-labelledby={`${id}-r`} className="flex flex-wrap gap-2">
        {opcoes.map((o) => {
          const ligado = !naoSei && marcados.includes(o.valor);
          return (
            <label
              key={o.valor}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium",
                ligado ? "border-primary bg-accent-soft text-primary" : "bg-card",
                naoSei && "opacity-50",
              )}
            >
              <input
                type="checkbox"
                className="accent-primary"
                checked={ligado}
                disabled={naoSei}
                onChange={(e) => {
                  const novos = e.target.checked
                    ? [...marcados, o.valor]
                    : marcados.filter((x) => x !== o.valor);
                  salvar(p.id, novos.length === 0 ? null : { valor: novos });
                }}
              />
              {o.rotulo}
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label id={`${id}-r`} htmlFor={id} className="text-sm font-medium">
          {p.rotulo}
          {p.obrigatoria ? (
            <span className="ml-1.5 text-xs font-normal text-primary">libera o app</span>
          ) : null}
        </label>
        {!p.obrigatoria ? (
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="accent-primary"
              checked={naoSei}
              onChange={(e) => salvar(p.id, e.target.checked ? { naoSei: true } : null)}
            />
            Não sei
          </label>
        ) : null}
      </div>
      {p.ajuda ? <p className="text-xs text-muted-foreground">{p.ajuda}</p> : null}
      {controle}
    </div>
  );
}

/**
 * A FASE 0: as perguntas iniciais, na ordem da reunião (docs/PLANO-TRILHA-FASE-0-E-1-M1.md). Cada
 * resposta salva sozinha. As obrigatórias liberam o app; "Não sei" nas outras vira tarefa na Fase 1.
 */
export function Fase0DoGuia() {
  const q = useTrilhaDoGuia();
  const salvarMut = useSalvarRespostas();
  const travaMut = useAlterarTravaDaFase0();
  const qc = useQueryClient();
  const [por, setPor] = useState<"cliente" | "agencia">("agencia");
  const [aberto, setAberto] = useState<string | null>("antes");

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
                [id]: antes ? { valor: antes.valor, naoSei: antes.naoSei, por: antes.por } : null,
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
  const feitasObrigatorias = OBRIGATORIAS.length - faltam;
  const nomesFaltando = t.faltando
    .map((id) => perguntaPorId(id)?.rotulo)
    .filter((x): x is string => !!x);

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Resumo da Fase 0"
        className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">Perguntas iniciais</h2>
          <span className="text-sm text-muted-foreground">
            {feitasObrigatorias} de {OBRIGATORIAS.length} obrigatórias
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.round((100 * feitasObrigatorias) / OBRIGATORIAS.length)}%` }}
          />
        </div>
        {faltam === 0 ? (
          <p className="rounded-xl bg-success-bg px-4 py-3 text-sm text-success-fg">
            Tudo o que molda o app foi respondido. O que ficar como "Não sei" vira tarefa na Fase 1.
          </p>
        ) : (
          <p className="rounded-xl bg-secondary px-4 py-3 text-xs text-muted-foreground">
            Para liberar o app falta responder: {nomesFaltando.join("; ")}.
          </p>
        )}
        {t.alvo.cacCents !== null || t.alvo.vendasNecessarias !== null ? (
          <dl
            className="grid gap-2 rounded-xl border p-3 text-sm sm:grid-cols-4"
            aria-label="O alvo do período"
          >
            {[
              ["CAC (CPL ÷ conversão)", t.alvo.cacCents, "dinheiro"],
              ["Vendas necessárias", t.alvo.vendasNecessarias, "numero"],
              ["Leads necessários", t.alvo.leadsNecessarios, "numero"],
              ["Investimento necessário", t.alvo.investimentoNecessarioCents, "dinheiro"],
            ].map(([rotulo, valor, tipo]) => (
              <div key={String(rotulo)}>
                <dt className="text-xs text-muted-foreground">{rotulo}</dt>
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
        <label className="flex items-start gap-3 rounded-xl border p-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 accent-primary"
            checked={t.exigida}
            onChange={(e) =>
              travaMut.mutate(e.target.checked, {
                onError: () => toast.error("Não foi possível alterar a trava."),
              })
            }
          />
          <span>
            <span className="font-medium">Exigir estas perguntas antes de liberar o app</span>
            <span className="block text-xs text-muted-foreground">
              Enquanto as obrigatórias não forem respondidas, quem administra só vê o Guia. A equipe
              de atendimento continua usando o app normalmente.
            </span>
          </span>
        </label>
        <p className="text-xs text-muted-foreground">
          Cada resposta salva sozinha. Ctrl+Z desfaz a última.{" "}
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => void desfazerUltimo()}
          >
            Desfazer
          </button>
        </p>
      </section>

      {BLOCOS.map((b) => {
        const prog = progresso.find((x) => x.bloco === b.id)!;
        const aberta = aberto === b.id;
        return (
          <section
            key={b.id}
            aria-label={b.titulo}
            className="rounded-2xl border bg-card shadow-sm"
          >
            <button
              type="button"
              aria-expanded={aberta}
              onClick={() => setAberto(aberta ? null : b.id)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left"
            >
              <span className="text-sm font-semibold">{b.titulo}</span>
              <span className="text-xs text-muted-foreground">
                {prog.respondidas}/{prog.total}
                {prog.naoSei > 0 ? ` · ${prog.naoSei} não sei` : ""}
              </span>
            </button>
            {aberta ? (
              <div className="grid gap-4 border-t p-4">
                {"ajuda" in b && b.ajuda ? (
                  <p className="text-xs text-muted-foreground">{b.ajuda}</p>
                ) : null}
                {b.id === "antes" ? (
                  <div
                    role="radiogroup"
                    aria-label="Quem está respondendo"
                    className="flex flex-wrap items-center gap-2 text-sm"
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
                          "rounded-full border px-3 py-1 text-xs font-medium",
                          por === v ? "border-primary bg-accent-soft text-primary" : "bg-card",
                        )}
                      >
                        {v === "agencia" ? "Agência" : "Cliente"}
                      </button>
                    ))}
                  </div>
                ) : null}
                {perguntasDoBloco(b.id).map((p) => (
                  <Campo key={p.id} p={p} r={t.respostas[p.id]} salvar={salvar} />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
