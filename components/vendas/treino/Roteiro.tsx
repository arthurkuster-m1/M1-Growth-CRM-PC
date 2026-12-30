"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { useApagarRoteiro, useRoteiros, useSalvarTelaDoTipo } from "@/hooks/vendas/useRoteiros";
import { CaretLeft, Copy, Microphone, PencilSimple, Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { ROTEIRO_BASICO } from "@/lib/vendas/roteiros-prontos";
import { roteirosNaTela, type RoteiroNaTela, type RoteirosDaAgenda } from "@/lib/vendas/roteiros";

import { ApresentacaoDoTipo } from "../apresentacao/ApresentacaoDoTipo";
import { EditorDoRoteiro } from "../roteiros/EditorDoRoteiro";
import {
  CartaoDoRoteiro,
  EscolherComeco,
  EtapasDoRoteiro,
  nomeDoMetodo,
  quantasEtapas,
  roteiroEmCimaDe,
} from "../roteiros/pecas";
import { Cartao, Janela, PRIMARIO, SECUNDARIO } from "./pecas";
import { TreinarRoteiro } from "./TreinarRoteiro";

type Tela =
  | { nome: "lista" | "comeco" }
  | { nome: "novo"; de: RoteiroNaTela | null }
  | { nome: "ler" | "editar" | "treinar"; id: string };

/** ROTEIRO (Vendas › Roteiro): os roteiros da empresa em cartões. O mesmo texto aparece na reunião. */
export function Roteiro({ podeEditar }: { podeEditar: boolean }) {
  const roteiros = useRoteiros();
  const [tela, setTela] = useState<Tela>({ nome: "lista" });
  const topo = useRef<HTMLDivElement>(null);
  const ir = (t: Tela) => {
    setTela(t);
    // Sai do meio de uma lista comprida para o começo do que abriu.
    if ((topo.current?.getBoundingClientRect().top ?? 0) < 0)
      topo.current?.scrollIntoView({ block: "start" });
  };

  if (roteiros.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!roteiros.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir os roteiros.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void roteiros.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );

  const { meus, prontos } = roteirosNaTela(roteiros.data);
  // Apagado em outra aba, ou criado agora e a lista ainda não chegou: volta para os cartões.
  const aberto = "id" in tela ? [...meus, ...prontos].find((r) => r.id === tela.id) : undefined;
  const lista = () => ir({ nome: "lista" });

  if (aberto && tela.nome === "treinar")
    return (
      <TreinarRoteiro
        key={aberto.id}
        id={aberto.id}
        etapas={aberto.etapas}
        aoSair={() => ir({ nome: "ler", id: aberto.id })}
      />
    );

  return (
    <div ref={topo} className="grid min-w-0 scroll-mt-20 grid-cols-[minmax(0,1fr)] gap-4">
      {aberto && tela.nome === "ler" ? (
        <RoteiroAberto
          key={aberto.id}
          roteiro={aberto}
          dados={roteiros.data}
          podeEditar={podeEditar}
          aoVoltar={lista}
          aoTreinar={() => ir({ nome: "treinar", id: aberto.id })}
          aoEditar={() => ir({ nome: "editar", id: aberto.id })}
          aoCopiar={() => ir({ nome: "novo", de: aberto })}
        />
      ) : aberto && tela.nome === "editar" ? (
        <Cartao>
          <EditorDoRoteiro
            id={aberto.id}
            inicial={{ nome: aberto.nome, metodo: aberto.metodo, documento: aberto.documento }}
            tipos={aberto.tipos}
            aoSalvar={(id) => ir({ nome: "ler", id })}
            aoCancelar={() => ir({ nome: "ler", id: aberto.id })}
          />
        </Cartao>
      ) : tela.nome === "novo" ? (
        <Cartao>
          <h2 className="text-xl font-bold">Novo roteiro</h2>
          <EditorDoRoteiro
            id={null}
            inicial={roteiroEmCimaDe(tela.de)}
            aoSalvar={(id) => ir({ nome: "ler", id })}
            aoCancelar={lista}
          />
        </Cartao>
      ) : tela.nome === "comeco" ? (
        <Cartao>
          <Voltar aoVoltar={lista} />
          <h2 className="text-xl font-bold">De onde você quer começar?</h2>
          <EscolherComeco
            meus={meus}
            prontos={prontos}
            aoEscolher={(de) => ir({ nome: "novo", de })}
          />
        </Cartao>
      ) : (
        <>
          <Cartao>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="grid min-w-0 flex-1 gap-0.5">
                <h2 className="text-xl font-bold">Seus roteiros</h2>
                <p className="text-base text-muted-foreground">
                  O que você estuda aqui é o que aparece na reunião.
                </p>
              </div>
              {podeEditar ? (
                <button type="button" className={PRIMARIO} onClick={() => ir({ nome: "comeco" })}>
                  <Plus size={20} aria-hidden />
                  Novo roteiro
                </button>
              ) : null}
            </div>
            {meus.length > 0 ? (
              <Cartoes lista={meus} aoAbrir={(id) => ir({ nome: "ler", id })} />
            ) : (
              <p className="rounded-xl bg-secondary px-4 py-6 text-center text-base">
                Nenhum roteiro da empresa ainda.{" "}
                {podeEditar ? "Abra um modelo pronto abaixo e adapte." : ""}
              </p>
            )}
          </Cartao>
          <Cartao>
            <div className="grid gap-0.5">
              <h2 className="text-xl font-bold">Modelos prontos</h2>
              <p className="text-base text-muted-foreground">
                Um para cada método de venda. Servem de base para o seu.
              </p>
            </div>
            <Cartoes lista={prontos} aoAbrir={(id) => ir({ nome: "ler", id })} />
          </Cartao>
        </>
      )}
    </div>
  );
}

function Cartoes({
  lista,
  aoAbrir,
}: {
  lista: readonly RoteiroNaTela[];
  aoAbrir: (id: string) => void;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {lista.map((r) => (
        <li key={r.id} className="min-w-0">
          <CartaoDoRoteiro roteiro={r} aoAbrir={() => aoAbrir(r.id)} />
        </li>
      ))}
    </ul>
  );
}

function Voltar({ aoVoltar }: { aoVoltar: () => void }) {
  return (
    <button
      type="button"
      onClick={aoVoltar}
      className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 text-base font-semibold text-muted-foreground hover:text-foreground"
    >
      <CaretLeft size={18} aria-hidden />
      Todos os roteiros
    </button>
  );
}

function RoteiroAberto({
  roteiro: r,
  dados,
  podeEditar,
  aoVoltar,
  aoTreinar,
  aoEditar,
  aoCopiar,
}: {
  roteiro: RoteiroNaTela;
  dados: RoteirosDaAgenda;
  podeEditar: boolean;
  aoVoltar: () => void;
  aoTreinar: () => void;
  aoEditar: () => void;
  aoCopiar: () => void;
}) {
  const apagar = useApagarRoteiro();
  const [apagando, setApagando] = useState(false);
  const metodo = r.pronto ? null : nomeDoMetodo(r.metodo);
  return (
    <>
      <Cartao>
        <Voltar aoVoltar={aoVoltar} />
        <div className="grid gap-0.5">
          <h2 className="text-xl font-bold break-words">{r.nome}</h2>
          <p className="text-base text-muted-foreground">
            {r.resumo ?? `${quantasEtapas(r)}${metodo ? ` · ${metodo}` : ""}`}
          </p>
        </div>
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          {podeEditar && r.pronto ? (
            <button type="button" className={PRIMARIO} onClick={aoCopiar}>
              <PencilSimple size={20} aria-hidden />
              Criar o meu em cima deste
            </button>
          ) : null}
          {r.etapas.length > 0 ? (
            <button
              type="button"
              className={podeEditar && r.pronto ? SECUNDARIO : PRIMARIO}
              onClick={aoTreinar}
            >
              <Microphone size={20} aria-hidden />
              Treinar roteiro
            </button>
          ) : null}
          {podeEditar && !r.pronto ? (
            <>
              <button type="button" className={SECUNDARIO} onClick={aoEditar}>
                <PencilSimple size={18} aria-hidden />
                Editar
              </button>
              <button type="button" className={SECUNDARIO} onClick={aoCopiar}>
                <Copy size={18} aria-hidden />
                Duplicar
              </button>
              <button type="button" className={SECUNDARIO} onClick={() => setApagando(true)}>
                <Trash size={18} aria-hidden />
                Apagar
              </button>
            </>
          ) : null}
        </div>
        {r.etapas.length > 0 ? (
          <EtapasDoRoteiro etapas={r.etapas} />
        ) : (
          <p className="rounded-xl bg-secondary px-4 py-6 text-center text-base">
            Este roteiro ainda não tem falas.{" "}
            {podeEditar ? "Toque em Editar para escrever as etapas." : ""}
          </p>
        )}
      </Cartao>
      {podeEditar ? <OndeAparece roteiro={r} dados={dados} /> : null}
      {podeEditar
        ? r.tipos.map((t) => (
            <Cartao key={t.id}>
              <ApresentacaoDoTipo tipo={t.id} nome={t.nome} etapas={r.etapas} />
            </Cartao>
          ))
        : null}
      {apagando ? (
        <Janela
          titulo={`Apagar “${r.nome}”?`}
          descricao={
            r.tipos.length > 0
              ? `Ele aparece em ${r.tipos.map((t) => t.nome).join(", ")}. Sem ele, a reunião de vendas volta para o roteiro básico.`
              : "Não dá para desfazer."
          }
          aoFechar={() => setApagando(false)}
          rodape={
            <>
              <button
                type="button"
                className={cn(SECUNDARIO, "text-error-fg")}
                disabled={apagar.isPending}
                onClick={() =>
                  apagar.mutate(r.id, {
                    onSuccess: () => {
                      toast.success("Roteiro apagado.");
                      aoVoltar();
                    },
                  })
                }
              >
                {apagar.isPending ? "Apagando…" : "Apagar roteiro"}
              </button>
              <button type="button" className={SECUNDARIO} onClick={() => setApagando(false)}>
                Manter
              </button>
            </>
          }
        >
          <p className="text-base">O que já foi anotado nas reuniões continua guardado.</p>
        </Janela>
      ) : null}
    </>
  );
}

/** Em quais tipos de agendamento o roteiro aparece. Cada tipo usa um só. */
function OndeAparece({ roteiro: r, dados }: { roteiro: RoteiroNaTela; dados: RoteirosDaAgenda }) {
  const salvar = useSalvarTelaDoTipo();
  if (dados.tipos.length === 0) return null;
  const { meus, prontos } = roteirosNaTela(dados);
  const nomeDe = (id: string | null | undefined) =>
    [...meus, ...prontos].find((x) => x.id === id)?.nome;
  return (
    <Cartao>
      <div className="grid gap-0.5">
        <h2 className="text-xl font-bold">Onde aparece</h2>
        <p className="text-base text-muted-foreground">
          Marque os tipos de agendamento que usam este roteiro na reunião.
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {dados.tipos.map((t) => {
          const m = dados.modelos[t.id];
          if (!m) return null;
          const usa = m.roteiro_id === r.id;
          const outro = usa ? undefined : nomeDe(m.roteiro_id);
          // Desmarcar o básico deixa a reunião sem roteiro; desmarcar outro volta para o básico.
          const volta = m.modelo === "vendas" && r.id !== ROTEIRO_BASICO ? ROTEIRO_BASICO : null;
          const novo = usa ? volta : r.id;
          return (
            <li key={t.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={usa}
                  disabled={salvar.isPending}
                  onChange={() =>
                    salvar.mutate({
                      tipo: t.id,
                      tela: {
                        modelo: m.modelo,
                        blocos: { ...m.blocos, roteiro: novo !== null },
                        roteiro_id: novo,
                      },
                    })
                  }
                />
                <span className="grid min-w-0">
                  <span className="text-base font-medium break-words">{t.nome}</span>
                  <span className="text-sm break-words text-muted-foreground">
                    {usa ? "Usa este roteiro" : outro ? `Hoje usa: ${outro}` : "Sem roteiro hoje"}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}
