"use client";

import { useEffect, useRef, useState } from "react";

import { useFazerLicao, useLicoes } from "@/hooks/vendas/useTreinoDeVendas";
import { CaretLeft, CaretRight, CheckCircle, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { cartasDaLicao, cartasDoMetodo } from "@/lib/vendas/exemplos";
import { metodosEmVigor, opcoesDaLicao, textoDe, type Metodo } from "@/lib/vendas/metodos";

import {
  JogosDasCartas,
  LerExemplos,
  TreinarCartas,
  type TreinoDasCartas,
} from "./CartasDosMetodos";
import { JanelaDaLicao, NoRoteiro } from "./licao";
import { MultiplaEscolha } from "./MultiplaEscolha";
import { Cartao, SECUNDARIO } from "./pecas";

/** MÉTODOS (Vendas › Métodos): SPIN, CLOSER, Sandler e Challenger em lições curtas. A lição conta como feita ao acertar o exercício. */
export function Metodos({ inicial }: { inicial?: string }) {
  const licoes = useLicoes();
  const [aberta, setAberta] = useState<string | null>(inicial ?? null);
  const [treino, setTreino] = useState<TreinoDasCartas | null>(null);
  /** Saiu do treino da lição: volta para a parte dos exemplos, e não para o começo. */
  const [voltou, setVoltou] = useState(false);
  const topo = useRef<HTMLDivElement>(null);

  if (licoes.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!licoes.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir as lições.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void licoes.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );

  const metodos = metodosEmVigor(licoes.data.editadas);
  const feitas = new Set(licoes.data.feitas);
  // A lição é longa: a próxima, e o treino, começam do começo.
  const subir = () => {
    if ((topo.current?.getBoundingClientRect().top ?? 0) < 0)
      topo.current?.scrollIntoView({ block: "start" });
  };
  const ir = (id: string | null) => {
    setAberta(id);
    setVoltou(false);
    subir();
  };
  const treinar = (t: TreinoDasCartas) => {
    setTreino(t);
    subir();
  };
  const metodo = metodos.find((m) => m.licoes.some((l) => l.id === aberta));

  return (
    <div ref={topo} className="grid min-w-0 scroll-mt-20 gap-5">
      {treino ? (
        <TreinarCartas
          {...treino}
          aoSair={() => {
            setTreino(null);
            setVoltou(true);
          }}
        />
      ) : metodo ? (
        <LicaoAberta
          key={aberta}
          metodo={metodo}
          posicao={metodo.licoes.findIndex((l) => l.id === aberta)}
          editada={aberta! in licoes.data.editadas}
          podeEditar={licoes.data.podeEditar}
          voltou={voltou}
          aoIr={ir}
          aoTreinar={treinar}
        />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {metodos.map((m) => (
            <CartaoDoMetodo
              key={m.id}
              metodo={m}
              feitas={feitas}
              aoAbrir={ir}
              aoTreinar={treinar}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Letra({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-xl font-bold text-primary"
    >
      {children}
    </span>
  );
}

function CartaoDoMetodo({
  metodo: m,
  feitas,
  aoAbrir,
  aoTreinar,
}: {
  metodo: Metodo;
  feitas: ReadonlySet<string>;
  aoAbrir: (id: string) => void;
  aoTreinar: (t: TreinoDasCartas) => void;
}) {
  const quantas = m.licoes.filter((l) => feitas.has(l.id)).length;
  return (
    <Cartao>
      <div className="grid gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-2xl font-bold">{m.nome}</h2>
          <span className="shrink-0 text-sm font-medium tabular-nums">
            {quantas} de {m.licoes.length} feitas
          </span>
        </div>
        <p className="text-sm text-muted-foreground">Criado por {m.autor}</p>
      </div>
      <p className="text-base leading-relaxed">{m.resumo}</p>
      <p className="rounded-xl bg-secondary px-4 py-3 text-base leading-relaxed">{m.quando}</p>
      <ol className="divide-y overflow-hidden rounded-xl border">
        {m.licoes.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => aoAbrir(l.id)}
              className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-secondary/60 sm:px-4"
            >
              <Letra>{l.letra}</Letra>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-base font-semibold">{l.nome}</span>
                <span className="text-sm text-muted-foreground">{l.ideia}</span>
              </span>
              {feitas.has(l.id) ? (
                <CheckCircle
                  size={24}
                  weight="fill"
                  aria-label="Feita"
                  className="shrink-0 text-success-fg"
                />
              ) : (
                <CaretRight size={18} aria-hidden className="shrink-0 text-muted-foreground" />
              )}
            </button>
          </li>
        ))}
      </ol>
      <JogosDasCartas
        titulo={`Treinar o ${m.nome}`}
        cartas={cartasDoMetodo(m)}
        aoComecar={aoTreinar}
      />
    </Cartao>
  );
}

function LicaoAberta({
  metodo,
  posicao,
  editada,
  podeEditar,
  voltou,
  aoIr,
  aoTreinar,
}: {
  metodo: Metodo;
  posicao: number;
  editada: boolean;
  podeEditar: boolean;
  voltou: boolean;
  aoIr: (id: string | null) => void;
  aoTreinar: (t: TreinoDasCartas) => void;
}) {
  const fazer = useFazerLicao();
  const [editando, setEditando] = useState(false);
  const l = metodo.licoes[posicao]!;
  const proxima = metodo.licoes[posicao + 1];
  const cartas = cartasDaLicao(metodo, l);
  const exemplos = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (voltou) exemplos.current?.scrollIntoView?.({ block: "center" });
  }, [voltou]);
  return (
    <Cartao className="mx-auto w-full max-w-3xl gap-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => aoIr(null)}
          className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-base font-semibold text-muted-foreground"
        >
          <CaretLeft size={18} aria-hidden />
          Métodos
        </button>
        <span className="text-sm font-medium tabular-nums">
          {metodo.nome} · {posicao + 1} de {metodo.licoes.length}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <Letra>{l.letra}</Letra>
        <div className="grid min-w-0 gap-0.5">
          <h2 className="text-2xl leading-tight font-bold break-words">{l.nome}</h2>
          <p className="text-base text-muted-foreground">{l.ideia}</p>
        </div>
      </div>
      <p className="text-base leading-relaxed break-words whitespace-pre-line sm:text-lg sm:leading-relaxed">
        {l.explicacao}
      </p>
      <div className="grid gap-1 rounded-xl bg-accent-soft px-4 py-4">
        <h3 className="text-sm font-medium text-muted-foreground">Como falar</h3>
        <p className="text-lg leading-relaxed font-semibold break-words">“{l.fale}”</p>
      </div>
      <div className="grid gap-1 rounded-xl border px-4 py-3">
        <h3 className="text-sm font-medium text-muted-foreground">O erro mais comum</h3>
        <p className="text-base leading-relaxed break-words text-error-fg">{l.evite}</p>
      </div>
      <NoRoteiro etapa={l.etapa} />

      <section className="grid gap-3 border-t pt-5" aria-label="Exercício">
        <h3 className="text-lg font-semibold">Agora é a sua vez</h3>
        <p className="text-base leading-relaxed break-words">{l.cena}</p>
        <MultiplaEscolha
          // Editou a lição: o exercício recomeça com o texto novo.
          key={JSON.stringify([l.certa, l.erradas])}
          opcoes={opcoesDaLicao(l)}
          aoResponder={(resultado) => fazer(l.id, resultado)}
          aoSeguir={() => aoIr(proxima?.id ?? null)}
          seguir={proxima ? `Próxima: ${proxima.nome}` : "Concluir"}
        />
      </section>

      <div ref={exemplos} className="grid gap-3 border-t pt-5">
        <JogosDasCartas
          titulo={`${cartas.length} exemplos para treinar`}
          cartas={cartas}
          aoComecar={aoTreinar}
        />
        <LerExemplos cartas={cartas} />
      </div>

      {podeEditar ? (
        <button type="button" className={cn(SECUNDARIO, "w-fit")} onClick={() => setEditando(true)}>
          <PencilSimple size={18} aria-hidden />
          Editar lição
        </button>
      ) : null}
      {editando ? (
        <JanelaDaLicao
          id={l.id}
          texto={textoDe(l)}
          editada={editada}
          aoFechar={() => setEditando(false)}
        />
      ) : null}
    </Cartao>
  );
}
