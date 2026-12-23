"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";

import {
  BLOCOS,
  MOMENTOS,
  PRINCIPAIS,
  tratada,
  type RespostasDaFase0,
} from "@/lib/guia/onboarding";
import { CaretLeft, Check, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { PerguntaCompleta, aoApertarEnter, primeiroCampoDeTexto, type Salvar } from "./_campo";

const BOTAO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold";

/** De onde o modo guia começa: a primeira ainda sem resposta (a partir de `desde`), ou o começo. */
export function inicioDoGuia(respostas: RespostasDaFase0, desde = 0): number {
  const i = PRINCIPAIS.findIndex((p, n) => n >= desde && !tratada(respostas[p.id]));
  return i >= 0 ? i : desde;
}

/**
 * O MODO GUIA: uma pergunta por vez, em tela cheia. Enter guarda e vai para a próxima; números
 * escolhem a opção; Esc sai (o que foi digitado fica). As respostas são as mesmas da lista.
 */
export function ModoGuia({
  inicio,
  respostas,
  salvar,
  aoFechar,
}: {
  inicio: number;
  respostas: RespostasDaFase0;
  salvar: Salvar;
  aoFechar: () => void;
}) {
  const [i, setI] = useState(inicio);
  const palco = useRef<HTMLDivElement>(null);
  const p = PRINCIPAIS[i];
  const total = PRINCIPAIS.length;
  const pendentes = PRINCIPAIS.filter((x) => !tratada(respostas[x.id]));

  // A cada pergunta o foco vai ao campo; se for de escolher, ao palco (os números continuam valendo).
  useEffect(() => {
    palco.current?.scrollTo?.({ top: 0 });
    (primeiroCampoDeTexto(palco.current) ?? palco.current)?.focus({ preventScroll: true });
  }, [i]);

  const guardarCampo = () => (document.activeElement as HTMLElement | null)?.blur?.();
  const ir = (n: number) => {
    guardarCampo();
    if (palco.current?.querySelector('[aria-invalid="true"]') && n > i) return;
    setI(Math.max(0, Math.min(total, n)));
  };
  const fechar = () => {
    guardarCampo();
    aoFechar();
  };

  const bloco = p ? BLOCOS.find((b) => b.id === p.bloco) : undefined;
  const momento = MOMENTOS.find((m) => m.id === bloco?.momento);

  return (
    <DialogPrimitive.Root open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (primeiroCampoDeTexto(palco.current) ?? palco.current)?.focus();
          }}
          className="fixed inset-0 z-50 flex h-dvh flex-col bg-background outline-none"
        >
          <header className="flex items-center gap-3 border-b bg-card px-4 py-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate text-base font-semibold">
                {bloco ? bloco.titulo : "Fim das perguntas"}
              </DialogPrimitive.Title>
              <p className="text-sm text-muted-foreground">
                {p
                  ? `${momento?.titulo} · ${i + 1} de ${total}`
                  : `${total - pendentes.length} de ${total} respondidas`}
              </p>
            </div>
            <button
              type="button"
              onClick={fechar}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-4 text-base font-medium hover:bg-secondary"
            >
              <X size={16} aria-hidden /> Sair
            </button>
          </header>
          <div
            role="progressbar"
            aria-label="Progresso do modo guia"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={i}
            className="h-1.5 bg-secondary"
          >
            <div
              className="h-full bg-primary transition-all motion-reduce:transition-none"
              style={{ width: `${(100 * i) / total}%` }}
            />
          </div>

          <div
            ref={palco}
            tabIndex={-1}
            className="flex-1 overflow-y-auto px-3 py-4 outline-none sm:px-8 sm:py-10"
            onKeyDown={(e) => {
              const alvo = e.target as HTMLElement;
              const digitando = alvo.matches("input:not([type=checkbox]), textarea, select");
              if (!digitando && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
                // Sem isto o número também seria digitado no campo da pergunta seguinte.
                e.preventDefault();
                palco.current
                  ?.querySelector<HTMLElement>(`[data-opcao="${e.key}"]:not(:disabled)`)
                  ?.click();
                return;
              }
              aoApertarEnter(e, { textoLongoAvanca: true, aoAcabar: () => ir(i + 1) });
            }}
          >
            <div className="mx-auto w-full max-w-3xl">
              {p ? (
                <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
                  <PerguntaCompleta
                    key={p.id}
                    p={p}
                    respostas={respostas}
                    salvar={salvar}
                    guia
                    aoEscolher={() => ir(i + 1)}
                  />
                </div>
              ) : (
                <div className="grid gap-5 rounded-2xl border bg-card p-6">
                  <h3 className="flex items-center gap-3 text-2xl font-semibold">
                    <span className="grid size-10 place-items-center rounded-full bg-success-bg text-success-fg">
                      <Check size={20} aria-hidden />
                    </span>
                    {pendentes.length === 0 ? "Tudo respondido" : "Você chegou ao fim"}
                  </h3>
                  <p className="text-base text-muted-foreground">
                    {pendentes.length === 0
                      ? "As respostas já estão no Raio-X e no Dossiê."
                      : `${pendentes.length === 1 ? "Ficou 1 pergunta" : `Ficaram ${pendentes.length} perguntas`} sem resposta.`}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {pendentes.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setI(inicioDoGuia(respostas))}
                        className={cn(BOTAO, "bg-primary text-primary-foreground")}
                      >
                        Responder o que faltou
                      </button>
                    ) : null}
                    <button type="button" onClick={fechar} className={cn(BOTAO, "border bg-card")}>
                      Concluir
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {p ? (
            <footer className="flex items-center gap-3 border-t bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
              <button
                type="button"
                disabled={i === 0}
                onClick={() => ir(i - 1)}
                className={cn(BOTAO, "border bg-card disabled:opacity-40")}
              >
                <CaretLeft size={16} aria-hidden /> Voltar
              </button>
              <p className="ml-auto hidden text-sm text-muted-foreground lg:block">
                Enter avança{p.opcoes || p.tipo === "sim_nao" ? " · números escolhem" : ""}
                {p.tipo === "longo" ? " · Shift+Enter quebra a linha" : ""}
              </p>
              <button
                type="button"
                onClick={() => ir(i + 1)}
                className={cn(BOTAO, "ml-auto bg-primary text-primary-foreground lg:ml-0")}
              >
                {tratada(respostas[p.id]) ? "Próxima" : "Pular"}
              </button>
            </footer>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
