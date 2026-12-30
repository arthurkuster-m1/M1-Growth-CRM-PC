"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { CheckCircle } from "@/lib/ui/icons";
import { opcoesDoMomento, resultadoDaSituacao, type Situacao } from "@/lib/vendas/situacoes";
import type { Resultado } from "@/lib/vendas/treino";

import { MultiplaEscolha } from "./MultiplaEscolha";
import { Cartao, PRIMARIO, SECUNDARIO } from "./pecas";

/** Uma situação do começo ao fim: a cena, três decisões e o desfecho. */
export function SituacaoAberta({
  situacao: s,
  semente,
  aoTerminar,
  aoProxima,
  aoRefazer,
  aoSair,
}: {
  situacao: Situacao;
  semente: number;
  /** Acabou a terceira decisão: guarda o resultado. */
  aoTerminar: (r: Resultado) => void;
  aoProxima: () => void;
  aoRefazer: () => void;
  aoSair: () => void;
}) {
  const [posicao, setPosicao] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const topo = useRef<HTMLDivElement>(null);
  const momento = s.momentos[posicao];
  const antes = s.momentos[posicao - 1]?.certa;

  const seguir = () => {
    setPosicao(posicao + 1);
    // A decisão nova começa em cima; o botão estava embaixo.
    if ((topo.current?.getBoundingClientRect().top ?? 0) < 0)
      topo.current?.scrollIntoView({ block: "start" });
  };

  if (!momento)
    return (
      <div ref={topo} className="grid scroll-mt-20">
        <Cartao className="mx-auto w-full max-w-2xl justify-items-center py-8 text-center">
          <CheckCircle size={48} weight="duotone" aria-hidden className="text-success-fg" />
          <h2 className="text-2xl font-bold">
            {acertos} de {s.momentos.length} decisões
          </h2>
          <div className="grid w-full gap-1 rounded-xl bg-accent-soft px-4 py-4">
            <h3 className="text-sm font-medium text-muted-foreground">
              Como termina pelo melhor caminho
            </h3>
            <p className="text-lg leading-relaxed font-semibold break-words">{s.desfecho}</p>
          </div>
          <Link
            href={`/app/vendas/metodos?licao=${s.licao}`}
            className="inline-flex min-h-11 items-center text-base font-semibold text-primary"
          >
            Rever a lição deste caso
          </Link>
          <div className="grid w-full gap-2 sm:max-w-sm">
            <button type="button" className={PRIMARIO} onClick={aoProxima}>
              Próxima situação
            </button>
            {acertos < s.momentos.length ? (
              <button type="button" className={SECUNDARIO} onClick={aoRefazer}>
                Refazer esta
              </button>
            ) : null}
            <button type="button" className={SECUNDARIO} onClick={aoSair}>
              Terminar
            </button>
          </div>
        </Cartao>
      </div>
    );

  return (
    <div ref={topo} className="grid scroll-mt-20">
      <Cartao className="mx-auto w-full max-w-2xl gap-5">
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-base font-semibold tabular-nums">
            Decisão {posicao + 1} de {s.momentos.length}
          </span>
          <div aria-hidden className="h-2 min-w-0 flex-1 rounded-full bg-secondary">
            <div
              className="h-2 rounded-full bg-primary transition-[width]"
              style={{ width: `${(posicao / s.momentos.length) * 100}%` }}
            />
          </div>
          <button
            type="button"
            onClick={aoSair}
            className="min-h-11 shrink-0 px-2 text-base font-semibold text-muted-foreground"
          >
            Sair
          </button>
        </div>
        <div className="grid gap-2 rounded-2xl bg-accent-soft px-4 py-5 sm:px-6">
          <span className="text-sm font-medium text-muted-foreground">{s.onde}</span>
          <h2 className="text-2xl leading-snug font-bold break-words">{s.titulo}</h2>
          <p className="text-base leading-relaxed break-words">{s.cena}</p>
        </div>
        {antes?.reacao ? (
          <div className="grid gap-3 rounded-xl border px-4 py-4">
            <h3 className="text-sm font-medium text-muted-foreground">
              A conversa seguiu pelo melhor caminho
            </h3>
            <p className="ml-6 rounded-xl bg-secondary px-4 py-3 text-base leading-relaxed break-words">
              <span className="block text-sm text-muted-foreground">Você</span>
              {antes.texto}
            </p>
            <p className="mr-6 rounded-xl border px-4 py-3 text-base leading-relaxed break-words">
              <span className="block text-sm text-muted-foreground">Cliente</span>
              {antes.reacao}
            </p>
          </div>
        ) : null}
        <h3 className="text-lg font-semibold">{momento.pergunta}</h3>
        <MultiplaEscolha
          key={posicao}
          opcoes={opcoesDoMomento(momento, semente + posicao)}
          aoResponder={(r) => {
            const total = acertos + (r === 2 ? 1 : 0);
            setAcertos(total);
            if (posicao === s.momentos.length - 1) aoTerminar(resultadoDaSituacao(total));
          }}
          aoSeguir={seguir}
          seguir={posicao === s.momentos.length - 1 ? "Ver como termina" : "Continuar"}
        />
      </Cartao>
    </div>
  );
}
