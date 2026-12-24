"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditorDePrompt } from "@/components/guia/EditorDePrompt";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { usePromptsDaAgencia } from "@/hooks/guia/usePromptsDaAgencia";
import { useT } from "@/hooks/i18n/useT";
import { passoPorId } from "@/lib/guia/catalogo";
import { MAXIMO_DA_PERGUNTA, type TamanhoDoDossie } from "@/lib/guia/dossie";
import { dossieParaOCofre } from "@/lib/guia/dossie-para-o-cofre";
import { PROMPTS, comEdicao, montarPrompt, promptPorId } from "@/lib/guia/prompts";

import { CaretDown, GearSix } from "@/lib/ui/icons";

import { RaioXDoCliente } from "./_raio-x";
import {
  baixarMarkdown,
  buscarDossie,
  copiarTexto,
  nomeParaArquivo,
  type DossieDaApi,
} from "@/lib/guia/copiar";

const BOTAO =
  "h-9 rounded-xl border px-3 text-base sm:text-sm font-medium transition-colors hover:bg-secondary disabled:opacity-60";

/**
 * "Dossiê e IA": gera o documento que uma IA lê para conhecer o projeto, e o prompt pronto para
 * colar na IA da própria pessoa. O resultado volta pela Estratégia › Importar de texto.
 */
