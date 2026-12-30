"use client";

import Link from "next/link";
import { useState } from "react";

import {
  useBancoDeObjecoes,
  useGuardarResposta,
  useRespostasDoTreino,
  useSituacoesDaEmpresa,
} from "@/hooks/vendas/useTreinoDeVendas";
import {
  ArrowRight,
  Cards,
  ChatsCircle,
  CheckCircle,
  ListChecks,
  Microphone,
  Sparkle,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { aprovadas, type ItemDoBanco } from "@/lib/vendas/banco";
import { TIPOS_DE_OBJECAO, rotuloDaObjecao, type TipoDeObjecao } from "@/lib/vendas/objecoes";
import { SITUACOES, itemDaSituacao, type Situacao } from "@/lib/vendas/situacoes";
import {
  TAMANHO_DA_RODADA,
  escolherRodada,
  opcoesDaObjecao,
  resumoDoTreino,
  sorteador,
  type RespostaDoTreino,
  type Resultado,
} from "@/lib/vendas/treino";

import { RespostaDaObjecao } from "./BancoDeObjecoes";
import { SituacoesDaEmpresa } from "./CriarComIa";
import { MultiplaEscolha } from "./MultiplaEscolha";
import { AVISO_SEM_BANCO, Aviso, Cartao, PRIMARIO, SECUNDARIO } from "./pecas";
import { ClienteComIa } from "./Simulacao";
import { SituacaoAberta } from "./Situacoes";

type JogoDeObjecao = "cartoes" | "escolha";
interface Rodada {
  jogo: JogoDeObjecao;
  itens: ItemDoBanco[];
  semente: number;
}

const JOGOS_NA_TELA = [
  {
    id: "cartoes",
    nome: "Cartões",
    texto: "Leia a objeção, responda em voz alta e vire o cartão.",
    icone: Cards,
  },
  {
    id: "escolha",
    nome: "Múltipla escolha",
    texto: "Quatro caminhos. Escolha o que faz mais sentido.",
    icone: ListChecks,
  },
] as const;

function novaRodada(
  jogo: JogoDeObjecao,
  daVez: readonly ItemDoBanco[],
  respostas: readonly RespostaDoTreino[],
  /** Já escolhidas (as que faltaram na rodada anterior). */
  itens?: ItemDoBanco[],
): Rodada {
  const agora = Date.now();
  return {
    jogo,
    semente: agora,
    itens: itens ?? escolherRodada(daVez, respostas, agora, sorteador(agora)),
  };
}

const CARTAO_DE_JOGO =
  "grid h-full w-full content-start gap-2 rounded-xl border p-4 text-left hover:border-primary hover:bg-secondary/40 disabled:opacity-50";

interface VezDaSituacao {
  situacao: Situacao;
  semente: number;
}
/** A que a pessoa errou, a nunca vista ou a mais antiga; nunca a mesma duas vezes seguidas. */
function novaSituacao(
  todas: readonly Situacao[],
  respostas: readonly RespostaDoTreino[],
  anterior?: string,
): VezDaSituacao {
  const agora = Date.now();
  const [situacao] = escolherRodada(
    todas.filter((s) => s.id !== anterior).map((s) => ({ ...s, chave: itemDaSituacao(s.id) })),
    respostas,
    agora,
    sorteador(agora),
    1,
  );
  return { situacao: situacao!, semente: agora };
}

/** TREINO (Vendas › Treino): o progresso, a escolha do jogo e a rodada. */
export function Treino() {
  const banco = useBancoDeObjecoes();
  const treino = useRespostasDoTreino();
  const guardar = useGuardarResposta();
  const daEmpresa = useSituacoesDaEmpresa();
  const [tipo, setTipo] = useState<TipoDeObjecao | null>(null);
  const [rodada, setRodada] = useState<Rodada | null>(null);
  const [vez, setVez] = useState<VezDaSituacao | null>(null);
  const [comIa, setComIa] = useState(false);

  if (banco.isPending || treino.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!banco.data || !treino.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir o treino.</p>
        <button
          type="button"
          className={SECUNDARIO}
          onClick={() => {
            void banco.refetch();
            void treino.refetch();
          }}
        >
          Tentar de novo
        </button>
      </Cartao>
    );

  const { respostas } = treino.data;
  const prontas = aprovadas(banco.data.itens);
  // Sem as da empresa (carregando, falhou ou falta a 0751), as da agência bastam.
  const situacoes = [
    ...(daEmpresa.data?.situacoes ?? []).filter((s) => s.aprovada).map((s) => s.situacao),
    ...SITUACOES,
  ];
  const daVez = tipo ? prontas.filter((i) => i.tipo === tipo) : prontas;
  const comecar = (jogo: JogoDeObjecao, itens?: ItemDoBanco[]) => {
    setRodada(novaRodada(jogo, daVez, respostas, itens));
  };

  if (comIa)
    return (
      <ClienteComIa
        prontas={prontas}
        ofertas={banco.data.ofertas}
        respostas={respostas}
        aoSair={() => setComIa(false)}
      />
    );

  if (vez)
    return (
      <SituacaoAberta
        key={vez.semente}
        situacao={vez.situacao}
        semente={vez.semente}
        aoTerminar={(resultado) =>
          guardar({
            jogo: "situacoes",
            item: itemDaSituacao(vez.situacao.id),
            tipo: null,
            resultado,
          })
        }
        aoProxima={() => setVez(novaSituacao(situacoes, respostas, vez.situacao.id))}
        aoRefazer={() => setVez({ ...vez, semente: vez.semente + 1000 })}
        aoSair={() => setVez(null)}
      />
    );

  if (rodada)
    return (
      <RodadaDeTreino
        key={rodada.semente}
        rodada={rodada}
        aoResponder={(item, resultado) =>
          guardar({ jogo: rodada.jogo, item: item.chave, tipo: item.tipo, resultado })
        }
        aoRepetir={(itens) => comecar(rodada.jogo, itens)}
        aoSair={() => setRodada(null)}
      />
    );

  return (
    <>
      {treino.data.semBanco ? <Aviso>{AVISO_SEM_BANCO}</Aviso> : null}
      <Progresso respostas={respostas} aoTreinar={setTipo} />
      <Cartao>
        <h2 className="text-lg font-semibold">Treinar objeções</h2>
        <div role="group" aria-label="Tipo de objeção" className="flex flex-wrap gap-2">
          {[{ id: null, rotulo: "Tudo misturado" }, ...TIPOS_DE_OBJECAO].map((o) => {
            if (o.id && !prontas.some((i) => i.tipo === o.id)) return null;
            return (
              <button
                key={o.id ?? "tudo"}
                type="button"
                aria-pressed={tipo === o.id}
                onClick={() => setTipo(o.id)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-base font-medium",
                  tipo === o.id
                    ? "border-primary bg-accent-soft text-primary"
                    : "bg-card hover:bg-secondary",
                )}
              >
                {o.rotulo}
              </button>
            );
          })}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {JOGOS_NA_TELA.map(({ id, nome, texto, icone: Icone }) => (
            <li key={id}>
              <button
                type="button"
                disabled={daVez.length === 0}
                onClick={() => comecar(id)}
                className={CARTAO_DE_JOGO}
              >
                <Icone size={28} weight="duotone" aria-hidden className="text-primary" />
                <span className="text-lg font-semibold">{nome}</span>
                <span className="text-base text-muted-foreground">{texto}</span>
                <span className="text-sm font-medium text-primary">
                  {Math.min(daVez.length, TAMANHO_DA_RODADA)} objeções por rodada
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Cartao>
      <Cartao>
        <h2 className="text-lg font-semibold">Treinar a conversa</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <button type="button" onClick={() => setComIa(true)} className={CARTAO_DE_JOGO}>
              <Sparkle size={28} weight="duotone" aria-hidden className="text-primary" />
              <span className="text-lg font-semibold">Cliente com IA</span>
              <span className="text-base text-muted-foreground">
                Converse por mensagem com um cliente de mentira e veja como você foi.
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setVez(novaSituacao(situacoes, respostas))}
              className={CARTAO_DE_JOGO}
            >
              <ChatsCircle size={28} weight="duotone" aria-hidden className="text-primary" />
              <span className="text-lg font-semibold">Situações</span>
              <span className="text-base text-muted-foreground">
                Um cliente, uma cena e três decisões. Veja como ele reage a cada uma.
              </span>
              <span className="text-sm font-medium text-primary">
                {situacoes.length} situações para treinar
              </span>
            </button>
          </li>
          <li>
            <Link href="/app/vendas/roteiro" className={CARTAO_DE_JOGO}>
              <Microphone size={28} weight="duotone" aria-hidden className="text-primary" />
              <span className="text-lg font-semibold">Treinar o roteiro</span>
              <span className="text-base text-muted-foreground">
                Leia em voz alta enquanto as palavras somem, até decorar.
              </span>
            </Link>
          </li>
        </ul>
      </Cartao>
      {banco.data.podeEditar ? <SituacoesDaEmpresa ofertas={banco.data.ofertas} /> : null}
    </>
  );
}

function Progresso({
  respostas,
  aoTreinar,
}: {
  respostas: readonly RespostaDoTreino[];
  aoTreinar: (t: TipoDeObjecao) => void;
}) {
  const [agora] = useState(() => Date.now());
  const r = resumoDoTreino(respostas, Math.max(agora, Date.parse(respostas[0]?.em ?? "") || 0));
  if (respostas.length === 0) return null;
  const numeros = [
    { rotulo: "Dias seguidos", valor: String(r.diasSeguidos) },
    { rotulo: "Respostas hoje", valor: String(r.hoje) },
    { rotulo: "Acerto em 30 dias", valor: r.acerto === null ? "–" : `${r.acerto}%` },
  ];
  return (
    <Cartao>
      <h2 className="text-lg font-semibold">Seu treino</h2>
      <dl className="grid divide-y rounded-xl border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {numeros.map((n) => (
          <div
            key={n.rotulo}
            className="flex items-center justify-between gap-3 px-4 py-3 sm:grid sm:justify-stretch sm:gap-0.5"
          >
            <dt className="text-sm text-muted-foreground">{n.rotulo}</dt>
            <dd className="text-xl font-bold tabular-nums">{n.valor}</dd>
          </div>
        ))}
      </dl>
      {r.treinarMais ? (
        <button
          type="button"
          onClick={() => aoTreinar(r.treinarMais!)}
          className="flex min-h-12 items-center gap-2 rounded-xl bg-accent-soft px-4 py-2 text-left text-base font-medium text-primary"
        >
          <span className="min-w-0 flex-1">
            Onde você mais erra: {rotuloDaObjecao(r.treinarMais).toLowerCase()}. Treinar só isso
          </span>
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </button>
      ) : null}
      <p className="text-sm text-muted-foreground">
        O gerente acompanha o treino da equipe em Vendas › Equipe.
      </p>
    </Cartao>
  );
}

