"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { useSairComAviso } from "@/components/contacts/ficha/AvisoDeNaoSalvo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/i18n/useT";
import { ATALHO_ANTERIOR, ATALHO_PROXIMO, direcaoDoAtalho } from "@/lib/ui/atalho-de-navegacao";
import { ArrowLeft, ArrowRight } from "@/lib/ui/icons";

const SETA =
  "grid size-11 place-items-center rounded-xl border bg-card text-foreground hover:bg-secondary disabled:opacity-40";

/** O lugar deste cliente na lista da tela, para ir ao próximo e voltar sem fechar a ficha. */
export interface NavegacaoDaFicha {
  posicao: number;
  total: number;
  aoIr: (passo: 1 | -1) => void;
}

/**
 * O POP-UP da ficha do cliente: a janela, as setas de anterior e próximo (também no teclado) e o aviso
 * do que ainda não foi salvo. O que vai dentro é de cada ficha: a completa (`FichaUnica`) e a simples
 * (`FichaSimples`). Precisa do `AvisoDeNaoSalvoProvider` em volta.
 */
export function CascaDaFicha({
  nome,
  descricao,
  navegacao,
  aoFechar,
  children,
}: {
  nome: string;
  descricao: string;
  navegacao?: NavegacaoDaFicha;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const sairComAviso = useSairComAviso();
  const caixa = useRef<HTMLDivElement>(null);
  const irPara = (passo: 1 | -1) => {
    if (!navegacao) return;
    const { posicao, total, aoIr } = navegacao;
    if (posicao + passo < 1 || posicao + passo > total) return;
    // Sair do campo grava o que foi digitado neste cliente, antes de trocar para o outro.
    const campo = document.activeElement;
    if (campo instanceof HTMLElement && caixa.current?.contains(campo)) campo.blur();
    sairComAviso(() => aoIr(passo));
  };
  const irParaRef = useRef(irPara);
  useEffect(() => {
    irParaRef.current = irPara;
  });
  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => {
      const direcao = direcaoDoAtalho(e);
      if (direcao === 0) return;
      e.preventDefault();
      // Outra janela por cima da ficha (nova venda, reunião, uma lista aberta): ela vem primeiro.
      const janela = (e.target as HTMLElement | null)?.closest?.(
        "[role='dialog'], [role='alertdialog']",
      );
      if (janela && janela !== caixa.current) return;
      if (!janela && document.querySelectorAll("[role='dialog'], [role='alertdialog']").length > 1)
        return;
      irParaRef.current(direcao);
    };
    document.addEventListener("keydown", aoTecla);
    return () => document.removeEventListener("keydown", aoTecla);
  }, []);

  return (
    <Dialog open onOpenChange={(a) => !a && sairComAviso(aoFechar)}>
      <DialogContent
        ref={caixa}
        // Abre para ler: sem foco no primeiro campo, que levantaria o teclado no celular.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex h-[94dvh] max-h-[94dvh] w-[calc(100vw-1rem)] max-w-5xl flex-col gap-0 overflow-hidden bg-background p-0 sm:w-[calc(100vw-3rem)] [&>button]:z-40"
      >
        <DialogTitle className="sr-only">{nome}</DialogTitle>
        <DialogDescription className="sr-only">{descricao}</DialogDescription>
        {navegacao ? (
          <div
            role="group"
            aria-label={t("Trocar de cliente")}
            className="absolute top-1.5 right-12 z-40 flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => irPara(-1)}
              disabled={navegacao.posicao <= 1}
              aria-label={t("Cliente anterior")}
              title={`${t("Cliente anterior")} (${ATALHO_ANTERIOR})`}
              aria-keyshortcuts={ATALHO_ANTERIOR}
              className={SETA}
            >
              <ArrowLeft size={16} weight="bold" aria-hidden />
            </button>
            <span className="min-w-12 text-center text-sm text-muted-foreground tabular-nums max-sm:hidden">
              {navegacao.posicao} {t("de")} {navegacao.total}
            </span>
            <button
              type="button"
              onClick={() => irPara(1)}
              disabled={navegacao.posicao >= navegacao.total}
              aria-label={t("Próximo cliente")}
              title={`${t("Próximo cliente")} (${ATALHO_PROXIMO})`}
              aria-keyshortcuts={ATALHO_PROXIMO}
              className={SETA}
            >
              <ArrowRight size={16} weight="bold" aria-hidden />
            </button>
          </div>
        ) : null}
        {children}
      </DialogContent>
    </Dialog>
  );
}
