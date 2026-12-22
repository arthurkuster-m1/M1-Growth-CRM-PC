"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
  EtiquetaDoStatus,
  inteiro,
  porcento,
} from "@/components/conteudo/Pecas";
import { CartaoDoPost } from "@/components/conteudo/posts/CartaoDoPost";
import { EscolherNaLista } from "@/components/conteudo/posts/EscolherNaLista";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { usePecas } from "@/hooks/conteudo/usePecas";
import { useAcoesDosPosts, useContas, usePosts } from "@/hooks/conteudo/usePosts";
import { codigoDaPeca, OPCOES_DE_CANAL } from "@/lib/conteudo/pecas";
import {
  interacoesDoPost,
  ORDENS_DOS_POSTS,
  ordenarPosts,
  type OrdemDosPosts,
  type PostDoConteudo,
} from "@/lib/conteudo/posts";
import { ArrowsClockwise } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const PERIODOS = [
  { dias: 7, rotulo: "Últimos 7 dias" },
  { dias: 30, rotulo: "Últimos 30 dias" },
  { dias: 90, rotulo: "Últimos 90 dias" },
  { dias: 365, rotulo: "Último ano" },
] as const;
const LIGACOES = [
  { id: "", rotulo: "Com e sem peça" },
  { id: "sem", rotulo: "Sem peça ligada" },
  { id: "com", rotulo: "Com peça ligada" },
] as const;
const DE_CADA_VEZ = 30;

