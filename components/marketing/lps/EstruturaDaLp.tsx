"use client";

import { useState } from "react";

import { BOTAO, BOTAO_PRINCIPAL, copiarTexto } from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { CamposDaSecao } from "@/components/marketing/lps/CamposDaSecao";
import { COM_CAPA_OPCIONAL, estiloDe } from "@/lib/marketing/estilos-de-lp";
import {
  TIPOS_DE_PASSO,
  type EstiloDaPagina,
  type SecaoDaPagina,
  type TipoDeSecao,
} from "@/lib/marketing/landing-pages-central";
import {
  ehAEstruturaPronta,
  estruturaDoEstilo,
  estruturaEmTexto,
  novaSecao,
  ROTULO_DA_SECAO,
  temOpcoes,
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
  const comCapa = COM_CAPA_OPCIONAL.includes(estilo);
  /** O que se acrescenta neste estilo: pergunta no quiz, mensagem na conversa, seção no resto. */
  const doEstilo: TipoDeSecao =
    comCapa || estilo === "conversa_whatsapp" ? (comCapa ? "pergunta" : "mensagem") : "livre";
  function adicionar(tipo: TipoDeSecao) {
    const nova: SecaoDaPagina = {
      ...novaSecao(tipo, randomId()),
      ...(tipo === "livre" ? {} : { modo: "exato" }),
    };
    // Pergunta e mensagem entram depois da última do mesmo tipo, e não depois da tela final.
    const depoisDe = secoes.findLastIndex((s) => s.tipo === tipo);
    const onde = tipo === "livre" || depoisDe < 0 ? secoes.length : depoisDe + 1;
    aoMudar([...secoes.slice(0, onde), nova, ...secoes.slice(onde)]);
    setAberta(nova.id);
  }
  const capa = secoes.find((s) => s.tipo === "capa");
  async function trocarCapa(ligar: boolean) {
    if (ligar) {
      const pronta = estruturaDoEstilo(estilo, randomId).find((s) => s.tipo === "capa");
      const nova = pronta ?? novaSecao("capa", randomId());
      aoMudar([nova, ...secoes]);
      setAberta(nova.id);
    } else if (await confirmar("Tirar a capa e o que está escrito nela?", "Tirar")) {
      aoMudar(secoes.filter((s) => s.tipo !== "capa"));
    }
  }
  function mover(i: number, para: number) {
    const nova = [...secoes];
    const [s] = nova.splice(i, 1);
    nova.splice(para, 0, s!);
    aoMudar(nova);
  }
  async function apagar(s: SecaoDaPagina) {
    const temTexto = Boolean(
      s.titulo.trim() || s.texto.trim() || s.visual.trim() || s.opcoes?.some((o) => o.texto.trim()),
    );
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
            <button type="button" onClick={() => adicionar(doEstilo)} className={BOTAO}>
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
        <div className="grid grid-cols-1 gap-1 pb-1">
          <h3 className="text-base font-semibold">
            {doEstilo === "pergunta"
              ? "Capa e perguntas"
              : doEstilo === "mensagem"
                ? "Roteiro da conversa"
                : "Seções da página"}
          </h3>
          <p className="text-sm text-muted-foreground">
            Toque em um item para escrever o texto exato ou só a ideia, para a IA escrever. Tudo
            entra nos prompts na hora.
          </p>
          {comCapa ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={Boolean(capa)}
                disabled={!podeEditar}
                onChange={(e) => void trocarCapa(e.target.checked)}
                className="size-5 shrink-0 accent-primary"
              />
              Começar com uma capa
            </label>
          ) : null}
        </div>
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
                  <CamposDaSecao
                    secao={s}
                    podeEditar={podeEditar}
                    aoMudar={(patch) => mudar(s.id, patch)}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          {podeEditar && secoes.length < LIMITE ? (
            <>
              {doEstilo === "livre" ? null : (
                <button type="button" onClick={() => adicionar(doEstilo)} className={BOTAO}>
                  <Plus size={16} aria-hidden />
                  {doEstilo === "pergunta" ? "Adicionar pergunta" : "Adicionar mensagem"}
                </button>
              )}
              <button type="button" onClick={() => adicionar("livre")} className={BOTAO}>
                <Plus size={16} aria-hidden />
                {doEstilo === "livre" ? "Adicionar seção" : "Outra tela"}
              </button>
            </>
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

/** O que a pessoa toca ou digita, com as opções já escritas. */
function Respostas({ secao: s }: { secao: SecaoDaPagina }) {
  const conversa = s.tipo === "mensagem";
  if (conversa && !s.resposta) return null;
  const escritas = temOpcoes(s) ? (s.opcoes ?? []).map((o) => o.texto) : [];
  const caixas = escritas.length > 0 ? escritas : temOpcoes(s) || !s.resposta ? ["", "", ""] : [""];
  return (
    <span className={cn("grid w-full gap-1.5", conversa && "justify-items-end")}>
      {caixas.map((texto, n) => (
        <span
          key={n}
          className={cn(
            "block min-h-6 truncate rounded-md border bg-card px-2 text-left text-sm leading-6",
            conversa && "max-w-full min-w-24 border-transparent bg-primary text-primary-foreground",
          )}
        >
          {texto}
        </span>
      ))}
    </span>
  );
}

function Miolo({ secao: s }: { secao: SecaoDaPagina }) {
  // No quiz e na conversa, o texto fica à esquerda.
  const noCentro =
    !TIPOS_DE_PASSO.includes(s.tipo) && (s.disposicao === "centro" || s.disposicao === "cartoes");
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
      {s.tipo === "pergunta" || s.tipo === "mensagem" ? <Respostas secao={s} /> : null}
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
        <span className="block min-h-6 max-w-full min-w-28 truncate rounded-full bg-primary px-3 text-center text-sm leading-6 text-primary-foreground">
          {s.botao}
        </span>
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
