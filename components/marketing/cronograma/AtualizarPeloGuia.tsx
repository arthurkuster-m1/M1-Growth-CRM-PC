"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { useClienteDaAgencia } from "@/components/agencia/ClienteDaAgenciaProvider";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useGuiaNoCronograma } from "@/hooks/marketing/useCronograma";
import { formatarValorDaMeta } from "@/lib/marketing/cronograma";
import { temNovidade, type PreviaDoGuia } from "@/lib/marketing/cronograma-do-guia";
import { ArrowsClockwise, CheckCircle, Compass } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const tarefas = (n: number) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`;
const BOTAO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-base font-medium disabled:opacity-50 sm:text-sm";

function Detalhe({ titulo, itens }: { titulo: string; itens: readonly string[] }) {
  if (itens.length === 0) return null;
  return (
    <details className="rounded-xl border px-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-medium sm:text-sm">
        {titulo}
      </summary>
      <ul className="grid list-disc gap-1 pb-3 pl-5 text-base sm:text-sm">
        {itens.map((x, i) => (
          <li key={`${x}-${i}`}>{x}</li>
        ))}
      </ul>
    </details>
  );
}

/**
 * O CRONOGRAMA E O GUIA: diz se o cronograma está igual ao plano do Guia e, se não está, mostra o que entra,
 * o que se ajusta e o que sai antes de mexer. Só a agência vê.
 */
export function AtualizarPeloGuia({
  ocultas,
  aoMostrarMeta,
}: {
  /** As metas do Guia que alguém tirou da tela. */
  ocultas: ReadonlyArray<{ id: string; titulo: string }>;
  aoMostrarMeta: (id: string) => void;
}) {
  const { previa, atualizar } = useGuiaNoCronograma(true);
  const daAgencia = useClienteDaAgencia() !== null;
  const tag = useTagDeIdioma();
  // O que a pessoa marcou ou desmarcou; sem toque, entram as etapas do plano de agora.
  const [escolhas, setEscolhas] = useState<Record<string, boolean>>({});
  const p = previa.data;

  const cartao = (miolo: ReactNode, destaque = false) => (
    <section
      aria-label="Cronograma e Guia"
      className={cn(
        "grid gap-3 rounded-2xl border bg-card p-4 shadow-sm",
        destaque && "border-primary/40",
      )}
    >
      {miolo}
      {ocultas.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-base sm:text-sm">
          <span className="text-muted-foreground">Metas do Guia escondidas:</span>
          {ocultas.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => aoMostrarMeta(m.id)}
              className={cn(BOTAO, "border hover:bg-secondary")}
            >
              Mostrar {m.titulo}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
  const linha = (icone: ReactNode, titulo: string, texto: string, acao?: ReactNode) => (
    <div className="flex flex-wrap items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        {icone}
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="text-base font-semibold">{titulo}</h2>
        <p className="text-base text-muted-foreground sm:text-sm">{texto}</p>
      </div>
      {acao}
    </div>
  );
  const bussola = <Compass size={22} weight="duotone" aria-hidden />;

  if (previa.isLoading) return cartao(linha(bussola, "Comparando com o Guia…", "Só um instante."));
  if (!p?.grupos)
    return cartao(
      linha(
        bussola,
        "Não deu para comparar com o Guia agora",
        "O cronograma continua funcionando.",
        <button
          type="button"
          onClick={() => void previa.refetch()}
          className={cn(BOTAO, "border hover:bg-secondary")}
        >
          Tentar de novo
        </button>,
      ),
    );
  if (!p.disponivel)
    return cartao(
      linha(
        bussola,
        "Falta uma atualização do banco de dados",
        "Depois dela, o cronograma passa a seguir o Guia e as Tarefas.",
      ),
    );
  if (!p.respondeu && p.grupos.every((g) => !g.doPlano))
    return cartao(
      linha(
        bussola,
        "O Guia ainda não tem as respostas desta empresa",
        "Responda as perguntas iniciais do Guia e o plano e as metas aparecem aqui.",
        daAgencia ? null : (
          <Link href="/app/guia" className={cn(BOTAO, "bg-primary text-primary-foreground")}>
            Abrir o Guia
          </Link>
        ),
      ),
    );

  const marcado = (g: PreviaDoGuia["grupos"][number]) => escolhas[g.id] ?? g.doPlano;
  const escolhidos = p.grupos.filter(marcado);
  const entram = escolhidos.reduce((n, g) => n + g.novas.length, 0);
  const novidade = temNovidade(p);
  const fazAlgo =
    entram + p.ajustes.length + p.sair.length + p.semTarefa.length + p.metas.length > 0;
  const aplicar = () =>
    atualizar.mutate(
      escolhidos.map((g) => g.id),
      {
        onSuccess: () => {
          setEscolhas({});
          toast.success("Cronograma atualizado pelo Guia.");
        },
      },
    );
  const grupos = (doPlano: boolean) =>
    p.grupos
      .filter((g) => g.doPlano === doPlano)
      .map((g) => (
        <li key={g.id} className="rounded-xl border px-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-base sm:text-sm">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={marcado(g)}
              onChange={(e) => setEscolhas((v) => ({ ...v, [g.id]: e.target.checked }))}
            />
            <span className="min-w-0 flex-1 font-medium">{g.nome}</span>
            <span className="shrink-0 text-muted-foreground">{tarefas(g.novas.length)}</span>
          </label>
        </li>
      ));
  const doPlano = grupos(true);
  const depois = grupos(false);
  const botao = (
    <button
      type="button"
      disabled={!fazAlgo || atualizar.isPending}
      onClick={aplicar}
      className={cn(BOTAO, "w-full bg-primary text-primary-foreground sm:w-auto")}
    >
      <ArrowsClockwise size={18} aria-hidden />
      {atualizar.isPending ? "Atualizando…" : "Atualizar pelo Guia"}
    </button>
  );
  const fasesSeguintes =
    depois.length > 0 ? (
      <details className="rounded-xl border px-4" open={!novidade && entram > 0 ? true : undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-medium sm:text-sm">
          Trazer também as próximas fases
        </summary>
        <ul className="grid gap-2 pb-3">{depois}</ul>
      </details>
    ) : null;

  if (!novidade)
    return cartao(
      <>
        {linha(
          <CheckCircle size={22} weight="duotone" aria-hidden />,
          "O cronograma está igual ao Guia",
          "Quando o plano do Guia mudar, o aviso aparece aqui.",
          entram > 0 ? botao : null,
        )}
        {fasesSeguintes}
      </>,
    );

  const resumo = [
    doPlano.length > 0 && entram > 0 ? `${tarefas(entram)} para entrar` : "",
    p.ajustes.length > 0 ? `${p.ajustes.length} para ajustar` : "",
    p.sair.length > 0 ? `${p.sair.length} para arquivar` : "",
    p.semTarefa.length > 0 ? `${p.semTarefa.length} para pôr em Tarefas` : "",
    p.metas.length > 0 ? `${p.metas.length} ${p.metas.length === 1 ? "meta" : "metas"}` : "",
  ].filter(Boolean);
  return cartao(
    <>
      {linha(bussola, "O Guia tem novidades para o cronograma", resumo.join(" · "), botao)}
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-medium text-primary sm:text-sm">
          Ver o que muda antes de atualizar
        </summary>
        <div className="grid gap-3 pt-2">
          {doPlano.length > 0 ? <ul className="grid gap-2">{doPlano}</ul> : null}
          <Detalhe
            titulo={`O que se ajusta (${p.ajustes.length})`}
            itens={p.ajustes.map((a) =>
              a.motivo === "conclui"
                ? `${a.acao}: o Guia já conta como concluída`
                : `${a.acao}: vai para a etapa e a semana do plano atual`,
            )}
          />
          <Detalhe
            titulo={`O que saiu do Guia e vai para Arquivadas (${p.sair.length})`}
            itens={p.sair}
          />
          <Detalhe
            titulo={`O que entra na lista de Tarefas (${p.semTarefa.length})`}
            itens={p.semTarefa}
          />
          <Detalhe
            titulo={`Metas que passam a seguir o Guia (${p.metas.length})`}
            itens={p.metas.map((m) => {
              const para = formatarValorDaMeta(m.para, m.tipo, m.unidade, tag);
              return m.de !== null && m.de !== m.para
                ? `${m.titulo}: de ${formatarValorDaMeta(m.de, m.tipo, m.unidade, tag)} para ${para}`
                : `${m.titulo}: ${para}`;
            })}
          />
          {fasesSeguintes}
        </div>
      </details>
      <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm">
        Nada é apagado. O que entrar aqui também aparece em Tarefas, e quem tem o link do cronograma
        passa a ver.
      </p>
    </>,
    true,
  );
}
