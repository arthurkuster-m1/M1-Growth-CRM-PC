"use client";

import { useState } from "react";
import { toast } from "sonner";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, CARTAO, IconeDoCanal } from "@/components/conteudo/Pecas";
import { CartaoDoPost, dataDoPost } from "@/components/conteudo/posts/CartaoDoPost";
import { EscolherNaLista } from "@/components/conteudo/posts/EscolherNaLista";
import { useAcoesDosPosts, usePosts } from "@/hooks/conteudo/usePosts";
import type { PecaResumida } from "@/lib/conteudo/pecas";
import { lerLinkDoPost, type PostDoConteudo } from "@/lib/conteudo/posts";
import { cn } from "@/lib/utils";

/** POST PUBLICADO: liga a peça ao que saiu na rede, colando o link ou escolhendo da lista. */
export function PostDaPeca({ peca }: { peca: PecaResumida }) {
  const { posts, carregando, erro, tentarDeNovo } = usePosts({ peca: peca.id });
  const { ligar, ligarPeloLink } = useAcoesDosPosts();
  const [link, setLink] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  if (peca.status === "ideia") return null;
  const invalido = link.trim() !== "" && !lerLinkDoPost(link);

  async function fazer(acao: () => Promise<unknown>, aviso: string) {
    setOcupado(true);
    const deu = await acao();
    setOcupado(false);
    if (deu) toast.success(aviso);
    return Boolean(deu);
  }

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div>
        <h2 className="text-base font-semibold">Post publicado</h2>
        <p className="text-sm text-muted-foreground">
          Ligue a peça ao post real. Ela passa para No ar e os números chegam sozinhos.
        </p>
      </div>
      {carregando ? (
        <div className="h-20 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : erro ? (
        <div role="alert" className="grid justify-items-start gap-2 text-sm text-error-fg">
          <p>{erro.message}</p>
          <button type="button" onClick={tentarDeNovo} className={cn(BOTAO, "text-foreground")}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <>
          {posts.map((p) => (
            <CartaoDoPost key={p.id} post={p}>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void fazer(() => ligar(p, null), "Post desligado desta peça.")}
                className={cn(BOTAO, "justify-self-start")}
              >
                Desligar desta peça
              </button>
            </CartaoDoPost>
          ))}
          <form
            className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await fazer(() => ligarPeloLink(link.trim(), peca.id), "Post ligado à peça."))
                setLink("");
            }}
          >
            <input
              type="url"
              inputMode="url"
              value={link}
              maxLength={1000}
              aria-label="Link do post"
              aria-invalid={invalido}
              placeholder={
                posts.length > 0 ? "Link de outro post desta peça" : "Cole o link do post"
              }
              onChange={(e) => setLink(e.target.value)}
              className={CAMPO}
            />
            <button
              type="submit"
              disabled={ocupado || !link.trim() || invalido}
              className={BOTAO_PRINCIPAL}
            >
              {ocupado ? "Ligando…" : "Ligar"}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setEscolhendo(true)}
              className={BOTAO}
            >
              Escolher da lista
            </button>
            {invalido ? (
              <p role="alert" className="text-sm text-error-fg sm:col-span-3">
                Este não parece o link de um post. Abra o post, copie o link e cole aqui.
              </p>
            ) : null}
          </form>
        </>
      )}
      {escolhendo ? (
        <EscolherPost
          ocupado={ocupado}
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={async (p) => {
            if (await fazer(() => ligar(p, peca.id), "Post ligado à peça.")) setEscolhendo(false);
          }}
        />
      ) : null}
    </section>
  );
}

function EscolherPost({
  ocupado,
  aoFechar,
  aoEscolher,
}: {
  ocupado: boolean;
  aoFechar: () => void;
  aoEscolher: (p: PostDoConteudo) => void;
}) {
  const { posts, carregando } = usePosts({ dias: 365 });
  return (
    <EscolherNaLista
      titulo="Qual post é esta peça?"
      descricao="Os posts do último ano que ainda não estão ligados a nenhuma peça."
      opcoes={posts.filter((p) => !p.peca_id)}
      texto={(p) => p.titulo}
      busca="Buscar pela legenda"
      vazio={
        carregando
          ? "Carregando os posts…"
          : "Nenhum post sem peça. Conecte a conta em Configurações ou cole o link do post."
      }
      ocupado={ocupado}
      aoEscolher={aoEscolher}
      aoFechar={aoFechar}
    >
      {(p) => (
        <>
          <span className="text-sm font-medium [overflow-wrap:anywhere]">
            {p.titulo || "Post sem legenda"}
          </span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <IconeDoCanal canal={p.canal} />
            {p.publicado_em ? dataDoPost(p.publicado_em) : "Sem data"}
          </span>
        </>
      )}
    </EscolherNaLista>
  );
}