// ─── a rodada ─────────────────────────────────────────────────────────────────────────────────

function RodadaDeTreino({
  rodada,
  aoResponder,
  aoRepetir,
  aoSair,
}: {
  rodada: Rodada;
  aoResponder: (item: ItemDoBanco, r: Resultado) => void;
  aoRepetir: (itens?: ItemDoBanco[]) => void;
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
      <div className="grid gap-1 rounded-2xl bg-accent-soft px-4 py-8 text-center sm:px-8">
        <span className="text-sm font-medium text-muted-foreground">
          {rotuloDaObjecao(item.tipo)}
        </span>
        <h2 className="text-2xl leading-snug font-bold break-words">“{item.objecao}”</h2>
      </div>
      {jogo === "cartoes" ? (
        <Cartoes
          key={posicao}
          item={item}
          aoResponder={(r) => {
            responder(r);
            setPosicao(posicao + 1);
          }}
        />
      ) : (
        <Multipla
          key={posicao}
          item={item}
          semente={rodada.semente + posicao}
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

function Cartoes({
  item,
  aoResponder,
}: {
  item: ItemDoBanco;
  aoResponder: (r: Resultado) => void;
}) {
  const [virado, setVirado] = useState(false);
  if (!virado)
    return (
      <>
        <p className="text-center text-base">Responda em voz alta, como numa venda de verdade.</p>
        <button type="button" className={PRIMARIO} onClick={() => setVirado(true)}>
          Virar o cartão
        </button>
      </>
    );
  return (
    <>
      <RespostaDaObjecao item={item} />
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
  item,
  semente,
  aoResponder,
  aoSeguir,
  ultima,
}: {
  item: ItemDoBanco;
  semente: number;
  aoResponder: (r: Resultado) => void;
  aoSeguir: () => void;
  ultima: boolean;
}) {
  const [opcoes] = useState(() => opcoesDaObjecao(item, sorteador(semente)));
  return (
    <>
      <p className="text-base font-medium">Qual caminho faz mais sentido?</p>
      <MultiplaEscolha
        opcoes={opcoes}
        aoResponder={aoResponder}
        aoSeguir={aoSeguir}
        seguir={ultima ? "Ver o resultado" : "Próxima"}
      />
    </>
  );
}
