import type { ReactNode } from "react";

import { etapasDoModelo, type ModeloDeRoteiro } from "@/lib/conteudo/modelos-de-roteiro";

/** Um modelo de roteiro: o nome, para que serve e as etapas. Os botões são de quem mostra. */
export function CartaoDoModelo({
  modelo,
  children,
}: {
  modelo: ModeloDeRoteiro;
  children: ReactNode;
}) {
  const etapas = etapasDoModelo(modelo.blocos);
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="grid gap-1">
        <h3 className="text-base font-semibold [overflow-wrap:anywhere]">{modelo.nome}</h3>
        {modelo.empresa ? (
          <p className="text-sm text-muted-foreground">Criado em {modelo.empresa}</p>
        ) : null}
        {modelo.descricao ? (
          <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
            {modelo.descricao}
          </p>
        ) : null}
      </div>
      {etapas.length > 0 ? (
        <ol className="flex flex-wrap gap-1.5" aria-label="Etapas">
          {etapas.map((e, i) => (
            <li key={i} className="rounded-lg bg-secondary px-2 py-1 text-sm">
              {i + 1}. {e}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </article>
  );
}
