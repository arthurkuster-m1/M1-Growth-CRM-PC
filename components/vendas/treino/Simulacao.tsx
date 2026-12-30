"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  useSimulacao,
  useSituacaoDaSimulacao,
  type ImpedimentoDaIa,
} from "@/hooks/vendas/useTreinoDeVendas";
import { ApiError } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import type { ItemDoBanco } from "@/lib/vendas/banco";
import { licaoPorId } from "@/lib/vendas/metodos";
import { TIPOS_DE_OBJECAO, type TipoDeObjecao } from "@/lib/vendas/objecoes";
import {
  CLIENTES,
  MAXIMO_DE_FALAS,
  MINIMO_DE_FALAS,
  NOTAS,
  TAMANHO_DA_FALA,
  clientePorId,
  falasDoVendedor,
  type Avaliacao,
  type Cenario,
  type ClienteSimulado,
  type DesfechoDaConversa,
  type Fala,
} from "@/lib/vendas/simulacao";
import { escolherRodada, sorteador, type RespostaDoTreino } from "@/lib/vendas/treino";

import { Aviso, CAMPO, Cartao, Escolha, PRIMARIO, Rotulado, SECUNDARIO } from "./pecas";

const IMPEDIMENTOS: Record<ImpedimentoDaIa, string> = {
  sem_chave:
    "A IA ainda não está ligada para esta empresa. Quem liga é a agência, em Configurações › IA da agência.",
  teto_do_mes: "O limite de gasto da IA neste mês foi atingido. Ele recomeça no próximo mês.",
  limite_do_dia: "Você já treinou bastante com a IA hoje. Amanhã tem mais.",
};
const OUTRA_COISA = "outra-coisa";
const SURPRESA = "surpresa";

const mensagemDoErro = (e: unknown): string =>
  e instanceof ApiError && e.message ? e.message : "A resposta não chegou. Tente de novo.";

/** Cliente com IA: escolher o cliente, conversar e ver como foi. */
export function ClienteComIa({
  prontas,
  ofertas,
  respostas,
  aoSair,
}: {
  /** As objeções com resposta aprovada. */
  prontas: readonly ItemDoBanco[];
  ofertas: ReadonlyArray<{ chave: string; titulo: string }>;
  respostas: readonly RespostaDoTreino[];
  aoSair: () => void;
}) {
  const situacao = useSituacaoDaSimulacao();
  const [cliente, setCliente] = useState<ClienteSimulado["id"]>(CLIENTES[0].id);
  const [oferta, setOferta] = useState<string>(ofertas[0]?.chave ?? OUTRA_COISA);
  const [produto, setProduto] = useState("");
  const [duvida, setDuvida] = useState<TipoDeObjecao | typeof SURPRESA>(SURPRESA);
  const [conversa, setConversa] = useState<{ cenario: Cenario; vez: number } | null>(null);

  if (conversa)
    return (
      <Conversa
        key={conversa.vez}
        cenario={conversa.cenario}
        aoRepetir={() => setConversa({ ...conversa, vez: conversa.vez + 1 })}
        aoTrocar={() => {
          setConversa(null);
          void situacao.refetch();
        }}
        aoSair={aoSair}
      />
    );

  const daOferta = oferta !== OUTRA_COISA;
  const impedimento = situacao.data?.impedimento ?? null;
  const pronto = situacao.isSuccess && !impedimento && (daOferta || produto.trim().length >= 3);
  const comecar = () => {
    const agora = Date.now();
    const servem = prontas.filter(
      (i) =>
        (duvida === SURPRESA || i.tipo === duvida) &&
        (!i.oferta || (daOferta && i.oferta === oferta)),
    );
    setConversa({
      vez: agora,
      cenario: {
        cliente,
        oferta: daOferta ? oferta : null,
        produto: daOferta ? "" : produto.trim(),
        // As que a pessoa errou ou nunca viu vêm antes, como nos cartões.
        objecoes: escolherRodada(servem, respostas, agora, sorteador(agora), 2).map((i) => i.chave),
      },
    });
  };

  return (
    <Cartao className="mx-auto w-full max-w-2xl gap-6">
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 className="text-2xl font-bold">Cliente com IA</h2>
          <p className="text-base text-muted-foreground">
            Você conversa por mensagem. No fim, vê o que funcionou e o que dizer melhor.
          </p>
        </div>
        <button
          type="button"
          onClick={aoSair}
          className="min-h-11 shrink-0 px-2 text-base font-semibold text-muted-foreground"
        >
          Sair
        </button>
      </div>
      {impedimento ? <Aviso>{IMPEDIMENTOS[impedimento]}</Aviso> : null}
      {situacao.isError ? (
        <div className="grid gap-2">
          <Aviso>Não foi possível falar com a IA agora.</Aviso>
          <button type="button" className={SECUNDARIO} onClick={() => void situacao.refetch()}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-base font-medium">Com quem você quer treinar?</legend>
        {CLIENTES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cliente === c.id}
            onClick={() => setCliente(c.id)}
            className={cn(
              "grid gap-0.5 rounded-xl border px-4 py-3 text-left",
              cliente === c.id ? "border-primary bg-accent-soft" : "bg-card hover:bg-secondary",
            )}
          >
            <span className="text-base font-semibold">{c.nome}</span>
            <span className="text-base text-muted-foreground">{c.texto}</span>
          </button>
        ))}
      </fieldset>
      {ofertas.length ? (
        <Escolha
          rotulo="O que você está vendendo?"
          opcoes={[
            ...ofertas.map((o) => ({ id: o.chave, rotulo: o.titulo })),
            { id: OUTRA_COISA, rotulo: "Outra coisa" },
          ]}
          valor={oferta}
          aoEscolher={(v) => v && setOferta(v)}
        />
      ) : null}
      {daOferta ? null : (
        <Rotulado rotulo={ofertas.length ? "O que é?" : "O que você está vendendo?"}>
          {(id) => (
            <input
              id={id}
              value={produto}
              maxLength={300}
              onChange={(e) => setProduto(e.target.value)}
              placeholder="Ex.: plano de acompanhamento de 6 meses"
              className={cn(CAMPO, "min-h-12")}
            />
          )}
        </Rotulado>
      )}
      <Escolha
        rotulo="Que dúvida ele vai ter?"
        opcoes={[
          { id: SURPRESA, rotulo: "Surpresa" },
          ...TIPOS_DE_OBJECAO.filter((t) => prontas.some((i) => i.tipo === t.id)),
        ]}
        valor={duvida}
        aoEscolher={(v) => v && setDuvida(v)}
      />
      <div className="grid gap-2">
        <button type="button" className={PRIMARIO} disabled={!pronto} onClick={comecar}>
          Começar a conversa
        </button>
        <p className="text-sm text-muted-foreground">
          A conversa não fica guardada, só o resultado. Não escreva dados de clientes de verdade.
        </p>
      </div>
    </Cartao>
  );
}

