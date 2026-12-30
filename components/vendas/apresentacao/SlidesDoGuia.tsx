"use client";

import { useState } from "react";
import { toast } from "sonner";

import { enderecoDoArquivo } from "@/lib/anotacoes/midia/arquivos";
import { CaretDown, CaretLeft, CaretRight, MonitorPlay } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { SECUNDARIO } from "../treino/pecas";

export interface ControleDosSlides {
  slides: readonly string[];
  atual: number;
  /** A janela que o cliente vê está aberta. */
  aberta: boolean;
  abrir: () => boolean;
  aoIr: (slide: number) => void;
}

export function AbrirApresentacao({
  controle: { aberta, abrir },
  className,
}: {
  controle: ControleDosSlides;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={cn(SECUNDARIO, className)}
      onClick={() => {
        if (!abrir()) toast.error("O navegador bloqueou a janela. Libere os pop-ups deste site.");
      }}
    >
      <MonitorPlay size={20} aria-hidden />
      {aberta ? "Mostrar a apresentação" : "Abrir a apresentação"}
    </button>
  );
}

/** Dentro do guia: o que o cliente está vendo, e os botões para passar. */
export function SlidesDoGuia({ controle }: { controle: ControleDosSlides }) {
  const [todos, setTodos] = useState(false);
  const { slides, atual, aberta, aoIr } = controle;
  const seta = cn(SECUNDARIO, "min-h-11 px-3");
  return (
    <section aria-label="Slides" className="grid gap-3 rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota nossa */}
        <img
          src={enderecoDoArquivo(slides[atual]!) ?? undefined}
          alt={`Slide ${atual + 1}`}
          className="aspect-video w-32 shrink-0 rounded-lg border bg-secondary object-contain sm:w-44"
        />
        <div className="grid min-w-0 flex-1 gap-2">
          <button
            type="button"
            aria-expanded={todos}
            onClick={() => setTodos(!todos)}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2 text-left text-base font-semibold hover:bg-secondary"
          >
            Slide {atual + 1} de {slides.length}
            <CaretDown size={18} aria-hidden className={cn("shrink-0", todos && "rotate-180")} />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-label="Slide anterior"
              className={seta}
              disabled={atual === 0}
              onClick={() => aoIr(atual - 1)}
            >
              <CaretLeft size={20} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Próximo slide"
              className={seta}
              disabled={atual === slides.length - 1}
              onClick={() => aoIr(atual + 1)}
            >
              <CaretRight size={20} aria-hidden />
            </button>
          </div>
        </div>
      </div>
      {todos ? (
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {slides.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                aria-label={`Ir para o slide ${i + 1}`}
                aria-current={i === atual || undefined}
                onClick={() => {
                  aoIr(i);
                  setTodos(false);
                }}
                className={cn(
                  "w-full overflow-hidden rounded-lg border-2",
                  i === atual ? "border-primary" : "border-transparent hover:border-border",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota nossa */}
                <img
                  src={enderecoDoArquivo(s) ?? undefined}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-full bg-secondary object-contain"
                />
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {aberta ? null : <AbrirApresentacao controle={controle} />}
    </section>
  );
}
