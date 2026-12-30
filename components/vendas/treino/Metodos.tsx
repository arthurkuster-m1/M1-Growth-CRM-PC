"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";

import {
  useEditarLicao,
  useFazerLicao,
  useLicoes,
  useRoteiros,
} from "@/hooks/vendas/useTreinoDeVendas";
import { CaretLeft, CaretRight, CheckCircle, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  falasDaEtapa,
  metodosEmVigor,
  opcoesDaLicao,
  textoDaLicaoSchema,
  textoDe,
  type Licao,
  type Metodo,
  type TextoDaLicao,
} from "@/lib/vendas/metodos";
import { roteirosDe } from "@/lib/vendas/roteiro";

import { MultiplaEscolha } from "./MultiplaEscolha";
import { CAMPO, Cartao, Janela, PRIMARIO, Rotulado, SECUNDARIO } from "./pecas";

/** MÉTODOS (Vendas › Métodos): SPIN e CLOSER em lições curtas. A lição conta como feita ao acertar o exercício. */
export function Metodos({ inicial }: { inicial?: string }) {
  const licoes = useLicoes();
  const [aberta, setAberta] = useState<string | null>(inicial ?? null);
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
  const ir = (id: string | null) => {
    setAberta(id);
    // A lição é longa: a próxima começa do começo.
    if ((topo.current?.getBoundingClientRect().top ?? 0) < 0)
      topo.current?.scrollIntoView({ block: "start" });
  };
  const metodo = metodos.find((m) => m.licoes.some((l) => l.id === aberta));

  return (
    <div ref={topo} className="grid min-w-0 scroll-mt-20 gap-5">
      {metodo ? (
        <LicaoAberta
          key={aberta}
          metodo={metodo}
          posicao={metodo.licoes.findIndex((l) => l.id === aberta)}
          editada={aberta! in licoes.data.editadas}
          podeEditar={licoes.data.podeEditar}
          aoIr={ir}
        />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {metodos.map((m) => (
            <CartaoDoMetodo key={m.id} metodo={m} feitas={feitas} aoAbrir={ir} />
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
}: {
  metodo: Metodo;
  feitas: ReadonlySet<string>;
  aoAbrir: (id: string) => void;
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
    </Cartao>
  );
}

function LicaoAberta({
  metodo,
  posicao,
  editada,
  podeEditar,
  aoIr,
}: {
  metodo: Metodo;
  posicao: number;
  editada: boolean;
  podeEditar: boolean;
  aoIr: (id: string | null) => void;
}) {
  const fazer = useFazerLicao();
  const [editando, setEditando] = useState(false);
  const l = metodo.licoes[posicao]!;
  const proxima = metodo.licoes[posicao + 1];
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

      {podeEditar ? (
        <button type="button" className={cn(SECUNDARIO, "w-fit")} onClick={() => setEditando(true)}>
          <PencilSimple size={18} aria-hidden />
          Editar lição
        </button>
      ) : null}
      {editando ? (
        <JanelaDaLicao licao={l} editada={editada} aoFechar={() => setEditando(false)} />
      ) : null}
    </Cartao>
  );
}

/** A mesma etapa, no roteiro que a empresa usa. */
function NoRoteiro({ etapa }: { etapa: string }) {
  const roteiros = useRoteiros();
  const roteiro = roteiros.data ? roteirosDe(roteiros.data)[0] : undefined;
  const falas = roteiro ? falasDaEtapa(roteiro.etapas, etapa) : [];
  return (
    <div className="grid gap-1.5 rounded-xl border px-4 py-3">
      <h3 className="text-sm font-medium text-muted-foreground">
        No {roteiro?.pronto === false ? "seu roteiro" : "roteiro"}, entra em: {etapa}
      </h3>
      {falas.map((f, i) => (
        <p key={i} className="text-base leading-relaxed break-words">
          {f}
        </p>
      ))}
      <Link
        href="/app/vendas/roteiro"
        className="inline-flex min-h-11 w-fit items-center text-base font-semibold text-primary"
      >
        Abrir o roteiro
      </Link>
    </div>
  );
}

function JanelaDaLicao({
  licao,
  editada,
  aoFechar,
}: {
  licao: Licao;
  editada: boolean;
  aoFechar: () => void;
}) {
  const editar = useEditarLicao();
  const [x, setX] = useState<TextoDaLicao>(() => textoDe(licao));
  const vale = textoDaLicaoSchema.safeParse(x).success;
  const gravar = (texto: TextoDaLicao | null) =>
    editar.mutate(
      { id: licao.id, texto },
      {
        onSuccess: () => {
          toast.success(texto ? "Lição salva." : "Voltou ao texto original.");
          aoFechar();
        },
      },
    );
  const campo = (
    rotulo: string,
    valor: string,
    maximo: number,
    linhas: number,
    aoMudar: (v: string) => void,
  ) => (
    <Rotulado rotulo={rotulo}>
      {(id) => (
        <textarea
          id={id}
          rows={linhas}
          value={valor}
          maxLength={maximo}
          onChange={(e) => aoMudar(e.target.value)}
          className={cn(CAMPO, "resize-y py-3")}
        />
      )}
    </Rotulado>
  );
  const errada = (i: number, novo: Partial<TextoDaLicao["certa"]>) =>
    setX({ ...x, erradas: x.erradas.map((e, k) => (k === i ? { ...e, ...novo } : e)) });
  return (
    <Janela
      titulo="Editar lição"
      descricao="A mudança vale para todas as empresas da agência."
      aoFechar={aoFechar}
      rodape={
        <>
          <button
            type="button"
            className={PRIMARIO}
            disabled={!vale || editar.isPending}
            onClick={() => gravar(x)}
          >
            {editar.isPending ? "Salvando…" : vale ? "Salvar lição" : "Preencha todos os campos"}
          </button>
          {editada ? (
            <button
              type="button"
              className={SECUNDARIO}
              disabled={editar.isPending}
              onClick={() => gravar(null)}
            >
              Voltar ao original
            </button>
          ) : null}
        </>
      }
    >
      {campo("Nome", x.nome, 80, 1, (nome) => setX({ ...x, nome }))}
      {campo("A ideia em uma frase", x.ideia, 160, 2, (ideia) => setX({ ...x, ideia }))}
      {campo("Explicação", x.explicacao, 1200, 8, (explicacao) => setX({ ...x, explicacao }))}
      {campo("Como falar", x.fale, 500, 3, (fale) => setX({ ...x, fale }))}
      {campo("O erro mais comum", x.evite, 400, 2, (evite) => setX({ ...x, evite }))}
      {campo("Exercício: a cena", x.cena, 400, 3, (cena) => setX({ ...x, cena }))}
      {campo("Resposta certa", x.certa.texto, 300, 3, (texto) =>
        setX({ ...x, certa: { ...x.certa, texto } }),
      )}
      {campo("Por que é a certa", x.certa.porque, 300, 2, (porque) =>
        setX({ ...x, certa: { ...x.certa, porque } }),
      )}
      {x.erradas.flatMap((e, i) => [
        <div key={`t${i}`}>
          {campo(`Resposta errada ${i + 1}`, e.texto, 300, 3, (texto) => errada(i, { texto }))}
        </div>,
        <div key={`p${i}`}>
          {campo(`Por que a errada ${i + 1} é pior`, e.porque, 300, 2, (porque) =>
            errada(i, { porque }),
          )}
        </div>,
      ])}
    </Janela>
  );
}
