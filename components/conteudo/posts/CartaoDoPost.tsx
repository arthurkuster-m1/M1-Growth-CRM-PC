"use client";

import type { ReactNode } from "react";

import { IconeDoCanal, inteiro, porcento } from "@/components/conteudo/Pecas";
import { OPCOES_DE_CANAL, OPCOES_DE_FORMATO, opcaoDe } from "@/lib/conteudo/pecas";
import { engajamentoDoPost, type PostDoConteudo } from "@/lib/conteudo/posts";
import { ArrowSquareOut } from "@/lib/ui/icons";

const DATA = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" });
export const dataDoPost = (iso: string) => DATA.format(new Date(iso));

const NUMEROS = [
  ["visualizacoes", "Visualizações"],
  ["alcance", "Alcance"],
  ["curtidas", "Curtidas"],
  ["comentarios", "Comentários"],
  ["compartilhamentos", "Compartilhamentos"],
  ["salvamentos", "Salvamentos"],
] as const;

/** Um post real: a rede, o começo da legenda, os números de agora e a ligação com a peça. */
export function CartaoDoPost({ post, children }: { post: PostDoConteudo; children?: ReactNode }) {
  const rede = opcaoDe(OPCOES_DE_CANAL, post.canal)?.rotulo;
  const formato = opcaoDe(OPCOES_DE_FORMATO, post.formato)?.rotulo;
  // Só o que a rede informa: um traço para cada número que ela não dá só faria barulho.
  const lidos = NUMEROS.filter(([id]) => post.numeros[id] !== null);
  return (
    <article className="grid grid-cols-1 gap-3 rounded-xl border p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 flex-1 basis-60 gap-1">
          <p className="text-sm font-medium [overflow-wrap:anywhere]">
            {post.titulo || `Post do ${rede}`}
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <IconeDoCanal canal={post.canal} />
            {[rede, formato, post.publicado_em ? dataDoPost(post.publicado_em) : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-primary hover:underline"
        >
          Abrir post
          <ArrowSquareOut size={16} aria-hidden />
        </a>
      </div>
      {lidos.length > 0 ? (
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-2 text-sm">
          {lidos.map(([id, rotulo]) => (
            <div key={id} className="min-w-0">
              <dt className="text-muted-foreground">{rotulo}</dt>
              <dd className="text-base font-semibold tabular-nums">{inteiro(post.numeros[id]!)}</dd>
            </div>
          ))}
          <div className="min-w-0">
            <dt className="text-muted-foreground">Engajamento</dt>
            <dd className="text-base font-semibold tabular-nums">
              {porcento(engajamentoDoPost(post))}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          {post.automatico
            ? "Os números chegam na próxima leitura, em até uma hora."
            : post.canal === "instagram" || post.canal === "youtube"
              ? "Só o link, por enquanto. Os números chegam sozinhos quando a conta deste post estiver conectada em Configurações."
              : `O ${rede} ainda não manda os números para cá: preencha em Resultados.`}
        </p>
      )}
      {children}
    </article>
  );
}
