"use client";

import Link from "next/link";
import { useState } from "react";

import {
  useAcaoNaSituacao,
  useCriarComIa,
  useSituacoesDaEmpresa,
} from "@/hooks/vendas/useTreinoDeVendas";
import { CaretDown, Sparkle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  CARTOES_POR_VEZ,
  SITUACOES_POR_VEZ,
  type OQueCriar,
  type SituacaoDaEmpresa,
} from "@/lib/vendas/criar-com-ia";
import type { Momento } from "@/lib/vendas/situacoes";

import { Aviso, Cartao, Escolha, Janela, PRIMARIO, SECUNDARIO } from "./pecas";

type Ofertas = ReadonlyArray<{ chave: string; titulo: string }>;

const TEXTOS: Record<OQueCriar, { descricao: string; botao: string; explica: string }> = {
  cartoes: {
    descricao: "A IA lê a oferta e escreve as dúvidas que ela costuma gerar, com a resposta.",
    botao: `Criar até ${CARTOES_POR_VEZ} cartões`,
    explica: "As objeções que ainda estão sem resposta são respondidas primeiro.",
  },
  situacoes: {
    descricao: "A IA lê a oferta e escreve cenas de venda, com três decisões cada.",
    botao: `Criar ${SITUACOES_POR_VEZ} situações`,
    explica: "Elas aparecem nesta tela, só para você.",
  },
};

