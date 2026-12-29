"use client";

import { useState } from "react";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { estiloDe } from "@/lib/marketing/estilos-de-lp";
import {
  DISPOSICOES,
  TIPOS_DE_SECAO,
  type Disposicao,
  type EstiloDaPagina,
  type SecaoDaPagina,
  type TipoDeSecao,
} from "@/lib/marketing/landing-pages-central";
import {
  ehAEstruturaPronta,
  estruturaDoEstilo,
  estruturaEmTexto,
  novaSecao,
  ROTULO_DA_DISPOSICAO,
  ROTULO_DA_SECAO,
} from "@/lib/marketing/landing-pages-modelos";
import { randomId } from "@/lib/random-id";
import { ArrowDown, ArrowUp, CaretDown, CaretRight, Copy, Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const LIMITE = 60;
const ICONE =
  "grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30";

/** DESENHAR A PÁGINA: as seções na ordem, com texto e visual, e o rascunho da tela ao lado. */
export function EstruturaDaLp({
  secoes,
  estilo,
  podeEditar,
  aoMudar,
}: {
  secoes: SecaoDaPagina[];
  /** O estilo escolhido decide a estrutura pronta. */
  estilo: EstiloDaPagina;
  podeEditar: boolean;
  aoMudar: (secoes: SecaoDaPagina[]) => void;
}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const { confirmar, dialogo } = useConfirmar();

  const mudar = (id: string, patch: Partial<SecaoDaPagina>) =>
    aoMudar(secoes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  function adicionar() {
    const nova = novaSecao("livre", randomId());
    aoMudar([...secoes, nova]);
    setAberta(nova.id);
  }
  function mover(i: number, para: number) {
    const nova = [...secoes];
    const [s] = nova.splice(i, 1);
    nova.splice(para, 0, s!);
    aoMudar(nova);
  }
  async function apagar(s: SecaoDaPagina) {
    const temTexto = Boolean(s.titulo.trim() || s.texto.trim() || s.visual.trim());
    if (temTexto && !(await confirmar("Apagar esta seção e o que está escrito nela?", "Apagar")))
      return;
    aoMudar(secoes.filter((x) => x.id !== s.id));
  }

  const comEstrutura = estiloDe(estilo);
  const nomeDaEstrutura = comEstrutura?.secoes.length ? comEstrutura.rotulo : null;
  const usarEstrutura = () => aoMudar(estruturaDoEstilo(estilo, randomId));
  async function trocarEstrutura() {
    const certeza = await confirmar(
      `Trocar as ${secoes.length} seções pela estrutura pronta de "${nomeDaEstrutura}"? O que está escrito nelas será apagado.`,
      "Trocar",
    );
    if (certeza) usarEstrutura();
  }

  if (secoes.length === 0) {
    return (
      <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed p-6 text-center">
        <p className="text-base font-semibold">Monte a página seção por seção</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {nomeDaEstrutura
            ? `Comece pela estrutura pronta de "${nomeDaEstrutura}" e mude o que quiser, ou crie do zero.`
            : "Comece pela estrutura pronta de captação de leads e mude o que quiser, ou crie do zero."}
        </p>
        {podeEditar ? (
          <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:justify-center">
            <button type="button" onClick={usarEstrutura} className={BOTAO_PRINCIPAL}>
              Usar a estrutura pronta
            </button>
            <button type="button" onClick={adicionar} className={BOTAO}>
              Começar do zero
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="grid grid-cols-1 gap-2">
        <ol className="grid grid-cols-1 gap-2">
          {secoes.map((s, i) => {
            const estaAberta = aberta === s.id;
            const Seta = estaAberta ? CaretDown : CaretRight;
            return (
              <li key={s.id} className="rounded-2xl border bg-background">
                <div className="flex items-center gap-1 p-1.5">
                  <button
                    type="button"
                    aria-expanded={estaAberta}
                    onClick={() => setAberta(estaAberta ? null : s.id)}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 text-left"
                  >
                    <Seta size={16} aria-hidden className="shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {i + 1}. {ROTULO_DA_SECAO[s.tipo]}
                      </span>
                      {s.titulo ? (
                        <span className="block truncate text-sm text-muted-foreground">
                          {s.titulo}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  {podeEditar ? (
                    <>
                      <button
                        type="button"
                        aria-label="Subir a seção"
                        disabled={i === 0}
                        onClick={() => mover(i, i - 1)}
                        className={ICONE}
                      >
                        <ArrowUp size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Descer a seção"
                        disabled={i === secoes.length - 1}
                        onClick={() => mover(i, i + 1)}
                        className={ICONE}
                      >
                        <ArrowDown size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Apagar a seção"
                        onClick={() => void apagar(s)}
                        className={cn(ICONE, "hover:text-error-fg")}
                      >
                        <Trash size={16} aria-hidden />
                      </button>
                    </>
                  ) : null}
                </div>
                {estaAberta ? (
                  <div className="grid grid-cols-1 gap-4 border-t p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <span className="text-sm font-medium">Tipo de seção</span>
                        <SelectDoApp
                          aria-label="Tipo de seção"
                          className={CAMPO}
                          disabled={!podeEditar}
                          value={s.tipo}
                          onChange={(e) => mudar(s.id, { tipo: e.target.value as TipoDeSecao })}
                        >
                          {TIPOS_DE_SECAO.map((x) => (
                            <option key={x} value={x}>
                              {ROTULO_DA_SECAO[x]}
                            </option>
                          ))}
                        </SelectDoApp>
                      </div>
                      <div className="grid gap-1.5">
                        <span className="text-sm font-medium">Disposição</span>
                        <SelectDoApp
                          aria-label="Disposição"
                          className={CAMPO}
                          disabled={!podeEditar}
                          value={s.disposicao}
                          onChange={(e) =>
                            mudar(s.id, { disposicao: e.target.value as Disposicao })
                          }
                        >
                          {DISPOSICOES.map((x) => (
                            <option key={x} value={x}>
                              {ROTULO_DA_DISPOSICAO[x]}
                            </option>
                          ))}
                        </SelectDoApp>
                      </div>
                    </div>
                    <label className="grid gap-1.5 text-sm font-medium">
                      Título
                      <input
                        value={s.titulo}
                        maxLength={300}
                        disabled={!podeEditar}
                        onChange={(e) => mudar(s.id, { titulo: e.target.value })}
                        className={cn(CAMPO, "font-normal")}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      Textos
                      <textarea
                        value={s.texto}
                        rows={5}
                        maxLength={10_000}
                        disabled={!podeEditar}
                        placeholder="O que está escrito: subtítulo, itens, botão…"
                        onChange={(e) => mudar(s.id, { texto: e.target.value })}
                        className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      Visual
                      <textarea
                        value={s.visual}
                        rows={3}
                        maxLength={4_000}
                        disabled={!podeEditar}
                        placeholder="Imagens, cores, movimento, links de referência…"
                        onChange={(e) => mudar(s.id, { visual: e.target.value })}
                        className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
                      />
                    </label>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="grid grid-cols-1 gap-2 sm:flex">
          {podeEditar && secoes.length < LIMITE ? (
            <button type="button" onClick={adicionar} className={BOTAO}>
              <Plus size={16} aria-hidden />
              Adicionar seção
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void copiarTexto(estruturaEmTexto(secoes), "Estrutura copiada.")}
            className={BOTAO}
          >
            <Copy size={16} aria-hidden />
            Copiar tudo em texto
          </button>
          {podeEditar && nomeDaEstrutura && !ehAEstruturaPronta(secoes, estilo) ? (
            <button type="button" onClick={() => void trocarEstrutura()} className={BOTAO}>
              Usar a estrutura de {nomeDaEstrutura}
            </button>
          ) : null}
        </div>
      </div>
      <Desenho secoes={secoes} aberta={aberta} aoAbrir={setAberta} />
      {dialogo}
    </div>
  );
}

const Barra = ({ className }: { className: string }) => (
  <span className={cn("block h-1.5 rounded-full bg-foreground/15", className)} />
);
const Imagem = () => <span className="block aspect-[4/3] rounded-md bg-foreground/10" />;
const COM_BOTAO: TipoDeSecao[] = ["topo", "oferta", "formulario", "capa", "contato", "agenda"];
const COM_CAMPOS: TipoDeSecao[] = ["formulario", "contato"];

/** O rascunho da tela: a ordem, a disposição e os títulos, como quem rabisca no papel. */
function Desenho({
  secoes,
  aberta,
  aoAbrir,
}: {
  secoes: SecaoDaPagina[];
  aberta: string | null;
  aoAbrir: (id: string) => void;
}) {
  return (
    <figure className="grid grid-cols-1 gap-2 lg:sticky lg:top-4">
      <figcaption className="text-sm font-medium">Desenho da página</figcaption>
      <div className="max-h-[75vh] overflow-y-auto rounded-2xl border-4 border-foreground/80 bg-card">
        {secoes.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-label={`Abrir a seção ${i + 1}: ${ROTULO_DA_SECAO[s.tipo]}`}
            onClick={() => aoAbrir(s.id)}
            className={cn(
              "block w-full border-b p-4 text-left last:border-b-0 hover:bg-primary/5",
              i % 2 === 1 && "bg-secondary/50",
              aberta === s.id && "ring-2 ring-primary ring-inset",
            )}
          >
            <Miolo secao={s} />
          </button>
        ))}
      </div>
    </figure>
  );
}

function Miolo({ secao: s }: { secao: SecaoDaPagina }) {
  // Na conversa, a fala da empresa fica à esquerda.
  const noCentro =
    s.tipo !== "mensagem" && (s.disposicao === "centro" || s.disposicao === "cartoes");
  const textos = (
    <span className={cn("grid min-w-0 gap-2", noCentro && "justify-items-center text-center")}>
      <span
        className={cn(
          "line-clamp-3 font-semibold [overflow-wrap:anywhere]",
          s.tipo === "topo" ? "text-base" : "text-sm",
        )}
      >
        {s.titulo.trim() || ROTULO_DA_SECAO[s.tipo]}
      </span>
      {s.texto.trim() ? (
        <span className="line-clamp-3 text-sm [overflow-wrap:anywhere] text-muted-foreground">
          {s.texto}
        </span>
      ) : (
        <>
          <Barra className="w-40 max-w-full" />
          <Barra className="w-28 max-w-full" />
        </>
      )}
      {s.tipo === "pergunta" || s.tipo === "mensagem" ? (
        <span className={cn("grid w-full gap-1.5", s.tipo === "mensagem" && "justify-items-end")}>
          {[0, 1, 2].slice(s.tipo === "mensagem" ? 2 : 0).map((n) => (
            <span
              key={n}
              className={cn(
                "block h-6 rounded-md border bg-card",
                s.tipo === "mensagem" && "w-1/2 border-transparent bg-primary",
              )}
            />
          ))}
        </span>
      ) : null}
      {s.tipo === "agenda" ? (
        <span className="grid w-full grid-cols-3 gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="block h-6 rounded-md border bg-card" />
          ))}
        </span>
      ) : null}
      {COM_CAMPOS.includes(s.tipo) ? (
        <span className="grid w-full gap-1.5">
          <span className="block h-6 rounded-md border bg-card" />
          <span className="block h-6 rounded-md border bg-card" />
        </span>
      ) : null}
      {COM_BOTAO.includes(s.tipo) ? (
        <span className="block h-6 w-28 max-w-full rounded-full bg-primary" />
      ) : null}
    </span>
  );
  if (s.disposicao === "cartoes") {
    return (
      <span className="grid gap-3">
        {textos}
        <span className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((n) => (
            <span key={n} className="grid gap-1.5 rounded-md border bg-card p-2">
              <Imagem />
              <Barra className="w-full" />
              <Barra className="w-2/3" />
            </span>
          ))}
        </span>
      </span>
    );
  }
  if (s.disposicao === "centro") return textos;
  return (
    <span className="grid grid-cols-2 items-center gap-3">
      {s.disposicao === "imagem_esquerda" ? <Imagem /> : null}
      {textos}
      {s.disposicao === "imagem_direita" ? <Imagem /> : null}
    </span>
  );
}
