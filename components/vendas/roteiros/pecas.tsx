"use client";

import { CaretRight, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { METODOS } from "@/lib/vendas/metodos";
import type { RoteiroNaTela, TextoDoRoteiro } from "@/lib/vendas/roteiros";

export const nomeDoMetodo = (id: string | null) => METODOS.find((m) => m.id === id)?.nome ?? null;

export const quantasEtapas = (r: Pick<RoteiroNaTela, "etapas">) =>
  r.etapas.length === 0
    ? "Sem falas ainda"
    : r.etapas.length === 1
      ? "1 etapa"
      : `${r.etapas.length} etapas`;

/** O roteiro que nasce em cima de outro, ou em branco. */
export const roteiroEmCimaDe = (r: RoteiroNaTela | null): TextoDoRoteiro =>
  r
    ? {
        nome: (r.pronto ? `Roteiro ${r.nome}` : `${r.nome} (cópia)`).slice(0, 80),
        metodo: r.metodo,
        documento: r.documento,
      }
    : { nome: "", metodo: null, documento: [] };

const CARTAO =
  "grid h-full w-full min-w-0 content-start gap-1.5 rounded-xl border bg-card p-4 text-left hover:border-primary hover:bg-secondary/50";

/** Um roteiro em cartão: o nome, o tamanho e onde ele aparece. */
export function CartaoDoRoteiro({
  roteiro: r,
  aoAbrir,
}: {
  roteiro: RoteiroNaTela;
  aoAbrir: () => void;
}) {
  const metodo = r.pronto ? null : nomeDoMetodo(r.metodo);
  return (
    <button type="button" className={CARTAO} onClick={aoAbrir}>
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-lg font-semibold break-words">{r.nome}</span>
        <CaretRight size={20} aria-hidden className="mt-1 shrink-0 text-muted-foreground" />
      </span>
      {r.resumo ? <span className="text-base text-muted-foreground">{r.resumo}</span> : null}
      <span className="text-sm text-muted-foreground">
        {quantasEtapas(r)}
        {metodo ? ` · ${metodo}` : ""}
      </span>
      {r.tipos.length > 0 ? (
        <span className="mt-1 w-fit max-w-full rounded-lg bg-accent-soft px-2.5 py-1 text-sm font-medium break-words text-primary">
          Aparece em {r.tipos.map((t) => t.nome).join(", ")}
        </span>
      ) : r.pronto ? null : (
        <span className="mt-1 w-fit rounded-lg bg-secondary px-2.5 py-1 text-sm">
          Em nenhum agendamento
        </span>
      )}
    </button>
  );
}

/** De onde o roteiro novo começa: em branco, de um método ou de um que já existe. */
export function EscolherComeco({
  meus,
  prontos,
  aoEscolher,
}: {
  meus: readonly RoteiroNaTela[];
  prontos: readonly RoteiroNaTela[];
  aoEscolher: (r: RoteiroNaTela | null) => void;
}) {
  return (
    <div className="grid gap-5">
      <button
        type="button"
        className={cn(CARTAO, "flex min-h-14 items-center gap-2 text-lg font-semibold")}
        onClick={() => aoEscolher(null)}
      >
        <Plus size={20} aria-hidden />
        Começar em branco
      </button>
      {[
        { titulo: "De um modelo pronto", lista: prontos },
        { titulo: "De um roteiro seu", lista: meus },
      ].map(({ titulo, lista }) =>
        lista.length > 0 ? (
          <div key={titulo} className="grid gap-2">
            <h3 className="text-base font-semibold">{titulo}</h3>
            <ul className="grid gap-2">
              {lista.map((r) => (
                <li key={r.id}>
                  <button type="button" className={CARTAO} onClick={() => aoEscolher(r)}>
                    <span className="text-base font-semibold break-words">{r.nome}</span>
                    <span className="text-base text-muted-foreground">
                      {r.resumo ?? quantasEtapas(r)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </div>
  );
}

export function EtapasDoRoteiro({ etapas }: Pick<RoteiroNaTela, "etapas">) {
  return (
    <ol className="grid gap-3">
      {etapas.map((e, i) => (
        <li key={i} className="grid gap-1.5 rounded-xl border p-4">
          {e.titulo ? <h3 className="text-base font-semibold">{e.titulo}</h3> : null}
          {e.falas.map((f, j) => (
            <p key={j} className="text-base leading-relaxed break-words">
              {f}
            </p>
          ))}
        </li>
      ))}
    </ol>
  );
}
