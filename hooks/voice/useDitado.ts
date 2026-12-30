"use client";

import { useEffect, useRef, useState } from "react";

import { juntarDitado } from "@/lib/voz/ditado";

/** O pedaço que usamos do reconhecimento de voz do navegador (o TypeScript não traz os tipos dele). */
interface Reconhecimento {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Fabrica = new () => Reconhecimento;

const fabrica = (): Fabrica | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: Fabrica; webkitSpeechRecognition?: Fabrica };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const SEM_PERMISSAO =
  "O navegador não deixou usar o microfone. Libere no cadeado, ao lado do endereço.";
const ERROS: Record<string, string> = {
  "not-allowed": SEM_PERMISSAO,
  "service-not-allowed": SEM_PERMISSAO,
  "audio-capture": "Nenhum microfone foi encontrado.",
  network: "O serviço de voz do navegador não respondeu. Escreva, ou tente de novo.",
  "language-not-supported": "Este navegador não entende português falado. Tente no Chrome.",
};

/** O navegador encerra sozinho depois de um silêncio. Recomeça, mas não para sempre. */
const SILENCIOS_SEGUIDOS = 6;
/** Ninguém recapitula por mais tempo que isso: um microfone esquecido ligado se desliga. */
const TEMPO_MAXIMO_MS = 5 * 60_000;

/**
 * DITAR: a fala vira texto enquanto a pessoa fala. O som vai para o serviço de voz do navegador; o app recebe só o
 * texto e não guarda o áudio.
 */
export function useDitado(aoOuvir: (texto: string) => void, maximo: number) {
  const [ouvindo, setOuvindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const atual = useRef<Reconhecimento | null>(null);
  const quer = useRef(false);
  const relogios = useRef<{ volta?: number; limite?: number }>({});
  const avisar = useRef(aoOuvir);
  useEffect(() => {
    avisar.current = aoOuvir;
  });

  const desligar = () => {
    quer.current = false;
    window.clearTimeout(relogios.current.volta);
    window.clearTimeout(relogios.current.limite);
    setOuvindo(false);
  };

  const sessao = (antes: string, silencios: number) => {
    const Fabrica = fabrica();
    if (!Fabrica) return desligar();
    const r = new Fabrica();
    let texto = antes;
    let ouviu = false;
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      if (atual.current !== r) return;
      ouviu = true;
      texto = juntarDitado(
        antes,
        Array.from(e.results, (x) => x[0]?.transcript ?? ""),
        maximo,
      );
      avisar.current(texto);
    };
    r.onerror = (e) => {
      const motivo = ERROS[e.error];
      if (atual.current !== r || !motivo) return;
      setErro(motivo);
      desligar();
    };
    r.onend = () => {
      if (atual.current !== r) return;
      atual.current = null;
      const seguidos = ouviu ? 0 : silencios + 1;
      if (quer.current && seguidos < SILENCIOS_SEGUIDOS)
        relogios.current.volta = window.setTimeout(() => sessao(texto, seguidos), 300);
      else desligar();
    };
    atual.current = r;
    try {
      r.start();
    } catch {
      atual.current = null;
      setErro("Não foi possível ligar o microfone. Tente de novo.");
      desligar();
    }
  };

  /** Desliga na hora e ignora o que ainda ia chegar. */
  const largar = () => {
    const r = atual.current;
    atual.current = null;
    desligar();
    r?.abort();
  };
  const largarAoSair = useRef(largar);
  useEffect(() => {
    largarAoSair.current = largar;
  });
  useEffect(() => () => largarAoSair.current(), []);

  return {
    disponivel: Boolean(fabrica()),
    ouvindo,
    erro,
    comecar: (antes: string) => {
      largar();
      setErro(null);
      quer.current = true;
      setOuvindo(true);
      relogios.current.limite = window.setTimeout(largar, TEMPO_MAXIMO_MS);
      sessao(antes, 0);
    },
    /** Para de ouvir, mas ainda recebe o fim da última frase. */
    parar: () => {
      desligar();
      atual.current?.stop();
    },
    largar,
  };
}