function Balao({ de, texto }: Fala) {
  const meu = de === "vendedor";
  return (
    <p
      className={cn(
        "max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed break-words whitespace-pre-wrap",
        meu ? "justify-self-end bg-accent-soft" : "justify-self-start border bg-card",
      )}
    >
      <span className="block text-sm text-muted-foreground">{meu ? "Você" : "Cliente"}</span>
      {texto}
    </p>
  );
}

function Conversa({
  cenario,
  aoRepetir,
  aoTrocar,
  aoSair,
}: {
  cenario: Cenario;
  aoRepetir: () => void;
  aoTrocar: () => void;
  aoSair: () => void;
}) {
  const cliente = clientePorId(cenario.cliente);
  const [falas, setFalas] = useState<Fala[]>([{ de: "cliente", texto: cliente.abertura }]);
  const [texto, setTexto] = useState("");
  const [fim, setFim] = useState<DesfechoDaConversa | null>(null);
  const { responder, avaliar } = useSimulacao();
  const topo = useRef<HTMLDivElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const avaliacao = avaliar.data?.avaliacao;

  const minhas = falasDoVendedor(falas);
  const esperando = responder.isPending;
  const acabou = fim !== null || (minhas >= MAXIMO_DE_FALAS && falas.at(-1)!.de === "cliente");

  useEffect(() => {
    // A mensagem nova aparece embaixo; a avaliação começa em cima.
    if (avaliacao) topo.current?.scrollIntoView({ block: "start" });
    else if (falas.length > 1) final.current?.scrollIntoView({ block: "end" });
  }, [falas.length, esperando, avaliacao]);

  const pedir = (conversa: Fala[]) =>
    responder.mutate(
      { cenario, conversa },
      {
        onSuccess: (r) => {
          setFalas([...conversa, { de: "cliente", texto: r.texto }]);
          setFim(r.fim);
        },
      },
    );
  const enviar = () => {
    const minha = texto.trim();
    if (!minha || esperando || avaliar.isPending || falas.at(-1)!.de === "vendedor") return;
    const conversa: Fala[] = [...falas, { de: "vendedor", texto: minha }];
    setFalas(conversa);
    setTexto("");
    pedir(conversa);
  };

  if (avaliacao)
    return (
      <div ref={topo} className="grid scroll-mt-20">
        <ComoFoi
          avaliacao={avaliacao}
          falas={falas}
          aoRepetir={aoRepetir}
          aoTrocar={aoTrocar}
          aoSair={aoSair}
        />
      </div>
    );

  return (
    <Cartao className="mx-auto w-full max-w-2xl gap-4">
      <div className="flex items-center gap-3">
        <div className="grid min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{cliente.nome}</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {minhas} de {MAXIMO_DE_FALAS} mensagens suas
          </span>
        </div>
        <button
          type="button"
          onClick={aoSair}
          className="min-h-11 shrink-0 px-2 text-base font-semibold text-muted-foreground"
        >
          Sair
        </button>
      </div>
      <div
        role="log"
        aria-label="Conversa"
        className="grid content-start gap-3 rounded-xl bg-secondary/40 p-3 sm:p-4"
      >
        {falas.map((f, i) => (
          <Balao key={i} {...f} />
        ))}
        {esperando ? (
          <p className="text-base text-muted-foreground">O cliente está escrevendo…</p>
        ) : null}
      </div>
      {responder.isError && !esperando ? (
        <div className="grid gap-2">
          <Aviso>{mensagemDoErro(responder.error)}</Aviso>
          <button type="button" className={SECUNDARIO} onClick={() => pedir(falas)}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {acabou ? (
        <p role="status" className="text-base font-medium">
          {fim === "fechou"
            ? "O cliente topou o próximo passo."
            : fim === "desistiu"
              ? "O cliente encerrou a conversa."
              : "A conversa chegou ao limite de mensagens."}
        </p>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <Rotulado rotulo="Sua mensagem">
            {(id) => (
              <textarea
                id={id}
                rows={3}
                value={texto}
                maxLength={TAMANHO_DA_FALA}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  // No computador, Enter envia e Shift+Enter pula a linha. No meio de um acento, não.
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                  if (!window.matchMedia?.("(pointer: fine)").matches) return;
                  e.preventDefault();
                  enviar();
                }}
                className={cn(CAMPO, "py-3")}
              />
            )}
          </Rotulado>
          <button
            type="submit"
            className={PRIMARIO}
            disabled={!texto.trim() || esperando || falas.at(-1)!.de === "vendedor"}
          >
            Enviar
          </button>
        </form>
      )}
      {avaliar.isError ? <Aviso>{mensagemDoErro(avaliar.error)}</Aviso> : null}
      {minhas >= MINIMO_DE_FALAS ? (
        <button
          type="button"
          className={acabou ? PRIMARIO : SECUNDARIO}
          disabled={esperando || avaliar.isPending}
          onClick={() => avaliar.mutate({ cenario, conversa: falas })}
        >
          {avaliar.isPending ? "Lendo a conversa…" : "Terminar e ver como fui"}
        </button>
      ) : (
        <p className="text-sm text-muted-foreground">
          Com {MINIMO_DE_FALAS} mensagens suas já dá para ver como você foi.
        </p>
      )}
      <div ref={final} className="scroll-mb-24" />
    </Cartao>
  );
}

