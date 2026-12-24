"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { EditorDePrompt } from "@/components/guia/EditorDePrompt";
import { BOTAO_PEQUENO } from "@/components/marketing/ImportarDeTexto";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { usePromptsDaAgencia } from "@/hooks/guia/usePromptsDaAgencia";
import { useT } from "@/hooks/i18n/useT";
import { baixarMarkdown, buscarDossie, copiarTexto, nomeParaArquivo } from "@/lib/guia/copiar";
import { comEdicao, montarPrompt, promptsDaPagina } from "@/lib/guia/prompts";
import { lerChaveDePagina } from "@/lib/marketing/modulos";
import { GearSix, Sparkle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** "Persona 2", "Concorrente 1": o título que a página ganha ao nascer não diz nada à IA. */
const TITULO_DE_FABRICA = /^(persona|concorrente|oferta|estratégia)( \d+)?$/i;

/**
 * O PROMPT DESTA PÁGINA: copia o pedido pronto (método + dossiê do cliente + molde da página) para a
 * pessoa colar na IA dela. A resposta volta pronta para "Importar de texto".
 *
 * O dossiê é lido ao ABRIR a janela, e não ao clicar em copiar: o Safari só deixa copiar no próprio
 * clique, sem espera no meio.
 */
export function PromptDaPagina({
  chave,
  titulo,
  aoTerResposta,
}: {
  chave: string;
  titulo: string;
  /** Abre a janela de importar, para colar o que a IA respondeu. */
  aoTerResposta: () => void;
}) {
  const t = useT();
  const prompts = promptsDaPagina(chave);
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [detalhe, setDetalhe] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  /** Não nulo = editando o texto do prompt. Fica aqui para não se perder se a janela fechar. */
  const [rascunho, setRascunho] = useState<string | null>(null);
  const agencia = usePromptsDaAgencia(aberto && prompts.length > 0);
  const dossie = useQuery({
    queryKey: ["guia", "dossie", "completo"],
    queryFn: () => buscarDossie("completo"),
    enabled: aberto && prompts.length > 0,
    // Sempre o retrato de agora: a página publicada há um minuto precisa entrar.
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const padrao = prompts.find((p) => p.id === escolhido) ?? prompts[0];
  if (!padrao) return null;
  const prompt = comEdicao(padrao, agencia.data?.editados);
  const editado = prompt !== padrao;
  const pronto = Boolean(dossie.data && agencia.data);

  const tipo = lerChaveDePagina(chave)?.tipo ?? chave;
  const ehDeOutraPagina = prompt.pagina !== tipo;
  const sugestao = prompt.campo && !TITULO_DE_FABRICA.test(titulo.trim()) ? titulo : "";
  const valorDoDetalhe = detalhe ?? (ehDeOutraPagina ? "" : sugestao);
  const texto = () => montarPrompt(prompt, dossie.data?.markdown ?? "", valorDoDetalhe);

  async function copiar() {
    if (await copiarTexto(texto())) {
      setCopiado(true);
      toast.success(t("Prompt copiado. Cole na sua IA."));
    } else toast.error(t("Não foi possível copiar. Use Baixar em arquivo."));
  }

  return (
    <>
      <button
        type="button"
        className={cn(BOTAO_PEQUENO, "gap-1.5 border-primary text-primary")}
        onClick={() => {
          setCopiado(false);
          setAberto(true);
        }}
      >
        <Sparkle size={14} aria-hidden />
        {t("Prompt para a IA")}
      </button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90dvh] max-w-xl gap-4 overflow-y-auto p-5 sm:rounded-2xl">
          <DialogTitle className="text-base font-semibold">
            {rascunho !== null
              ? `${t("Editar prompt")}: ${prompt.titulo}`
              : prompts.length > 1
                ? t("Prompt para a IA")
                : `${t("Prompt")}: ${prompt.titulo}`}
          </DialogTitle>
          {rascunho === null ? (
            <>
              <DialogDescription className="text-sm text-muted-foreground">
                {t(
                  "Já vai com as informações do cliente. A IA responde no formato que esta página importa.",
                )}
              </DialogDescription>

              {prompts.length > 1 ? (
                <label className="grid gap-1 text-sm">
                  <span className="font-medium">{t("O que você quer gerar")}</span>
                  <select
                    value={prompt.id}
                    onChange={(e) => {
                      setEscolhido(e.target.value);
                      setDetalhe(null);
                      setCopiado(false);
                    }}
                    className="min-h-12 rounded-xl border bg-background px-3 text-base sm:text-sm"
                  >
                    {prompts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.titulo}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {agencia.data?.podeEditar ? (
                <button
                  type="button"
                  className={cn(BOTAO_PEQUENO, "gap-1.5 justify-self-start")}
                  onClick={() => setRascunho(prompt.instrucao)}
                >
                  <GearSix size={14} aria-hidden />
                  {editado ? t("Editar prompt (já editado por você)") : t("Editar prompt")}
                </button>
              ) : null}

              <label className="grid gap-1 text-sm">
                <span className="font-medium">
                  {prompt.campo?.rotulo ?? t("Algo a mais que a IA precisa saber? (opcional)")}
                </span>
                <textarea
                  value={valorDoDetalhe}
                  onChange={(e) => {
                    setDetalhe(e.target.value);
                    setCopiado(false);
                  }}
                  rows={2}
                  maxLength={1000}
                  className="rounded-xl border bg-background px-3 py-2 text-base sm:text-sm"
                />
                {prompt.campo ? (
                  <span className="text-sm text-muted-foreground">{prompt.campo.exemplo}</span>
                ) : null}
              </label>

              {prompt.internet || prompt.melhorDepoisDe || prompt.parteAMais || ehDeOutraPagina ? (
                <ul className="grid list-disc gap-1 rounded-xl bg-secondary px-3 py-2 pl-7 text-sm">
                  {ehDeOutraPagina ? (
                    <li>
                      {t("O resultado é de uma subpágina. Crie-a nesta tela e importe o texto lá.")}
                    </li>
                  ) : null}
                  {prompt.parteAMais ? (
                    <li>
                      {t(
                        "É uma parte a mais da página: ao importar, escolha Adicionar, e não Substituir.",
                      )}
                    </li>
                  ) : null}
                  {prompt.internet ? (
                    <li>{t("Ligue a busca na internet da sua IA: este pede pesquisa.")}</li>
                  ) : null}
                  {prompt.melhorDepoisDe ? (
                    <li>
                      {t("Fica melhor com estas páginas já publicadas:")} {prompt.melhorDepoisDe}.
                    </li>
                  ) : null}
                </ul>
              ) : null}

              {dossie.isError || agencia.isError ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-error-bg px-3 py-2 text-sm text-error-fg"
                >
                  {dossie.isError
                    ? t("Não foi possível ler as informações do cliente.")
                    : t("Não foi possível ler os prompts da agência.")}
                  <button
                    type="button"
                    className="min-h-11 font-medium underline"
                    onClick={() => {
                      if (dossie.isError) void dossie.refetch();
                      if (agencia.isError) void agencia.refetch();
                    }}
                  >
                    {t("Tentar de novo")}
                  </button>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!pronto}
                  onClick={() => void copiar()}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
                >
                  {dossie.isFetching || agencia.isPending
                    ? t("Lendo as informações do cliente…")
                    : t("Copiar prompt")}
                </button>
                <button
                  type="button"
                  disabled={!pronto}
                  onClick={() =>
                    baixarMarkdown(
                      `prompt-${prompt.id}-${nomeParaArquivo(dossie.data?.empresa ?? "")}.md`,
                      texto(),
                    )
                  }
                  className="inline-flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-medium hover:bg-secondary disabled:opacity-50"
                >
                  {t("Baixar em arquivo")}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
                <span className="min-w-0 flex-1 basis-48 text-muted-foreground">
                  {copiado
                    ? t("Copiado. Cole no Claude ou no ChatGPT e copie a resposta inteira.")
                    : t("Cole no Claude ou no ChatGPT, copie a resposta e volte aqui.")}
                </span>
                {ehDeOutraPagina ? null : (
                  <button
                    type="button"
                    className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-medium hover:bg-secondary"
                    onClick={() => {
                      setAberto(false);
                      aoTerResposta();
                    }}
                  >
                    {t("Colar a resposta")}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <DialogDescription className="sr-only">
                {t("Editar o texto do prompt")}
              </DialogDescription>
              <EditorDePrompt
                padrao={padrao}
                rascunho={rascunho}
                disponivel={agencia.data?.disponivel ?? false}
                aoMudar={setRascunho}
                aoFechar={() => {
                  setRascunho(null);
                  setCopiado(false);
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