/** POSTS: tudo o que saiu nas redes, dos maiores aos menores, e a peça de cada um. */
export function PostsDoConteudo() {
  const [dias, setDias] = useState(90);
  const [ordem, setOrdem] = useState<OrdemDosPosts>("recentes");
  const [rede, setRede] = useState("");
  const [ligacao, setLigacao] = useState("");
  const [quantos, setQuantos] = useState(DE_CADA_VEZ);
  const [ligando, setLigando] = useState<PostDoConteudo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const { posts, carregando, erro, tentarDeNovo } = usePosts({ dias });
  const contas = useContas();
  const { pecas } = usePecas();
  const { ligar, atualizarAgora } = useAcoesDosPosts();

  const mostrados = useMemo(
    () =>
      ordenarPosts(
        posts.filter(
          (p) =>
            (!rede || p.canal === rede) && (!ligacao || Boolean(p.peca_id) === (ligacao === "com")),
        ),
        ordem,
      ),
    [posts, rede, ligacao, ordem],
  );
  const porId = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);

  if (carregando || contas.carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;
  const semConta = contas.contas.length === 0;
  const comErro = contas.contas.filter((c) => c.erro);

  const total = { vistas: 0, interacoes: 0, base: 0 };
  for (const p of mostrados) {
    const base = p.numeros.alcance || p.numeros.visualizacoes || 0;
    total.vistas += p.numeros.visualizacoes ?? 0;
    // O engajamento só soma quem tem alcance ou visualizações: senão a divisão sairia inflada.
    if (base > 0) total.interacoes += interacoesDoPost(p);
    total.base += base;
  }

  async function atualizar() {
    setOcupado(true);
    const r = await atualizarAgora();
    setOcupado(false);
    if (!r) return;
    if (r.falhas > 0)
      toast.error("Uma das contas não respondeu direito. Veja em Configurações o que houve.");
    else toast.success("Posts atualizados.");
  }

  if (semConta && posts.length === 0) {
    return (
      <CartaoVazio titulo="Nenhuma conta conectada">
        <p>
          Conecte o Instagram ou o YouTube da empresa: os posts e os números deles passam a chegar
          sozinhos, de hora em hora.
        </p>
        <Link href="/app/conteudo/configuracoes" className={cn(BOTAO_PRINCIPAL, "mt-4")}>
          Conectar uma conta
        </Link>
      </CartaoVazio>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {comErro.length > 0 ? (
        <div className={cn(CARTAO, "flex flex-wrap items-center justify-between gap-3")}>
          <p className="min-w-0 flex-1 basis-60 text-sm text-warning-fg">
            {comErro.map((c) => c.nome).join(", ")}: a última leitura não terminou. Os números podem
            estar atrasados.
          </p>
          <Link href="/app/conteudo/configuracoes" className={BOTAO}>
            Ver o que houve
          </Link>
        </div>
      ) : null}
      <section
        className={cn(
          CARTAO,
          "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]",
        )}
      >
        <SelectDoApp
          aria-label="Ordem"
          value={ordem}
          onChange={(e) =>
            setOrdem(ORDENS_DOS_POSTS.find((o) => o.id === e.target.value)?.id ?? "recentes")
          }
          className="min-h-11 w-full"
        >
          {ORDENS_DOS_POSTS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.rotulo}
            </option>
          ))}
        </SelectDoApp>
        <SelectDoApp
          aria-label="Período"
          value={String(dias)}
          onChange={(e) => {
            setDias(Number(e.target.value));
            setQuantos(DE_CADA_VEZ);
          }}
          className="min-h-11 w-full"
        >
          {PERIODOS.map((o) => (
            <option key={o.dias} value={o.dias}>
              {o.rotulo}
            </option>
          ))}
        </SelectDoApp>
        <SelectDoApp
          aria-label="Rede"
          value={rede}
          onChange={(e) => setRede(e.target.value)}
          className="min-h-11 w-full"
        >
          <option value="">Todas as redes</option>
          {OPCOES_DE_CANAL.filter((c) => posts.some((p) => p.canal === c.id)).map((c) => (
            <option key={c.id} value={c.id}>
              {c.rotulo}
            </option>
          ))}
        </SelectDoApp>
        <SelectDoApp
          aria-label="Ligação com a peça"
          value={ligacao}
          onChange={(e) => setLigacao(e.target.value)}
          className="min-h-11 w-full"
        >
          {LIGACOES.map((o) => (
            <option key={o.id} value={o.id}>
              {o.rotulo}
            </option>
          ))}
        </SelectDoApp>
        {semConta ? null : (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void atualizar()}
            className={BOTAO}
          >
            <ArrowsClockwise size={16} aria-hidden className={cn(ocupado && "animate-spin")} />
            {ocupado ? "Atualizando…" : "Atualizar"}
          </button>
        )}
      </section>

      {mostrados.length === 0 ? (
        <CartaoVazio titulo="Nenhum post neste recorte">
          Troque o período, a rede ou a ligação.
        </CartaoVazio>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Posts" valor={inteiro(mostrados.length)} />
            <Numero rotulo="Visualizações" valor={inteiro(total.vistas)} />
            <Numero rotulo="Interações" valor={inteiro(total.interacoes)} />
            <Numero
              rotulo="Engajamento"
              valor={porcento(total.base > 0 ? total.interacoes / total.base : null)}
            />
          </dl>
          <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
            {mostrados.slice(0, quantos).map((p) => {
              const peca = p.peca_id ? porId.get(p.peca_id) : undefined;
              return (
                <CartaoDoPost key={p.id} post={p}>
                  {p.peca_id ? (
                    <Link
                      href={`/app/conteudo/conteudos/${p.peca_id}?de=posts`}
                      className="flex min-h-11 flex-wrap items-center gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-sm hover:bg-secondary"
                    >
                      <span className="text-muted-foreground">Peça</span>
                      <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                        {peca ? `${codigoDaPeca(peca)} ${peca.titulo}` : "Abrir a peça"}
                      </span>
                      {peca ? <EtiquetaDoStatus status={peca.status} /> : null}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLigando(p)}
                      className={cn(BOTAO, "justify-self-start")}
                    >
                      Ligar a uma peça
                    </button>
                  )}
                </CartaoDoPost>
              );
            })}
            {mostrados.length > quantos ? (
              <button
                type="button"
                onClick={() => setQuantos((q) => q + DE_CADA_VEZ)}
                className={BOTAO}
              >
                Mostrar mais {Math.min(DE_CADA_VEZ, mostrados.length - quantos)}
              </button>
            ) : null}
          </section>
        </>
      )}

      {ligando ? (
        <EscolherNaLista
          titulo="Qual peça virou este post?"
          descricao={ligando.titulo || "Post sem legenda"}
          opcoes={pecas.filter((p) => p.status !== "ideia")}
          texto={(p) => `${codigoDaPeca(p)} ${p.titulo}`}
          busca="Buscar pelo título ou pelo ID"
          vazio="Nenhuma peça ainda. Crie a peça em Conteúdos e volte aqui."
          ocupado={ocupado}
          aoFechar={() => setLigando(null)}
          aoEscolher={async (p) => {
            setOcupado(true);
            const deu = await ligar(ligando, p.id);
            setOcupado(false);
            if (!deu) return;
            toast.success("Post ligado à peça.");
            setLigando(null);
          }}
        >
          {(p) => (
            <>
              <span className="text-sm font-medium [overflow-wrap:anywhere]">
                <span className="mr-1.5 font-mono text-muted-foreground">{codigoDaPeca(p)}</span>
                {p.titulo}
              </span>
              <EtiquetaDoStatus status={p.status} />
            </>
          )}
        </EscolherNaLista>
      ) : null}
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className={CARTAO}>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}
