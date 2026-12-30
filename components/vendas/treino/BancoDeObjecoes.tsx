"use client";

import { useState } from "react";
import { toast } from "sonner";

import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import {
  useAcaoNoBanco,
  useBancoDeObjecoes,
  type BancoDeObjecoes as Banco,
} from "@/hooks/vendas/useTreinoDeVendas";
import { copyToClipboard } from "@/lib/clipboard";
import { CaretDown, Copy, MagnifyingGlass, PencilSimple, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  CHAVE_DA_IA,
  normalizar,
  respostaCompleta,
  type ConteudoDaObjecao,
  type ItemDoBanco,
} from "@/lib/vendas/banco";
import { TIPOS_DE_OBJECAO, rotuloDaObjecao, type TipoDeObjecao } from "@/lib/vendas/objecoes";

import { CriarComIa } from "./CriarComIa";
import {
  AVISO_SEM_BANCO,
  Aviso,
  CAMPO,
  Cartao,
  Escolha,
  Janela,
  PRIMARIO,
  Rotulado,
  SECUNDARIO,
} from "./pecas";

const conteudoDe = (i: ItemDoBanco): ConteudoDaObjecao => ({
  tipo: i.tipo,
  objecao: i.objecao,
  significado: i.significado,
  resposta: i.resposta,
  pergunta: i.pergunta,
  evitar: i.evitar,
  oferta: i.oferta,
});

const SITUACAO = {
  falta: "Falta a resposta",
  sugestao: "Sugestão para aprovar",
  aprovada: null,
} as const;

/** O BANCO DE OBJEÇÕES (Vendas › Objeções): procurar, abrir, copiar a resposta e, se for gerente, editar. */
export function BancoDeObjecoes() {
  const banco = useBancoDeObjecoes();
  if (banco.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!banco.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir as objeções.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void banco.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );
  return <Lista banco={banco.data} />;
}