/** O botão "Criar com IA" e a janela em que se escolhe a oferta. Só para o gerente. */
export function CriarComIa({ oque, ofertas }: { oque: OQueCriar; ofertas: Ofertas }) {
  const criar = useCriarComIa(oque);
  const [aberta, setAberta] = useState(false);
  const [oferta, setOferta] = useState<string | null>(null);
  const escolhida = oferta ?? ofertas[0]?.chave ?? null;
  const t = TEXTOS[oque];
  return (
    <>
      <button
        type="button"
        className={cn(SECUNDARIO, "w-full sm:w-auto")}
        onClick={() => setAberta(true)}
      >
        <Sparkle size={18} aria-hidden />
        {criar.isPending ? "A IA está escrevendo…" : "Criar com IA"}
      </button>
      {aberta ? (
        <Janela
          titulo="Criar com IA"
          descricao={t.descricao}
          aoFechar={() => setAberta(false)}
          rodape={
            escolhida ? (
              <button
                type="button"
                className={PRIMARIO}
                disabled={criar.isPending}
                onClick={() => criar.mutate(escolhida, { onSuccess: () => setAberta(false) })}
              >
                {criar.isPending ? "Escrevendo…" : t.botao}
              </button>
            ) : (
              <Link href="/app/marketing/estrategia/produtos-e-ofertas" className={PRIMARIO}>
                Ir para as ofertas
              </Link>
            )
          }
        >
          {escolhida ? (
            <>
              <Escolha
                rotulo="De qual oferta?"
                opcoes={ofertas.map((o) => ({ id: o.chave, rotulo: o.titulo }))}
                valor={escolhida}
                aoEscolher={(v) => v && setOferta(v)}
              />
              <p className="text-base">
                {t.explica} Nada entra no treino da equipe antes de você ler e aprovar.
              </p>
              {criar.isPending ? (
                <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-base">
                  Isso pode levar um ou dois minutos. Pode fechar esta janela: a gente avisa quando
                  ficar pronto.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-base">
              A IA precisa de uma oferta publicada para ler. Publique uma em Estratégia e volte
              aqui.
            </p>
          )}
        </Janela>
      ) : null}
    </>
  );
}

/** As situações da empresa, para o gerente ler, aprovar e apagar (Vendas › Treino). */
export function SituacoesDaEmpresa({ ofertas }: { ofertas: Ofertas }) {
  const guardadas = useSituacoesDaEmpresa();
  const [aberta, setAberta] = useState<string | null>(null);
  if (!guardadas.data) return null;
  const { situacoes, semBanco } = guardadas.data;
  const grupos = [
    { titulo: "Esperando você", itens: situacoes.filter((s) => !s.aprovada) },
    { titulo: "No treino", itens: situacoes.filter((s) => s.aprovada) },
  ].filter((g) => g.itens.length);
  return (
    <Cartao>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 className="text-lg font-semibold">Situações da sua empresa</h2>
          <p className="text-base text-muted-foreground">
            Cenas feitas a partir da sua oferta. Só o gerente vê esta parte.
          </p>
        </div>
        {semBanco ? null : <CriarComIa oque="situacoes" ofertas={ofertas} />}
      </div>
      {semBanco ? <Aviso>Falta aplicar a atualização do banco (0751) para usar.</Aviso> : null}
      {grupos.map((g) => (
        <div key={g.titulo} className="grid gap-2">
          <h3 className="text-base font-semibold">{g.titulo}</h3>
          <ul className="divide-y overflow-hidden rounded-xl border">
            {g.itens.map((s) => (
              <LinhaDaSituacao
                key={s.situacao.id}
                item={s}
                aberta={aberta === s.situacao.id}
                aoAbrir={() => setAberta(aberta === s.situacao.id ? null : s.situacao.id)}
              />
            ))}
          </ul>
        </div>
      ))}
    </Cartao>
  );
}

function LinhaDaSituacao({
  item: { situacao: s, oferta, aprovada },
  aberta,
  aoAbrir,
}: {
  item: SituacaoDaEmpresa;
  aberta: boolean;
  aoAbrir: () => void;
}) {
  const acao = useAcaoNaSituacao();
  const [confirmando, setConfirmando] = useState(false);
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={aoAbrir}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
      >
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-base font-semibold break-words">{s.titulo}</span>
          <span className="text-sm text-muted-foreground">
            {[s.onde, oferta].filter(Boolean).join(" · ")}
          </span>
        </span>
        <CaretDown
          size={18}
          aria-hidden
          className={cn("shrink-0 text-muted-foreground", aberta && "rotate-180")}
        />
      </button>
      {aberta ? (
        <div className="grid gap-5 border-t bg-secondary/30 px-4 py-4">
          <p className="text-base leading-relaxed break-words">{s.cena}</p>
          {s.momentos.map((m, i) => (
            <Decisao key={i} numero={i + 1} momento={m} />
          ))}
          <div className="grid gap-0.5">
            <h4 className="text-sm font-medium text-muted-foreground">Como termina</h4>
            <p className="text-base break-words">{s.desfecho}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {aprovada ? null : (
              <button
                type="button"
                className={PRIMARIO}
                disabled={acao.isPending}
                onClick={() => acao.mutate({ acao: "aprovar", id: s.id })}
              >
                Aprovar
              </button>
            )}
            <button
              type="button"
              className={SECUNDARIO}
              disabled={acao.isPending}
              onClick={() =>
                confirmando ? acao.mutate({ acao: "apagar", id: s.id }) : setConfirmando(true)
              }
            >
              {confirmando ? "Apagar mesmo?" : "Apagar"}
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function Decisao({ numero, momento: m }: { numero: number; momento: Momento }) {
  return (
    <div className="grid gap-2">
      <h4 className="text-base font-semibold break-words">
        {numero}. {m.pergunta}
      </h4>
      {[m.certa, ...m.erradas].map((c, i) => (
        <div key={i} className="grid gap-1 rounded-xl border bg-card px-4 py-3">
          <span
            className={cn(
              "text-sm font-medium",
              i === 0 ? "text-success-fg" : "text-muted-foreground",
            )}
          >
            {i === 0 ? "O melhor caminho" : "Um erro comum"}
          </span>
          <p className="text-base font-medium break-words">{c.texto}</p>
          <p className="text-base break-words">Cliente: {c.reacao}</p>
          <p className="text-base break-words text-muted-foreground">{c.porque}</p>
        </div>
      ))}
    </div>
  );
}