function ComoFoi({
  avaliacao: a,
  falas,
  aoRepetir,
  aoTrocar,
  aoSair,
}: {
  avaliacao: Avaliacao;
  falas: readonly Fala[];
  aoRepetir: () => void;
  aoTrocar: () => void;
  aoSair: () => void;
}) {
  const licao = a.licao ? licaoPorId(a.licao) : null;
  return (
    <Cartao className="mx-auto w-full max-w-2xl gap-6">
      <div className="grid gap-2 rounded-2xl bg-accent-soft px-4 py-5 sm:px-6">
        <h2 className="text-2xl font-bold">{NOTAS[a.nota].rotulo}</h2>
        <p className="text-base leading-relaxed break-words">{a.resumo}</p>
      </div>
      {a.bom.length ? (
        <section className="grid gap-3">
          <h3 className="text-lg font-semibold">O que funcionou</h3>
          {a.bom.map((b, i) => (
            <div key={i} className="grid gap-1 rounded-xl border px-4 py-4">
              {b.fala ? <p className="text-base break-words">“{b.fala}”</p> : null}
              <p className="text-base break-words text-muted-foreground">{b.porque}</p>
            </div>
          ))}
        </section>
      ) : null}
      {a.melhorar.length ? (
        <section className="grid gap-3">
          <h3 className="text-lg font-semibold">O que dizer melhor</h3>
          {a.melhorar.map((m, i) => (
            <div key={i} className="grid gap-3 rounded-xl border px-4 py-4">
              <div className="grid gap-1">
                {m.fala ? <p className="text-base break-words">“{m.fala}”</p> : null}
                <p className="text-base break-words text-muted-foreground">{m.porque}</p>
              </div>
              <p className="rounded-xl bg-accent-soft px-4 py-3 text-base leading-relaxed font-medium break-words">
                <span className="block text-sm font-normal text-muted-foreground">
                  Na próxima, tente
                </span>
                {m.melhor}
              </p>
            </div>
          ))}
        </section>
      ) : null}
      {licao ? (
        <Link
          href={`/app/vendas/metodos?licao=${licao.id}`}
          className="inline-flex min-h-11 items-center text-base font-semibold text-primary"
        >
          Rever a lição: {licao.nome}
        </Link>
      ) : null}
      <details className="rounded-xl border">
        <summary className="min-h-12 cursor-pointer px-4 py-3 text-base font-semibold">
          Ver a conversa
        </summary>
        <div className="grid gap-3 px-4 pb-4">
          {falas.map((f, i) => (
            <Balao key={i} {...f} />
          ))}
        </div>
      </details>
      <div className="grid gap-2">
        <button type="button" className={PRIMARIO} onClick={aoRepetir}>
          Tentar com o mesmo cliente
        </button>
        <button type="button" className={SECUNDARIO} onClick={aoTrocar}>
          Escolher outro cliente
        </button>
        <button type="button" className={SECUNDARIO} onClick={aoSair}>
          Terminar
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        Quem avalia é uma IA, e ela pode errar. Na dúvida, vale o que a sua empresa combinou.
      </p>
    </Cartao>
  );
}
