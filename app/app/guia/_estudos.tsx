"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  useEstudosDoGuia,
  useEnviarEstudoParaPagina,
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
import { PAGINA_DO_ESTUDO } from "@/lib/guia/estudo-em-blocos";
import { ApiError } from "@/lib/api/types";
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
  pagina,
}: {
  id: EstudoId;
  titulo: string;
  guardado: EstudoGuardado | undefined;
  prompt: string;
  temChave: boolean;
  pesquisaNaWeb: boolean;
  disponivel: boolean;
  /** A página da Estratégia deste estudo (publicada ou só rascunho), se existir. */
  pagina?: { publicadaEm: string | null };
}) {
  const salvar = useSalvarEstudo();
  const gerar = useGerarEstudoComIa();
  const enviar = useEnviarEstudoParaPagina();
  const temPagina = !!PAGINA_DO_ESTUDO[id];
  const [refazer, setRefazer] = useState(false);
  const [modo, setModo] = useState<ModoDoEstudo>(guardado?.modo ?? "manual");
  const [texto, setTexto] = useState(guardado?.texto ?? "");
  const [sujo, setSujo] = useState(false);
  const [pesquisar, setPesquisar] = useState(false);
  const podePesquisar = estudoPesquisa(id);
  const ocupado = salvar.isPending || gerar.isPending || enviar.isPending;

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

  async function enviarParaPagina(substituir = false) {
    try {
      await enviar.mutateAsync({ estudo: id, substituir });
      toast.success("Enviado como rascunho para a página da Estratégia. Nada foi publicado.");
    } catch (e) {
      if (e instanceof ApiError && e.code === "rascunho_existente") {
        if (window.confirm("A página já tem um rascunho. Trocar pelo texto deste estudo?")) {
          await enviarParaPagina(true);
        }
        return;
      }
      toast.error(
        e instanceof ApiError && e.code === "sem_texto"
          ? "Escreva ou gere o estudo antes de enviar."
          : "Não foi possível enviar para a página.",
      );
    }
  }

  // Depois de gerar, o texto do servidor vem pelo cache: mostra-o enquanto a pessoa não mexeu.
  const mostrado = sujo ? texto : (guardado?.texto ?? texto);

  // Já publicado na Estratégia: conta como feito, o Guia não pede de novo (despublicou, volta a pedir).
  if (pagina?.publicadaEm && !refazer) {
    return (
      <li className="grid gap-3 rounded-2xl border bg-card p-4" data-testid={`estudo-${id}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">{titulo}</h3>
          <span className="rounded-full bg-success-bg px-3 py-1 text-sm font-medium text-success-fg">
            Feito na Estratégia
          </span>
        </div>
        <p className="rounded-xl bg-secondary px-4 py-3 text-base sm:text-sm">
          A página está publicada na Estratégia (
          {new Date(pagina.publicadaEm).toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
          })}
          ). Não precisa preencher aqui.
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/app/marketing/estrategia/${PAGINA_DO_ESTUDO[id]}`}
            className="inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-base font-medium"
          >
            Abrir a página
          </a>
          <button
            type="button"
            onClick={() => setRefazer(true)}
            className="min-h-11 rounded-lg border px-4 py-2 text-base"
          >
            Refazer com o Guia
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="grid gap-2 rounded-2xl border bg-card p-4" data-testid={`estudo-${id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{titulo}</h3>
        <div
          role="group"
          aria-label={`Como preencher ${titulo}`}
          className="flex gap-1 rounded-lg bg-secondary p-1 text-sm sm:text-xs"
        >
          {MODOS.map(([m, rotulo]) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={cn(
                "min-h-10 rounded-md px-3 py-1.5 font-medium",
                modo === m ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {guardado?.geradoPorIa && guardado.geradoEm && !sujo ? (
        <p className="flex min-h-10 items-center rounded-lg bg-violet-500/12 px-3 py-1.5 text-sm font-medium text-violet-600 sm:text-xs dark:text-violet-400">
          {etiquetaDaIa(guardado.geradoEm, id)} — revise antes de usar.
        </p>
      ) : null}

      {modo === "prompt" ? (
        <div className="grid gap-2">
          <p className="text-base text-muted-foreground sm:text-sm">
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
            className="w-full rounded-lg border bg-background p-3 text-sm sm:text-xs"
          />
          <button
            type="button"
            className="min-h-11 w-fit rounded-lg border px-4 py-2 text-base sm:text-sm"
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
            className="min-h-11 w-fit rounded-lg bg-primary px-4 py-2 text-base font-medium text-primary-foreground disabled:opacity-50 sm:text-sm"
          >
            {gerar.isPending ? "Gerando…" : "Preencher com IA"}
          </button>
          {podePesquisar && temChave ? (
            <label className="flex items-center gap-2 text-base sm:text-sm">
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
            <p className="text-sm text-muted-foreground sm:text-xs">
              A agência ainda não liberou uma chave de IA para esta empresa.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground sm:text-xs">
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
        className="w-full rounded-lg border bg-background p-3 text-base sm:text-sm"
      />
      <div className="flex flex-wrap justify-end gap-2">
        {temPagina ? (
          <button
            type="button"
            disabled={ocupado || !disponivel || sujo || !guardado?.texto}
            onClick={() => void enviarParaPagina()}
            className="min-h-11 rounded-lg border px-4 py-2 text-base font-medium disabled:opacity-50"
          >
            Enviar para a Estratégia
          </button>
        ) : null}
        <button
          type="button"
          disabled={ocupado || !disponivel || !sujo}
          onClick={guardar}
          className="min-h-11 rounded-lg border px-4 py-2 text-base font-medium disabled:opacity-50 sm:text-sm"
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
  if (q.isLoading)
    return (
      <p className="rounded-2xl border bg-card p-4 text-base text-muted-foreground sm:text-sm">
        Carregando os estudos…
      </p>
    );
  if (q.isError || !q.data) {
    return (
      <p className="rounded-2xl border bg-card p-4 text-base text-destructive sm:text-sm">
        Não foi possível carregar os estudos.
      </p>
    );
  }
  const { estudos, prompts, temChave, pesquisaNaWeb, disponivel, custoDoMesCents, paginas } =
    q.data;
  return (
    <section className="grid gap-4" aria-label="Estudos da estratégia">
      {!disponivel ? (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-base sm:text-sm">
          O banco ainda não recebeu a atualização dos estudos (migrations 0712 e 0713). Peça para
          aplicá-las na VPS.
        </p>
      ) : null}
      <p className="rounded-2xl border bg-card p-4 text-base text-muted-foreground sm:text-sm">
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
            pagina={paginas[e.id]}
            disponivel={disponivel}
          />
        ))}
      </ul>
    </section>
  );
}