export function DossieEIa() {
  const t = useT();
  const [tamanho, setTamanho] = useState<TamanhoDoDossie>("completo");
  const [pergunta, setPergunta] = useState("");
  const [dossie, setDossie] = useState<DossieDaApi | null>(null);
  const [gerando, setGerando] = useState(false);
  const [promptId, setPromptId] = useState("consultor");

  const [editando, setEditando] = useState(false);
  /** O texto em edição e de qual prompt ele é: fechar a janela sem querer não o perde. */
  const [rascunho, setRascunho] = useState<{ id: string; texto: string } | null>(null);
  const agencia = usePromptsDaAgencia();
  const padrao = promptPorId(promptId) ?? PROMPTS[0]!;
  const prompt = comEdicao(padrao, agencia.data?.editados);
  const paginaDoPasso = prompt.passos[0] ? passoPorId(prompt.passos[0])?.onde : undefined;

  async function gerar(): Promise<DossieDaApi | null> {
    setGerando(true);
    try {
      const d = await buscarDossie(tamanho, pergunta);
      setDossie(d);
      return d;
    } catch {
      toast.error(t("Não foi possível gerar o dossiê agora."));
      return null;
    } finally {
      setGerando(false);
    }
  }

  async function copiar(texto: string, aviso: string) {
    if (await copiarTexto(texto)) toast.success(aviso);
    else toast.error(t("Não foi possível copiar. Use Baixar e abra o arquivo."));
  }

  const nomeDoArquivo = (d: DossieDaApi, final = "") =>
    `dossie-${nomeParaArquivo(d.empresa)}-${d.geradoEm.slice(0, 10)}${final}.md`;

  async function baixar() {
    const d = dossie ?? (await gerar());
    if (d) baixarMarkdown(nomeDoArquivo(d), d.markdown);
  }

  /** Sempre o completo e lido agora: é o retrato que cria o cliente no cofre. */
  async function baixarParaOAgencyMachine() {
    setGerando(true);
    try {
      const [d, { data, isError }] = await Promise.all([
        buscarDossie("completo", pergunta),
        agencia.data ? agencia : agencia.refetch(),
      ]);
      if (isError || !data) throw new Error("prompts");
      const editados = PROMPTS.map((p) => comEdicao(p, data.editados)).filter(
        (p, i) => p !== PROMPTS[i],
      );
      baixarMarkdown(
        nomeDoArquivo(d, "-agency-machine"),
        dossieParaOCofre({ ...d, prompts: editados }),
      );
      toast.success(t("Dossiê baixado. Anexe o arquivo numa conversa do Agency Machine."));
    } catch {
      toast.error(t("Não foi possível gerar o dossiê agora."));
    } finally {
      setGerando(false);
    }
  }

  async function copiarPrompt() {
    if (agencia.isError) {
      void agencia.refetch();
      toast.error(t("Não foi possível ler os prompts da agência. Tente de novo."));
      return;
    }
    const d = dossie ?? (await gerar());
    if (d) await copiar(montarPrompt(prompt, d.markdown), t("Prompt copiado. Cole na sua IA."));
  }

  return (
    <div className="flex flex-col gap-5" data-testid="guia-dossie">
      <p className="rounded-2xl border bg-card px-4 py-4 text-base text-muted-foreground sm:text-sm">
        {t(
          "O dossiê reúne o perfil, a estratégia, as ofertas, as campanhas e o estado do Guia, tudo calculado pelo sistema. Nenhum dado pessoal de lead entra. Cole numa IA da sua conta para pedir análises e rascunhos.",
        )}
      </p>

      <RaioXDoCliente />

      <section
        aria-label={t("Dossiê do projeto")}
        className="grid gap-3 rounded-2xl border bg-card p-4"
      >
        <h2 className="text-base font-semibold">{t("Dossiê do projeto")}</h2>
        <div className="flex flex-wrap items-center gap-4 text-base sm:text-sm">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={tamanho === "completo"}
              onChange={() => setTamanho("completo")}
            />
            {t("Completo")}
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={tamanho === "resumido"}
              onChange={() => setTamanho("resumido")}
            />
            {t("Resumido (cabe em qualquer IA)")}
          </label>
        </div>
        <label className="grid gap-1 text-base sm:text-sm">
          <span className="font-medium">{t("Pergunta atual (opcional)")}</span>
          <textarea
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            maxLength={MAXIMO_DA_PERGUNTA}
            rows={2}
            placeholder={t("O que você quer decidir agora?")}
            className="min-h-12 rounded-xl border bg-background px-4 py-3 text-base sm:text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BOTAO} disabled={gerando} onClick={() => void gerar()}>
            {gerando ? t("Gerando…") : dossie ? t("Gerar de novo") : t("Gerar dossiê")}
          </button>
          {dossie ? (
            <button
              type="button"
              className={BOTAO}
              onClick={() => void copiar(dossie.markdown, t("Dossiê copiado."))}
            >
              {t("Copiar dossiê")}
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={`${BOTAO} inline-flex items-center gap-1.5`}
                disabled={gerando}
              >
                {t("Baixar dossiê")}
                <CaretDown size={14} aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72 max-w-[calc(100vw-2rem)]">
              <DropdownMenuItem
                className="min-h-11 flex-col items-start gap-0.5"
                onSelect={() => void baixar()}
              >
                <span className="text-base font-medium sm:text-sm">{t("Para ler ou guardar")}</span>
                <span className="text-sm text-muted-foreground sm:text-xs">
                  {t("Só o dossiê, em arquivo .md.")}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11 flex-col items-start gap-0.5"
                onSelect={() => void baixarParaOAgencyMachine()}
              >
                <span className="text-base font-medium sm:text-sm">
                  {t("Para o Agency Machine")}
                </span>
                <span className="text-sm text-muted-foreground sm:text-xs">
                  {t("Dossiê completo, com o pedido pronto para criar o cliente lá.")}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {dossie ? (
          <>
            <p className="text-sm text-muted-foreground sm:text-xs">
              {dossie.caracteres.toLocaleString("pt-BR")} {t("caracteres")} · ≈{" "}
              {dossie.tokensAproximados.toLocaleString("pt-BR")} {t("tokens")} · {t("gerado em")}{" "}
              {dossie.geradoEm.slice(0, 10)}
            </p>
            <pre
              className="max-h-96 overflow-auto rounded-xl bg-secondary p-3 text-sm whitespace-pre-wrap sm:text-xs"
              tabIndex={0}
            >
              {dossie.markdown}
            </pre>
          </>
        ) : null}
      </section>

      <section
        aria-label={t("Prompt pronto")}
        className="grid gap-3 rounded-2xl border bg-card p-4"
      >
        <h2 className="text-base font-semibold">{t("Prompt pronto para a sua IA")}</h2>
        <label className="grid gap-1 text-base sm:text-sm">
          <span className="font-medium">{t("O que você quer pedir")}</span>
          <SelectDoApp
            value={promptId}
            onChange={(e) => setPromptId(e.target.value)}
            className="min-h-12 rounded-xl border bg-background px-4 text-base sm:text-sm"
          >
            {PROMPTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.titulo}
              </option>
            ))}
          </SelectDoApp>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={BOTAO}
            disabled={gerando || agencia.isPending}
            onClick={() => void copiarPrompt()}
          >
            {t("Copiar prompt (com o dossiê)")}
          </button>
          {agencia.data?.podeEditar ? (
            <button
              type="button"
              className={`${BOTAO} inline-flex items-center gap-1.5`}
              onClick={() => {
                if (rascunho?.id !== padrao.id)
                  setRascunho({ id: padrao.id, texto: prompt.instrucao });
                setEditando(true);
              }}
            >
              <GearSix size={14} aria-hidden />
              {t("Editar prompt")}
            </button>
          ) : null}
          {paginaDoPasso && prompt.pagina !== null ? (
            <Link href={paginaDoPasso.href} className={`${BOTAO} inline-flex items-center`}>
              {t("Abrir a página para colar o resultado")}
            </Link>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground sm:text-xs">
          {prompt.pagina !== null
            ? t(
                "Cole o prompt na sua IA, copie a resposta e, na página da Estratégia, use Importar de texto. Nada é publicado sozinho: entra como rascunho para você revisar.",
              )
            : t(
                "Cole o prompt na sua IA e siga as ações que ela sugerir; use Criar tarefa nos passos do Guia.",
              )}
        </p>
      </section>

      <Dialog open={editando} onOpenChange={setEditando}>
        <DialogContent
          className="max-h-[90dvh] max-w-2xl gap-4 overflow-y-auto p-5 sm:rounded-2xl"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogTitle className="text-base font-semibold">
            {`${t("Editar prompt")}: ${padrao.titulo}`}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("Editar o texto do prompt")}</DialogDescription>
          <EditorDePrompt
            padrao={padrao}
            rascunho={rascunho?.texto ?? ""}
            disponivel={agencia.data?.disponivel ?? false}
            aoMudar={(texto) => setRascunho({ id: padrao.id, texto })}
            aoFechar={() => {
              setRascunho(null);
              setEditando(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