function Lista({ banco }: { banco: Banco }) {
  const { itens, escondidas, podeEditar, semBanco, ofertas } = banco;
  const acao = useAcaoNoBanco();
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<TipoDeObjecao | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState<ItemDoBanco | "nova" | null>(null);

  const termo = normalizar(busca);
  const achadas = itens.filter(
    (i) =>
      (!tipo || i.tipo === tipo) &&
      (!termo || normalizar(`${i.objecao} ${i.resposta} ${i.significado}`).includes(termo)),
  );
  // Quem espera resposta ou aprovação vem antes: sem isso não entra nos jogos.
  const esperando = achadas.filter((i) => i.situacao !== "aprovada");
  const prontas = achadas.filter((i) => i.situacao === "aprovada");

  const retirar = async (i: ItemDoBanco, qual: "esconder" | "tirar") => {
    const c = conteudoDe(i);
    const ok = await acao
      .mutateAsync(
        qual === "esconder"
          ? { acao: "esconder", chave: i.chave, ...c }
          : { acao: "tirar", chave: i.chave },
      )
      .then(
        () => true,
        () => false,
      );
    if (!ok) return;
    toast(
      qual === "esconder"
        ? "Objeção escondida."
        : i.ajustada
          ? "Voltou ao original."
          : "Objeção apagada.",
      {
        action: {
          label: "Desfazer",
          onClick: () =>
            acao.mutate(
              qual === "esconder" && !i.ajustada
                ? { acao: "tirar", chave: i.chave }
                : { acao: "salvar", chave: i.chave, ...c },
            ),
        },
      },
    );
  };

  const linhas = (lista: readonly ItemDoBanco[]) => (
    <ul className="divide-y overflow-hidden rounded-xl border">
      {lista.map((i) => (
        <Linha
          key={i.chave}
          item={i}
          oferta={ofertas.find((o) => o.chave === i.oferta)?.titulo ?? null}
          aberta={aberta === i.chave}
          aoAbrir={() => setAberta(aberta === i.chave ? null : i.chave)}
          aoEditar={podeEditar && !semBanco ? () => setEditando(i) : undefined}
          aoAprovar={
            podeEditar && !semBanco && i.situacao === "sugestao"
              ? () =>
                  acao.mutate(
                    { acao: "salvar", chave: i.chave, ...conteudoDe(i) },
                    { onSuccess: () => toast.success("Aprovada. Já entra no treino.") },
                  )
              : undefined
          }
          aoRetirar={
            podeEditar && !semBanco
              ? (qual) => {
                  void retirar(i, qual);
                }
              : undefined
          }
        />
      ))}
    </ul>
  );

  return (
    <>
      {semBanco ? <Aviso>{AVISO_SEM_BANCO}</Aviso> : null}
      <Cartao>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlass
              size={20}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={busca}
              aria-label="Procurar uma objeção"
              placeholder="O que o cliente falou?"
              onChange={(e) => setBusca(e.target.value)}
              className={cn(CAMPO, "h-12 pl-10")}
            />
          </div>
          {semBanco ? null : (
            <button type="button" className={PRIMARIO} onClick={() => setEditando("nova")}>
              <Plus size={18} aria-hidden />
              {podeEditar ? "Nova objeção" : "Sugerir objeção"}
            </button>
          )}
          {podeEditar && !semBanco ? <CriarComIa oque="cartoes" ofertas={ofertas} /> : null}
        </div>
        <div role="group" aria-label="Tipo de objeção" className="flex flex-wrap gap-2">
          {TIPOS_DE_OBJECAO.map((o) => {
            const quantas = itens.filter((i) => i.tipo === o.id).length;
            if (quantas === 0) return null;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={tipo === o.id}
                onClick={() => setTipo(tipo === o.id ? null : o.id)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-base font-medium",
                  tipo === o.id
                    ? "border-primary bg-accent-soft text-primary"
                    : "bg-card hover:bg-secondary",
                )}
              >
                {o.rotulo} <span className="text-muted-foreground">{quantas}</span>
              </button>
            );
          })}
        </div>

        {esperando.length > 0 ? (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">
              {podeEditar ? "Esperando você" : "Esperando o gerente"}
            </h2>
            {linhas(esperando)}
          </div>
        ) : null}
        {prontas.length > 0 ? (
          <div className="grid gap-2">
            {esperando.length > 0 ? <h2 className="text-lg font-semibold">Prontas</h2> : null}
            {linhas(prontas)}
          </div>
        ) : null}
        {achadas.length === 0 ? (
          <p className="rounded-xl bg-secondary px-4 py-6 text-center text-base">
            Nenhuma objeção com essas palavras.
          </p>
        ) : null}

        {escondidas.length > 0 ? (
          <details className="rounded-xl border">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-medium">
              Escondidas ({escondidas.length})
            </summary>
            <ul className="divide-y border-t">
              {escondidas.map((e) => (
                <li key={e.chave} className="flex items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1 text-base break-words">“{e.objecao}”</span>
                  <button
                    type="button"
                    className="min-h-11 shrink-0 px-2 text-base font-semibold text-primary"
                    onClick={() => acao.mutate({ acao: "tirar", chave: e.chave })}
                  >
                    Mostrar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </Cartao>

      {editando ? (
        <JanelaDaObjecao
          item={editando === "nova" ? null : editando}
          ofertas={ofertas}
          gerente={podeEditar}
          aoFechar={() => setEditando(null)}
        />
      ) : null}
    </>
  );
}

function Linha({
  item: i,
  oferta,
  aberta,
  aoAbrir,
  aoEditar,
  aoAprovar,
  aoRetirar,
}: {
  item: ItemDoBanco;
  oferta: string | null;
  aberta: boolean;
  aoAbrir: () => void;
  aoEditar?: () => void;
  aoAprovar?: () => void;
  aoRetirar?: (qual: "esconder" | "tirar") => void;
}) {
  const situacao = SITUACAO[i.situacao];
  const origem = [
    oferta ?? (i.origem === "validacao" ? "Ouvida na validação" : null),
    i.situacao === "sugestao" && i.chave.startsWith(CHAVE_DA_IA) ? "Criada pela IA" : null,
  ];
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={aoAbrir}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
      >
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-base font-semibold break-words">“{i.objecao}”</span>
          <span className="text-sm text-muted-foreground">
            {[rotuloDaObjecao(i.tipo), ...origem].filter(Boolean).join(" · ")}
          </span>
        </span>
        {situacao ? (
          <span className="shrink-0 rounded-full bg-warning-bg px-3 py-1 text-sm font-medium text-warning-fg max-sm:hidden">
            {situacao}
          </span>
        ) : null}
        <CaretDown
          size={18}
          aria-hidden
          className={cn("shrink-0 text-muted-foreground", aberta && "rotate-180")}
        />
      </button>
      {aberta ? (
        <div className="grid gap-4 border-t bg-secondary/30 px-4 py-4">
          <RespostaDaObjecao item={i} />
          <div className="flex flex-wrap gap-2">
            {aoAprovar ? (
              <button type="button" className={PRIMARIO} onClick={aoAprovar}>
                Aprovar
              </button>
            ) : null}
            {i.resposta ? (
              <button
                type="button"
                className={SECUNDARIO}
                onClick={() =>
                  void copyToClipboard(respostaCompleta(i)).then((ok) =>
                    ok ? toast.success("Resposta copiada.") : toast.error("Não consegui copiar."),
                  )
                }
              >
                <Copy size={18} aria-hidden />
                Copiar resposta
              </button>
            ) : null}
            {aoEditar ? (
              <button type="button" className={SECUNDARIO} onClick={aoEditar}>
                <PencilSimple size={18} aria-hidden />
                {i.situacao === "falta" ? "Escrever a resposta" : "Editar"}
              </button>
            ) : null}
            {aoRetirar && i.ajustada && i.origem !== "validacao" ? (
              <button type="button" className={SECUNDARIO} onClick={() => aoRetirar("tirar")}>
                Voltar ao original
              </button>
            ) : null}
            {aoRetirar ? (
              <button
                type="button"
                className={SECUNDARIO}
                onClick={() => aoRetirar(i.origem === "minha" ? "tirar" : "esconder")}
              >
                {i.origem === "minha" ? "Apagar" : "Esconder"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** A resposta por partes: usada no banco e no verso dos cartões. */
export function RespostaDaObjecao({ item: i }: { item: ConteudoDaObjecao }) {
  const partes = [
    { rotulo: "O que a pessoa quer dizer", texto: i.significado },
    { rotulo: "O que responder", texto: i.resposta, destaque: true },
    { rotulo: "A pergunta que segue a conversa", texto: i.pergunta, destaque: true },
    { rotulo: "O que não dizer", texto: i.evitar, ruim: true },
  ].filter((p) => p.texto.trim());
  if (partes.length === 0)
    return <p className="text-base">Ninguém escreveu a resposta desta objeção ainda.</p>;
  return (
    <dl className="grid gap-3">
      {partes.map((p) => (
        <div key={p.rotulo} className="grid gap-0.5">
          <dt className="text-sm font-medium text-muted-foreground">{p.rotulo}</dt>
          <dd
            className={cn(
              "text-base leading-relaxed break-words whitespace-pre-line",
              p.destaque && "font-semibold",
              p.ruim && "text-error-fg",
            )}
          >
            {p.texto}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function JanelaDaObjecao({
  item,
  ofertas,
  gerente,
  aoFechar,
}: {
  item: ItemDoBanco | null;
  ofertas: Banco["ofertas"];
  gerente: boolean;
  aoFechar: () => void;
}) {
  const acao = useAcaoNoBanco();
  const [c, setC] = useState<ConteudoDaObjecao>(() =>
    item
      ? conteudoDe(item)
      : {
          tipo: "preco",
          objecao: "",
          significado: "",
          resposta: "",
          pergunta: "",
          evitar: "",
          oferta: null,
        },
  );
  const mudar = (novo: Partial<ConteudoDaObjecao>) => setC((x) => ({ ...x, ...novo }));
  const salvar = () =>
    acao.mutate(
      { acao: "salvar", chave: item?.chave ?? null, ...c },
      {
        onSuccess: () => {
          toast.success(gerente ? "Objeção salva." : "Sugestão enviada para o gerente.");
          aoFechar();
        },
      },
    );
  const campo = (
    rotulo: string,
    chave: "significado" | "resposta" | "pergunta" | "evitar",
    dica: string,
    maximo: number,
  ) => (
    <Rotulado rotulo={rotulo}>
      {(id) => (
        <textarea
          id={id}
          rows={chave === "resposta" ? 4 : 2}
          value={c[chave]}
          maxLength={maximo}
          placeholder={dica}
          onChange={(e) => mudar({ [chave]: e.target.value })}
          className={cn(CAMPO, "resize-y py-3")}
        />
      )}
    </Rotulado>
  );

  return (
    <Janela
      titulo={item ? "Editar objeção" : gerente ? "Nova objeção" : "Sugerir objeção"}
      descricao={
        gerente
          ? "Com resposta, ela já entra nos jogos da equipe."
          : "O gerente confere antes de ela entrar nos jogos."
      }
      aoFechar={aoFechar}
      rodape={
        <button
          type="button"
          className={PRIMARIO}
          disabled={!c.objecao.trim() || acao.isPending}
          onClick={salvar}
        >
          {acao.isPending
            ? "Salvando…"
            : !c.objecao.trim()
              ? "Escreva a objeção"
              : item?.situacao === "sugestao"
                ? "Aprovar e salvar"
                : gerente
                  ? "Salvar objeção"
                  : "Enviar sugestão"}
        </button>
      }
    >
      <Rotulado rotulo="O que o cliente fala?">
        {(id) => (
          <input
            id={id}
            value={c.objecao}
            maxLength={200}
            placeholder="Com as palavras dele"
            onChange={(e) => mudar({ objecao: e.target.value })}
            className={cn(CAMPO, "h-12")}
          />
        )}
      </Rotulado>
      <Escolha
        rotulo="Tipo"
        opcoes={TIPOS_DE_OBJECAO}
        valor={c.tipo}
        aoEscolher={(tipo) => tipo && mudar({ tipo })}
      />
      {campo(
        "O que ele quer dizer de verdade?",
        "significado",
        "Ex.: tenho medo de errar de novo",
        400,
      )}
      {campo("O que responder?", "resposta", "Reconheça o que ele disse e mostre outro lado", 600)}
      {campo(
        "Que pergunta segue a conversa?",
        "pergunta",
        "Ex.: o que pesa mais na sua dúvida?",
        300,
      )}
      {campo("O que não dizer?", "evitar", "O erro mais comum da equipe", 400)}
      {ofertas.length > 0 ? (
        <Rotulado rotulo="Vale para qual oferta?">
          {(id) => (
            <SeletorEmPopup
              id={id}
              valor={c.oferta ?? ""}
              rotuloVazio="Todas as ofertas"
              placeholder="Todas as ofertas"
              opcoes={ofertas.map((o) => ({ id: o.chave, rotulo: o.titulo }))}
              aoEscolher={(v) => mudar({ oferta: v || null })}
              className="h-12 text-base"
            />
          )}
        </Rotulado>
      ) : null}
    </Janela>
  );
}
