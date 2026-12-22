"use client";

import Link from "next/link";
import { useState } from "react";

import { LeituraDaPeca } from "@/components/conteudo/ConteudoDaPeca";
import { DecisaoDaPeca } from "@/components/conteudo/DecisaoDaPeca";
import {
  BOTAO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
  diaPorExtenso,
  EtiquetaDoStatus,
  ResumoDaPeca,
} from "@/components/conteudo/Pecas";
import { usePeca, usePecas } from "@/hooks/conteudo/usePecas";
import { codigoDaPeca, type PecaResumida } from "@/lib/conteudo/pecas";
import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * A FILA DE APROVAÇÃO: o que espera o ok do cliente, a de data mais próxima primeiro. A primeira já
 * vem aberta; as outras abrem com um toque (o texto só é buscado quando se abre).
 */
export function FilaDeAprovacao() {
  const { pecas, podeEditar, carregando, erro, tentarDeNovo } = usePecas();
  // `undefined` = a pessoa ainda não mexeu: vale a primeira da fila.
  const [abertaId, setAbertaId] = useState<string | null | undefined>(undefined);
  if (carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const fila = pecas
    .filter((p) => p.status === "em_revisao")
    .sort((a, b) => (a.data_prevista ?? "9999").localeCompare(b.data_prevista ?? "9999"));
  const emAjuste = pecas.filter((p) => p.status === "ajuste_pedido");
  const aberta =
    abertaId === undefined || (abertaId !== null && !fila.some((p) => p.id === abertaId))
      ? fila[0]?.id
      : abertaId;

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4">
      {fila.length === 0 ? (
        <CartaoVazio titulo="Nada esperando aprovação">
          {podeEditar
            ? "Quando você enviar uma peça para o cliente, ela aparece aqui."
            : "Tudo em dia. Quando a agência enviar uma nova peça, ela aparece aqui."}
        </CartaoVazio>
      ) : (
        <>
          <div className={cn(CARTAO, "py-3 sm:py-4")}>
            <p className="text-base font-semibold" aria-live="polite">
              {fila.length === 1
                ? "1 peça espera a aprovação"
                : `${fila.length} peças esperam a aprovação`}
            </p>
          </div>
          {fila.map((p) => (
            <CartaoDaFila
              key={p.id}
              peca={p}
              aberta={p.id === aberta}
              aoAlternar={() => setAbertaId(p.id === aberta ? null : p.id)}
            />
          ))}
        </>
      )}
      {emAjuste.length > 0 ? (
        <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
          <div>
            <h2 className="text-base font-semibold">Com ajuste pedido</h2>
            <p className="text-sm text-muted-foreground">
              {podeEditar
                ? "O cliente pediu mudanças. Ajuste e envie de novo."
                : "A agência está ajustando. A nova versão volta para esta fila."}
            </p>
          </div>
          <ul className="grid gap-2">
            {emAjuste.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/app/conteudo/conteudos/${p.id}?de=aprovacao`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm font-medium hover:bg-secondary"
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="mr-1.5 font-mono text-muted-foreground">
                      {codigoDaPeca(p)}
                    </span>
                    {p.titulo}
                  </span>
                  <EtiquetaDoStatus status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CartaoDaFila({
  peca,
  aberta,
  aoAlternar,
}: {
  peca: PecaResumida;
  aberta: boolean;
  aoAlternar: () => void;
}) {
  const { dados, erro, tentarDeNovo } = usePeca(peca.id, aberta);
  return (
    <article className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <h2>
        <button
          type="button"
          aria-expanded={aberta}
          onClick={aoAlternar}
          className="flex min-h-11 w-full items-start gap-3 text-left"
        >
          <span className="grid min-w-0 flex-1 gap-1.5">
            <span className="text-lg leading-snug font-semibold [overflow-wrap:anywhere]">
              {peca.titulo}
            </span>
            <ResumoDaPeca
              formato={peca.formato}
              canais={peca.canais}
              className="font-normal text-muted-foreground"
            />
            <span className="text-sm font-normal text-muted-foreground">
              <span className="font-mono">{codigoDaPeca(peca)}</span>
              {" · "}
              {peca.data_prevista
                ? `Previsto para ${diaPorExtenso(peca.data_prevista)}`
                : "Ainda sem data"}
              {peca.versao > 1 ? ` · Versão ${peca.versao}` : ""}
            </span>
          </span>
          <CaretDown
            size={18}
            aria-hidden
            className={cn("mt-1.5 shrink-0 transition-transform", aberta && "rotate-180")}
          />
        </button>
      </h2>
      {!aberta ? null : erro ? (
        <div role="alert" className="grid gap-2 text-sm">
          <p>Não deu para carregar esta peça.</p>
          <button type="button" onClick={tentarDeNovo} className={BOTAO}>
            Tentar de novo
          </button>
        </div>
      ) : dados && dados.peca.status === "em_revisao" ? (
        <>
          <LeituraDaPeca peca={dados.peca} orgId={dados.org_id} />
          {/* A chave é a versão: um texto de ajuste escrito para a anterior não passa para a nova. */}
          <DecisaoDaPeca
            key={dados.peca.versao}
            peca={dados.peca}
            pelaAgencia={dados.pode_editar}
          />
        </>
      ) : (
        <div className="h-40 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      )}
    </article>
  );
}
