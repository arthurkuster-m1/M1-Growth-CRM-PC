"use client";

import { useState } from "react";

import {
  useFazerLicao,
  useGuardarResposta,
  useLicoes,
  useRespostasDoTreino,
} from "@/hooks/vendas/useTreinoDeVendas";
import { CaretDown, Cards, ListChecks } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { cartasDoMetodo, opcoesDaCarta, quantasSabe, type Carta } from "@/lib/vendas/exemplos";
import { itemDaLicao, metodosEmVigor } from "@/lib/vendas/metodos";
import { TAMANHO_DA_RODADA } from "@/lib/vendas/treino";

import { Cartao, Escolha, Partes, SECUNDARIO } from "./pecas";
import { EscolherJogo, RodadaDeTreino, novaRodada, type JogoDaRodada } from "./Rodada";

export interface TreinoDasCartas {
  jogo: JogoDaRodada;
  cartas: readonly Carta[];
}

/** Uma rodada com as cartas dos métodos. Serve à lição, ao método inteiro e à aba Treino. */
export function TreinarCartas({ jogo, cartas, aoSair }: TreinoDasCartas & { aoSair: () => void }) {
  const respostas = useRespostasDoTreino().data?.respostas ?? [];
  const guardar = useGuardarResposta();
  const fazer = useFazerLicao();
  const [rodada, setRodada] = useState(() => novaRodada(jogo, cartas, respostas));
  return (
    <RodadaDeTreino
      key={rodada.semente}
      rodada={rodada}
      frente={(c) => (
        <div className="grid gap-2 rounded-2xl bg-accent-soft px-4 py-6 sm:px-6">
          <span className="text-sm font-medium text-muted-foreground">{c.rotulo}</span>
          <h2 className="text-lg leading-relaxed font-semibold break-words sm:text-xl sm:leading-relaxed">
            {c.cena}
          </h2>
        </div>
      )}
      verso={(c) => (
        <Partes
          partes={[
            { rotulo: "Um bom caminho", texto: c.certa.texto, destaque: true },
            { rotulo: "Por que funciona", texto: c.certa.porque },
            { rotulo: "Um erro comum", texto: c.erradas[0].texto, ruim: true },
            { rotulo: "Por que atrapalha", texto: c.erradas[0].porque },
          ]}
        />
      )}
      opcoes={opcoesDaCarta}
      convite="Diga em voz alta o que você faria."
      pergunta="Qual é o melhor caminho?"
      aoResponder={(c, resultado) =>
        // O exercício da própria lição: acertar aqui também a marca como feita.
        jogo === "escolha" && c.chave === itemDaLicao(c.licao)
          ? fazer(c.licao, resultado)
          : guardar({ jogo, item: c.chave, tipo: null, resultado })
      }
      aoRepetir={(itens) => setRodada(novaRodada(jogo, cartas, respostas, itens))}
      aoSair={aoSair}
    />
  );
}

/** "Treinar o SPIN" e "10 exemplos para treinar": quanto a pessoa já sabe e os dois jogos. */
export function JogosDasCartas({
  titulo,
  cartas,
  aoComecar,
}: {
  titulo: string;
  cartas: readonly Carta[];
  aoComecar: (t: TreinoDasCartas) => void;
}) {
  const treino = useRespostasDoTreino();
  const jogos = [
    { id: "cartoes", nome: "Cartões", icone: Cards },
    { id: "escolha", nome: "Múltipla escolha", icone: ListChecks },
  ] as const;
  return (
    <div role="group" aria-label={titulo} className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-lg font-semibold">{titulo}</h3>
        <span className="text-sm font-medium tabular-nums">
          Você já sabe {quantasSabe(cartas, treino.data?.respostas ?? [])} de {cartas.length}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {jogos.map(({ id, nome, icone: Icone }) => (
          <button
            key={id}
            type="button"
            // Espera o que a pessoa já respondeu: é o que decide quais cartas vêm primeiro.
            disabled={treino.isPending}
            onClick={() => aoComecar({ jogo: id, cartas })}
            className={SECUNDARIO}
          >
            <Icone size={22} weight="duotone" aria-hidden className="text-primary" />
            {nome}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Os exemplos por escrito, para ler antes de treinar ou usar numa conversa com a equipe. */
export function LerExemplos({ cartas }: { cartas: readonly Carta[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left text-base font-semibold hover:bg-secondary/60"
      >
        Ler os {cartas.length} exemplos
        <CaretDown
          size={18}
          aria-hidden
          className={cn("shrink-0 transition-transform", aberto && "rotate-180")}
        />
      </button>
      {aberto ? (
        <ol className="divide-y border-t">
          {cartas.map((c, i) => (
            <li key={c.chave} className="grid gap-1.5 px-4 py-4">
              <p className="text-base leading-relaxed break-words">
                <span className="font-semibold tabular-nums">{i + 1}.</span> {c.cena}
              </p>
              <p className="text-base leading-relaxed font-semibold break-words text-primary">
                {c.certa.texto}
              </p>
              <p className="text-sm leading-relaxed break-words text-muted-foreground">
                {c.certa.porque}
              </p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** "Treinar os métodos", na aba Treino: tudo misturado ou um método por vez. */
export function TreinarMetodos({ aoComecar }: { aoComecar: (t: TreinoDasCartas) => void }) {
  const licoes = useLicoes();
  const [metodo, setMetodo] = useState<string | null>(null);
  // Sem o que a agência editou (carregando ou falhou), o texto original serve.
  const metodos = metodosEmVigor(licoes.data?.editadas ?? {});
  const cartas = metodos.filter((m) => !metodo || m.id === metodo).flatMap(cartasDoMetodo);
  return (
    <Cartao>
      <h2 className="text-lg font-semibold">Treinar os métodos</h2>
      <Escolha
        rotulo="Método"
        rotuloEscondido
        opcoes={[
          { id: "tudo", rotulo: "Tudo misturado" },
          ...metodos.map((m) => ({ id: m.id as string, rotulo: m.nome })),
        ]}
        valor={metodo ?? "tudo"}
        aoEscolher={(v) => setMetodo(v === "tudo" ? null : v)}
      />
      <EscolherJogo
        rotulo="Jogos dos métodos"
        textos={{
          cartoes: "Leia a cena, diga o que faria e vire o cartão.",
          escolha: "Três caminhos. Escolha o que ajuda mais o cliente.",
        }}
        rodape={`${TAMANHO_DA_RODADA} por rodada, de ${cartas.length} exemplos`}
        desligado={licoes.isPending}
        aoEscolher={(jogo) => aoComecar({ jogo, cartas })}
      />
    </Cartao>
  );
}
