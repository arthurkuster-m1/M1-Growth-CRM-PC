"use client";

import { useState, type ReactNode } from "react";

import { Cards, CheckCircle, ListChecks } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  escolherRodada,
  sorteador,
  type Opcao,
  type RespostaDoTreino,
  type Resultado,
} from "@/lib/vendas/treino";

import { MultiplaEscolha } from "./MultiplaEscolha";
import { Cartao, PRIMARIO, SECUNDARIO } from "./pecas";

/** A RODADA de treino: até dez cartas, em cartões ou em múltipla escolha. Serve às objeções e aos métodos. */
export type JogoDaRodada = "cartoes" | "escolha";
export interface Rodada<T> {
  jogo: JogoDaRodada;
  itens: T[];
  semente: number;
}

export function novaRodada<T extends { chave: string }>(
  jogo: JogoDaRodada,
  daVez: readonly T[],
  respostas: readonly RespostaDoTreino[],
  /** Já escolhidas (as que faltaram na rodada anterior). */
  itens?: T[],
): Rodada<T> {
  const agora = Date.now();
  return {
    jogo,
    semente: agora,
    itens: itens ?? escolherRodada(daVez, respostas, agora, sorteador(agora)),
  };
}

export const CARTAO_DE_JOGO =
  "grid h-full w-full content-start gap-2 rounded-xl border p-4 text-left hover:border-primary hover:bg-secondary/40 disabled:opacity-50";

/** Os dois jogos, em cartões grandes. */
export function EscolherJogo({
  rotulo,
  textos,
  rodape,
  desligado,
  aoEscolher,
}: {
  /** De quem são os jogos, para quem usa leitor de tela. */
  rotulo: string;
  textos: Record<JogoDaRodada, string>;
  rodape: string;
  desligado: boolean;
  aoEscolher: (j: JogoDaRodada) => void;
}) {
  const jogos = [
    { id: "cartoes", nome: "Cartões", icone: Cards },
    { id: "escolha", nome: "Múltipla escolha", icone: ListChecks },
  ] as const;
  return (
    <ul aria-label={rotulo} className="grid gap-3 sm:grid-cols-2">
      {jogos.map(({ id, nome, icone: Icone }) => (
        <li key={id}>
          <button
            type="button"
            disabled={desligado}
            onClick={() => aoEscolher(id)}
            className={CARTAO_DE_JOGO}
          >
            <Icone size={28} weight="duotone" aria-hidden className="text-primary" />
            <span className="text-lg font-semibold">{nome}</span>
            <span className="text-base text-muted-foreground">{textos[id]}</span>
            <span className="text-sm font-medium text-primary">{rodape}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function RodadaDeTreino<T extends { chave: string }>({
  rodada,
  frente,
  verso,
  opcoes,
  convite,
  pergunta,
  aoResponder,
  aoRepetir,
  aoSair,
}: {
  rodada: Rodada<T>;
  frente: (item: T) => ReactNode;
  verso: (item: T) => ReactNode;
  opcoes: (item: T, sorteio: () => number) => Opcao[];
  /** O que fazer antes de virar o cartão. */
  convite: string;
  /** A pergunta acima das opções. */
  pergunta: string;
  aoResponder: (item: T, r: Resultado) => void;
  aoRepetir: (itens?: T[]) => void;
  aoSair: () => void;
}) {
  const [posicao, setPosicao] = useState(0);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const { itens, jogo } = rodada;
  const item = itens[posicao];
  const responder = (r: Resultado) => {
    aoResponder(itens[posicao]!, r);
    setResultados((x) => [...x, r]);
  };

  if (!item) {
    const erradas = itens.filter((_, i) => resultados[i] !== 2);
    return (
      <Cartao className="mx-auto w-full max-w-2xl justify-items-center py-8 text-center">
        <CheckCircle size={48} weight="duotone" aria-hidden className="text-success-fg" />
        <h2 className="text-2xl font-bold">
          {itens.length - erradas.length} de {itens.length}
        </h2>
        <p className="text-base text-muted-foreground">
          {erradas.length === 0
            ? "Você sabia todas. Elas voltam daqui a alguns dias, para não esquecer."
            : "As que faltaram aparecem primeiro no próximo treino."}
        </p>
        <div className="grid w-full gap-2 sm:max-w-sm">
          {erradas.length > 0 ? (
            <button type="button" className={PRIMARIO} onClick={() => aoRepetir(erradas)}>
              Treinar as que faltaram
            </button>
          ) : null}
          <button
            type="button"
            className={erradas.length > 0 ? SECUNDARIO : PRIMARIO}
            onClick={() => aoRepetir()}
          >
            Outra rodada
          </button>
          <button type="button" className={SECUNDARIO} onClick={aoSair}>
            Terminar
          </button>
        </div>
      </Cartao>
    );
  }

  return (
    <Cartao className="mx-auto w-full max-w-2xl gap-5">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-base font-semibold tabular-nums">
          {posicao + 1} de {itens.length}
        </span>
        <div aria-hidden className="h-2 min-w-0 flex-1 rounded-full bg-secondary">
          <div
            className="h-2 rounded-full bg-primary transition-[width]"
            style={{ width: `${(posicao / itens.length) * 100}%` }}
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
      {frente(item)}
      {jogo === "cartoes" ? (
        <Virar
          key={posicao}
          convite={convite}
          verso={verso(item)}
          aoResponder={(r) => {
            responder(r);
            setPosicao(posicao + 1);
          }}
        />
      ) : (
        <Multipla
          key={posicao}
          pergunta={pergunta}
          opcoes={() => opcoes(item, sorteador(rodada.semente + posicao))}
          aoResponder={responder}
          aoSeguir={() => setPosicao(posicao + 1)}
          ultima={posicao === itens.length - 1}
        />
      )}
    </Cartao>
  );
}

const AVALIACOES = [
  { r: 0, rotulo: "Não sabia" },
  { r: 1, rotulo: "Quase" },
  { r: 2, rotulo: "Sabia" },
] as const;

function Virar({
  convite,
  verso,
  aoResponder,
}: {
  convite: string;
  verso: ReactNode;
  aoResponder: (r: Resultado) => void;
}) {
  const [virado, setVirado] = useState(false);
  if (!virado)
    return (
      <>
        <p className="text-center text-base">{convite}</p>
        <button type="button" className={PRIMARIO} onClick={() => setVirado(true)}>
          Virar o cartão
        </button>
      </>
    );
  return (
    <>
      {verso}
      <div className="grid gap-2">
        <p className="text-base font-medium">Você respondeu parecido?</p>
        <div className="grid grid-cols-3 gap-2">
          {AVALIACOES.map((a) => (
            <button
              key={a.r}
              type="button"
              onClick={() => aoResponder(a.r)}
              className={cn(a.r === 2 ? PRIMARIO : SECUNDARIO, "px-2")}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function Multipla({
  pergunta,
  opcoes: sortear,
  aoResponder,
  aoSeguir,
  ultima,
}: {
  pergunta: string;
  opcoes: () => Opcao[];
  aoResponder: (r: Resultado) => void;
  aoSeguir: () => void;
  ultima: boolean;
}) {
  const [opcoes] = useState(sortear);
  return (
    <>
      <p className="text-base font-medium">{pergunta}</p>
      <MultiplaEscolha
        opcoes={opcoes}
        aoResponder={aoResponder}
        aoSeguir={aoSeguir}
        seguir={ultima ? "Ver o resultado" : "Próxima"}
      />
    </>
  );
}
