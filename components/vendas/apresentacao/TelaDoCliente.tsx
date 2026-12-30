"use client";

import { useEffect, useRef, useState } from "react";

import { enderecoDoArquivo } from "@/lib/anotacoes/midia/arquivos";
import { cn } from "@/lib/utils";
import { canalDaApresentacao, type Recado } from "@/lib/vendas/apresentacao";

const AVANCAR = new Set(["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"]);
const VOLTAR = new Set(["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]);

/** Só o slide, em fundo preto. Quem manda é o guia; as setas do teclado e o toque daqui também passam. */
export function TelaDoCliente({ reuniao }: { reuniao: string }) {
  const [estado, setEstado] = useState<{ slides: string[]; atual: number } | null>(null);
  const canal = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const c = new BroadcastChannel(canalDaApresentacao(reuniao));
    const dizer = (r: Recado) => c.postMessage(r);
    c.onmessage = ({ data }: MessageEvent<Recado>) => {
      if (data.de !== "guia") return;
      if (data.tipo === "cade") dizer({ de: "tela", tipo: "oi" });
      else setEstado({ slides: data.slides, atual: data.atual });
    };
    canal.current = c;
    dizer({ de: "tela", tipo: "oi" });
    const tchau = () => dizer({ de: "tela", tipo: "tchau" });
    window.addEventListener("pagehide", tchau);
    return () => {
      window.removeEventListener("pagehide", tchau);
      canal.current = null;
      c.close();
    };
  }, [reuniao]);

  const passar = (passo: 1 | -1) => {
    if (!estado) return;
    const atual = Math.min(Math.max(estado.atual + passo, 0), estado.slides.length - 1);
    if (atual === estado.atual) return;
    setEstado({ ...estado, atual });
    canal.current?.postMessage({ de: "tela", tipo: "ir", atual } satisfies Recado);
  };
  const aoTeclar = useRef(passar);
  useEffect(() => {
    aoTeclar.current = passar;
  });
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const passo = AVANCAR.has(e.key) ? 1 : VOLTAR.has(e.key) ? -1 : null;
      if (!passo) return;
      e.preventDefault();
      aoTeclar.current(passo);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  if (!estado)
    return (
      <main className="grid h-dvh place-items-center p-4">
        <p className="rounded-2xl border bg-card px-6 py-5 text-center text-lg">
          Abra o modo reunião e toque em “Abrir a apresentação”.
        </p>
      </main>
    );
  return (
    <main
      className="relative h-dvh w-screen overflow-hidden bg-black"
      onClick={(e) => passar(e.clientX < window.innerWidth / 3 ? -1 : 1)}
    >
      {estado.slides.map((s, i) => (
        // Todos já carregados: trocar de slide não espera a internet, que está ocupada com a chamada.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s}
          src={enderecoDoArquivo(s) ?? undefined}
          alt={i === estado.atual ? `Slide ${i + 1} de ${estado.slides.length}` : ""}
          aria-hidden={i !== estado.atual}
          className={cn(
            "absolute inset-0 size-full object-contain",
            i !== estado.atual && "invisible",
          )}
        />
      ))}
    </main>
  );
}
