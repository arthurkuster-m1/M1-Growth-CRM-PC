"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  useEstudosDoGuia,
  useGerarEstudoComIa,
  useSalvarEstudo,
} from "@/hooks/guia/useEstudosDoGuia";
import {
  ESTUDOS,
  estudoPesquisa,
  etiquetaDaIa,
  type EstudoId,
  type ModoDoEstudo,
} from "@/lib/guia/estudos";
import type { EstudoGuardado } from "@/lib/guia/estudos-guardado";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { cn } from "@/lib/utils";

const MODOS: Array<[ModoDoEstudo, string]> = [
  ["manual", "Manual"],
  ["prompt", "Com prompt"],
  ["ia", "Com IA"],
];

function Estudo({
  id,
  titulo,
  guardado,
  prompt,
  temChave,
  pesquisaNaWeb,
  disponivel,
}: {
  id: EstudoId;
  titulo: string;
  guardado: EstudoGuardado | undefined;
  prompt: string;
  temChave: boolean;
  pesquisaNaWeb: boolean;
  disponivel: boolean;
}) {
  const salvar = useSalvarEstudo();
  const gerar = useGerarEstudoComIa();
  const [modo, setModo] = useState<ModoDoEstudo>(guardado?.modo ?? "manual");
  const [texto, setTexto] = useState(guardado?.texto ?? "");
  const [sujo, setSujo] = useState(false);
  const [pesquisar, setPesquisar] = useState(false);
  const podePesquisar = estudoPesquisa(id);
  const ocupado = salvar.isPending || gerar.isPending;

  async function guardar() {
    const anterior = { modo: guardado?.modo ?? "manual", texto: guardado?.texto ?? "" };
    try {
      await salvar.mutateAsync({ estudo: id, modo, texto });
      setSujo(false);
      toast.success("Estudo salvo.", {
        action: { label: "Desfazer", onClick: () => void desfazerUltimo() },
      });
      registrarDesfazer({
        rotulo: `Estudo: ${titulo}`,
        desfazer: async () => {
          await salvar.mutateAsync({ estudo: id, ...anterior });
          setTexto(anterior.texto);
        },
      });
    } catch {
      toast.error("Não foi possível salvar o estudo.");
    }
  }

  async function preencherComIa() {
    try {
      await gerar.mutateAsync({
        estudo: id,
        comPesquisa: pesquisar && podePesquisar && pesquisaNaWeb,
      });
      setSujo(false);
      toast.success("Rascunho gerado. Revise antes de usar.");
    } catch (e) {
      toast.error((e as { message?: string })?.message ?? "Não foi possível gerar o rascunho.");
    }
  }

  // Depois de gerar, o texto do servidor vem pelo cache: mostra-o enquanto a pessoa não mexeu.
  const mostrado = sujo ? texto : (guardado?.texto ?? texto);

  return (
    <li className="grid gap-2 rounded-2xl border bg-card p-4" data-testid={`estudo-${id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{titulo}</h3>
        <div
          role="group"
          aria-label={`Como preencher ${titulo}`}
          className="flex gap-1 rounded-lg bg-secondary p-1 text-xs"
        >
          {MODOS.map(([m, rotulo]) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium",
                modo === m ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {guardado?.geradoPorIa && guardado.geradoEm && !sujo ? (
        <p className="rounded-lg bg-violet-500/12 px-2.5 py-1 text-xs font-medium text-violet-600 dark:text-violet-400">
          {etiquetaDaIa(guardado.geradoEm, id)} — revise antes de usar.
        </p>
      ) : null}

      {modo === "prompt" ? (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            Copie o prompt, cole na sua IA e traga a resposta para o campo abaixo.
            {podePesquisar
              ? " Este prompt já leva os links dos concorrentes para a IA pesquisar. Para uma pesquisa mais funda, use a skill m1-estudo-de-mercado no Claude Code."
              : ""}
          </p>
          <textarea
            readOnly
            rows={6}
            aria-label={`Prompt de ${titulo}`}
            value={prompt}
            className="w-full rounded-lg border bg-background p-2 text-xs"
          />
          <button
            type="button"
            className="w-fit rounded-lg border px-3 py-1.5 text-sm"
            onClick={() => {
              void navigator.clipboard?.writeText(prompt);
              toast.success("Prompt copiado.");
            }}
          >
            Copiar prompt
          </button>
        </div>
      ) : null}

      {modo === "ia" ? (
        <div className="grid gap-1">
          <button
            type="button"
            disabled={ocupado || !temChave || !disponivel}
            onClick={preencherComIa}
            className="w-fit rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {gerar.isPending ? "Gerando…" : "Preencher com IA"}
          </button>
          {podePesquisar && temChave ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={pesquisar && pesquisaNaWeb}
                disabled={!pesquisaNaWeb}
                onChange={(e) => setPesquisar(e.target.checked)}
              />
              Pesquisar na web (mais lento e mais caro)
              {!pesquisaNaWeb ? " — o provedor desta chave não tem busca" : ""}
            </label>
          ) : null}
          {!temChave ? (
            <p className="text-xs text-muted-foreground">
              A agência ainda não liberou uma chave de IA para esta empresa.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Gera um rascunho com os dados do Raio-X. Nada é publicado sozinho.
            </p>
          )}
        </div>
      ) : null}

      <textarea
        rows={8}
        aria-label={`Texto de ${titulo}`}
        value={mostrado}
        onChange={(e) => {
          setTexto(e.target.value);
          setSujo(true);
        }}
        className="w-full rounded-lg border bg-background p-2 text-sm"
      />
      <div className="flex justify-end">
        <button
          type="button"
          disabled={ocupado || !disponivel || !sujo}
          onClick={guardar}
          className="rounded-lg border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          Salvar
        </button>
      </div>
    </li>
  );
}

/** A aba "Estudos": cada estudo da estratégia, em 3 modos (manual, com prompt, com IA). */
export function EstudosDoGuia() {
  const q = useEstudosDoGuia();
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Carregando os estudos…</p>;
  if (q.isError || !q.data) {
    return <p className="text-sm text-destructive">Não foi possível carregar os estudos.</p>;
  }
  const { estudos, prompts, temChave, pesquisaNaWeb, disponivel, custoDoMesCents } = q.data;
  return (
    <section className="grid gap-4" aria-label="Estudos da estratégia">
      {!disponivel ? (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          O banco ainda não recebeu a atualização dos estudos (migrations 0712 e 0713). Peça para
          aplicá-las na VPS.
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Gasto de IA nos estudos neste mês: R$ {(custoDoMesCents / 100).toFixed(2).replace(".", ",")}
        .
      </p>
      <ul className="grid gap-3">
        {ESTUDOS.map((e) => (
          <Estudo
            key={e.id}
            id={e.id}
            titulo={e.titulo}
            guardado={estudos.find((x) => x.estudo === e.id)}
            prompt={prompts[e.id]}
            temChave={temChave}
            pesquisaNaWeb={pesquisaNaWeb}
            disponivel={disponivel}
          />
        ))}
      </ul>
    </section>
  );
}
