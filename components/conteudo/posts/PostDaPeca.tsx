"use client";

import { useState } from "react";
import { toast } from "sonner";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, CARTAO, IconeDoCanal } from "@/components/conteudo/Pecas";
import { CartaoDoPost, dataDoPost } from "@/components/conteudo/posts/CartaoDoPost";
import { EscolherNaLista } from "@/components/conteudo/posts/EscolherNaLista";
import { useAcoesDosPosts, usePosts } from "@/hooks/conteudo/usePosts";
import {
  OPCOES_DE_CANAL,
  opcaoDe,
  type CanalDaPeca,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import { ehAutomatica, lerLinkDoPost, type PostDoConteudo } from "@/lib/conteudo/posts";
import { cn } from "@/lib/utils";

const rotuloDe = (canal: CanalDaPeca) => opcaoDe(OPCOES_DE_CANAL, canal)!.rotulo;

/** POST PUBLICADO: um lugar para o link de cada rede da peça. */
export function PostDaPeca({ peca }: { peca: PecaResumida }) {
  const { posts, carregando, erro, tentarDeNovo } = usePosts({ peca: peca.id });
  if (peca.status === "ideia") return null;
  // Um post ligado numa rede que saiu da peça continua aparecendo.
  const redes = [...new Set([...peca.canais, ...posts.map((p) => p.canal)])];

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div>
        <h2 className="text-base font-semibold">Post publicado</h2>
        <p className="text-sm text-muted-foreground">
          Cole o link de cada rede. A peça passa para No ar.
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
      ) : redes.length === 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Marque as redes da peça para ter um campo para cada uma.
          </p>
          <LinhaDaRede pecaId={peca.id} canal={null} posts={[]} />
        </>
      ) : (
        redes.map((canal) => (
          <LinhaDaRede
            key={canal}
            pecaId={peca.id}
            canal={canal}
            posts={posts.filter((p) => p.canal === canal)}
          />
        ))
      )}
    </section>
  );
}

function LinhaDaRede({
  pecaId,
  canal,
  posts,
}: {
  pecaId: string;
  /** `null`: peça sem rede marcada, o link diz qual é. */
  canal: CanalDaPeca | null;
  posts: PostDoConteudo[];
}) {
  const { ligar, ligarPeloLink } = useAcoesDosPosts();
  const [link, setLink] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [outro, setOutro] = useState(false);
  const nome = canal ? rotuloDe(canal) : null;

  const lido = link.trim() ? lerLinkDoPost(link) : null;
  // Site e e-mail aceitam qualquer endereço que não seja de uma rede.
  const serve = !canal || lido?.canal === canal || (lido?.canal === "blog" && canal === "email");
  const problema = !link.trim()
    ? null
    : !lido
      ? "Este não parece o link de um post. Abra o post, copie o link e cole aqui."
      : serve
        ? null
        : `Este link não é do ${nome}.`;

  async function fazer(acao: () => Promise<unknown>, aviso: string) {
    setOcupado(true);
    const deu = await acao();
    setOcupado(false);
    if (deu) toast.success(aviso);
    return Boolean(deu);
  }

  return (
    <div role="group" aria-label={nome ?? "Post"} className="grid grid-cols-1 gap-2">
      {canal ? (
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <IconeDoCanal canal={canal} />
          {nome}
        </h3>
      ) : null}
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
      {posts.length > 0 && !outro ? (
        <button
          type="button"
          onClick={() => setOutro(true)}
          className="min-h-11 justify-self-start text-sm text-muted-foreground underline"
        >
          Ligar outro post do {nome}
        </button>
      ) : (
        <form
          className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap"
          onSubmit={async (e) => {
            e.preventDefault();
            const acao = () => ligarPeloLink(link.trim(), pecaId, canal);
            if (await fazer(acao, "Post ligado à peça.")) {
              setLink("");
              setOutro(false);
            }
          }}
        >
          <input
            type="url"
            inputMode="url"
            value={link}
            maxLength={1000}
            aria-label={nome ? `Link do post no ${nome}` : "Link do post"}
            aria-invalid={Boolean(problema)}
            placeholder={nome ? `Cole o link do ${nome}` : "Cole o link do post"}
            onChange={(e) => setLink(e.target.value)}
            className={cn(CAMPO, "sm:min-w-56 sm:flex-1")}
          />
          <button
            type="submit"
            disabled={ocupado || !link.trim() || Boolean(problema)}
            className={BOTAO_PRINCIPAL}
          >
            {ocupado ? "Ligando…" : "Ligar"}
          </button>
          {!canal || ehAutomatica(canal) ? (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setEscolhendo(true)}
              className={BOTAO}
            >
              Escolher da lista
            </button>
          ) : null}
          {problema ? (
            <p role="alert" className="w-full text-sm text-error-fg">
              {problema}
            </p>
          ) : null}
        </form>
      )}
      {escolhendo ? (
        <EscolherPost
          canal={canal}
          ocupado={ocupado}
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={async (p) => {
            if (await fazer(() => ligar(p, pecaId), "Post ligado à peça.")) {
              setEscolhendo(false);
              setOutro(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

function EscolherPost({
  canal,
  ocupado,
  aoFechar,
  aoEscolher,
}: {
  canal: CanalDaPeca | null;
  ocupado: boolean;
  aoFechar: () => void;
  aoEscolher: (p: PostDoConteudo) => void;
}) {
  const { posts, carregando } = usePosts({ dias: 365 });
  return (
    <EscolherNaLista
      titulo="Qual post é esta peça?"
      descricao="Os posts do último ano que ainda não estão ligados a nenhuma peça."
      opcoes={posts.filter((p) => !p.peca_id && (!canal || p.canal === canal))}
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
