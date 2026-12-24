"use client";

import { toast } from "sonner";

import { useSalvarPrompt } from "@/hooks/guia/usePromptsDaAgencia";
import { useT } from "@/hooks/i18n/useT";
import { ApiError } from "@/lib/api/types";
import { TAMANHO_DO_PROMPT, type PromptDoGuia } from "@/lib/guia/prompts";

const BOTAO =
  "inline-flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-medium hover:bg-secondary disabled:opacity-50";

/**
 * Editar o texto de um prompt. Quem guarda o rascunho é a tela que abriu: fechar sem querer não
 * perde o que foi escrito. Salvar o texto igual ao padrão é voltar ao padrão.
 */
export function EditorDePrompt({
  padrao,
  rascunho,
  disponivel,
  aoMudar,
  aoFechar,
}: {
  /** O prompt como vem no app, sem a edição da agência. */
  padrao: PromptDoGuia;
  rascunho: string;
  disponivel: boolean;
  aoMudar: (texto: string) => void;
  aoFechar: () => void;
}) {
  const t = useT();
  const salvar = useSalvarPrompt();
  const texto = rascunho.trim();
  const ehPadrao = texto === padrao.instrucao.trim();
  const curto = texto.length < TAMANHO_DO_PROMPT.minimo;

  function gravar() {
    salvar.mutate(
      { id: padrao.id, texto: ehPadrao ? null : texto },
      {
        onSuccess: () => {
          toast.success(ehPadrao ? t("Prompt de volta ao padrão.") : t("Prompt salvo."));
          aoFechar();
        },
        onError: (e) =>
          toast.error(e instanceof ApiError ? e.message : t("Não foi possível salvar o prompt.")),
      },
    );
  }

  return (
    <div className="grid gap-3">
      <p className="rounded-xl bg-secondary px-3 py-2 text-sm">
        {t(
          "Escreva só como a IA deve pensar. As informações do cliente e o formato da página entram sozinhos. A mudança vale para todos os clientes.",
        )}
      </p>
      {disponivel ? null : (
        <p role="alert" className="rounded-xl bg-warning-bg px-3 py-2 text-sm text-warning-fg">
          {t("Para salvar, o banco precisa da atualização 0739.")}
        </p>
      )}
      <textarea
        aria-label={t("Texto do prompt")}
        value={rascunho}
        onChange={(e) => aoMudar(e.target.value)}
        maxLength={TAMANHO_DO_PROMPT.maximo}
        className="h-[45dvh] w-full rounded-xl border bg-background px-3 py-2 text-base leading-relaxed sm:text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!disponivel || curto || salvar.isPending}
          onClick={gravar}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
        >
          {salvar.isPending ? t("Salvando…") : t("Salvar prompt")}
        </button>
        <button type="button" className={BOTAO} onClick={aoFechar}>
          {t("Cancelar")}
        </button>
        {ehPadrao ? null : (
          <button type="button" className={BOTAO} onClick={() => aoMudar(padrao.instrucao)}>
            {t("Usar o texto padrão")}
          </button>
        )}
      </div>
    </div>
  );
}
