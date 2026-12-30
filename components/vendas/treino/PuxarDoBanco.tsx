"use client";

import { useState } from "react";

import { useBancoDeObjecoes } from "@/hooks/vendas/useTreinoDeVendas";
import { Plus } from "@/lib/ui/icons";
import { aprovadas, normalizar, respostaCompleta } from "@/lib/vendas/banco";

import { Janela, PRIMARIO } from "./pecas";

type Par = { objecao: string; resposta: string };

/** Dentro da oferta: traz uma objeção aprovada do banco, com a resposta. */
export function PuxarDoBanco({
  itens,
  maximo,
  aoAdicionar,
}: {
  itens: readonly Par[];
  maximo: number;
  aoAdicionar: (novo: Par) => void;
}) {
  const [aberto, setAberto] = useState(false);
  if (itens.length >= maximo) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold hover:bg-secondary"
      >
        Puxar do banco de objeções
      </button>
      {aberto ? (
        <JanelaDoBanco itens={itens} aoAdicionar={aoAdicionar} aoFechar={() => setAberto(false)} />
      ) : null}
    </>
  );
}

function JanelaDoBanco({
  itens,
  aoAdicionar,
  aoFechar,
}: {
  itens: readonly Par[];
  aoAdicionar: (novo: Par) => void;
  aoFechar: () => void;
}) {
  const banco = useBancoDeObjecoes();
  const jaTem = new Set(itens.map((i) => normalizar(i.objecao)));
  const livres = aprovadas(banco.data?.itens ?? []).filter(
    (i) => !jaTem.has(normalizar(i.objecao)),
  );
  return (
    <Janela
      titulo="Banco de objeções"
      descricao="Toque para trazer para esta oferta. Depois dá para adaptar a resposta."
      aoFechar={aoFechar}
      rodape={
        <button type="button" className={PRIMARIO} onClick={aoFechar}>
          Pronto
        </button>
      }
    >
      {banco.isPending ? <p className="text-base">Carregando…</p> : null}
      {banco.isError ? <p className="text-base">Não foi possível abrir o banco.</p> : null}
      {banco.data && livres.length === 0 ? (
        <p className="text-base">Todas as objeções do banco já estão nesta oferta.</p>
      ) : null}
      {livres.length > 0 ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {livres.map((i) => (
            <li key={i.chave}>
              <button
                type="button"
                onClick={() => aoAdicionar({ objecao: i.objecao, resposta: respostaCompleta(i) })}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-secondary/60"
              >
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-base font-semibold break-words">“{i.objecao}”</span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">{i.resposta}</span>
                </span>
                <Plus size={20} aria-hidden className="mt-1 shrink-0 text-primary" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Janela>
  );
}
