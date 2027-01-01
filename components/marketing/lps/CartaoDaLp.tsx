"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { BOTAO, copiarTexto } from "@/components/conteudo/Pecas";
import { IconeDoCartao, type TomVisual } from "@/components/marketing/campanhas/visual/Pecas";
import { enderecoDaLp, inteiro, linkCurto, pct, reais } from "@/components/marketing/lps/comum";
import { NumeroQueCabe } from "@/components/ui/NumeroQueCabe";
import type { PaginaDaLista } from "@/hooks/marketing/useLandingPages";
import {
  conversaoDaPagina,
  custoPorLead,
  SEM_RESULTADO,
} from "@/lib/marketing/landing-pages-central";
import { ArrowRight, ArrowSquareOut, Copy, CurrencyDollar, Target } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * As propriedades que este cartão desenha à sua maneira: o link vira os botões ao lado do título,
 * e os resultados viram gráfico. As outras seguem na grade comum de rótulo e valor.
 */
export const DESENHADAS_NO_CARTAO: ReadonlySet<string> = new Set([
  "url",
  "visitas",
  "leads",
  "conversao",
  "cpl",
  "vendas",
  "faturamento",
]);

/** Uma landing page como cartão. Cada resultado só aparece se estiver ligado na visualização. */
export function CartaoDaLp({
  pagina,
  propriedades,
  visiveis,
  comSetas,
}: {
  pagina: PaginaDaLista;
  propriedades: ReactNode;
  /** Os ids das propriedades ligadas na visualização. */
  visiveis: ReadonlySet<string>;
  /** As setas de ordem ocupam o canto direito de cima. */
  comSetas: boolean;
}) {
  return (
    <article className="grid h-full grid-cols-1 content-start gap-3 rounded-2xl border bg-background p-4">
      <header className={cn("flex items-start gap-2", comSetas && "pr-16")}>
        <Link
          href={enderecoDaLp(pagina.id)}
          className="min-w-0 flex-1 text-base font-semibold [overflow-wrap:anywhere] hover:text-primary hover:underline sm:pt-1.5"
        >
          {pagina.name}
        </Link>
        <BotoesDoLink url={pagina.url} nome={pagina.name} />
      </header>
      {propriedades}
      <ResultadosDaLp pagina={pagina} visiveis={visiveis} />
      <Link href={enderecoDaLp(pagina.id)} className={cn(BOTAO, "mt-auto")}>
        Abrir a ficha
        <ArrowRight size={16} aria-hidden />
      </Link>
    </article>
  );
}

const BOTAO_DO_LINK =
  "grid h-11 w-11 shrink-0 place-items-center rounded-xl border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground sm:h-9 sm:w-9";

function BotoesDoLink({ url, nome }: { url: string; nome: string }) {
  if (!/^https?:\/\//i.test(url)) {
    return <span className="shrink-0 text-sm text-muted-foreground sm:pt-2">Sem link</span>;
  }
  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        aria-label={`Copiar o link de ${nome}`}
        title="Copiar o link"
        onClick={() => void copiarTexto(url, "Link copiado.")}
        className={BOTAO_DO_LINK}
      >
        <Copy size={16} aria-hidden />
      </button>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Abrir a página ${nome} em nova aba`}
        title={`Abrir ${linkCurto(url)}`}
        className={BOTAO_DO_LINK}
      >
        <ArrowSquareOut size={16} aria-hidden />
      </a>
    </div>
  );
}

function ResultadosDaLp({
  pagina,
  visiveis,
}: {
  pagina: PaginaDaLista;
  visiveis: ReadonlySet<string>;
}) {
  const r = pagina.resultado ?? SEM_RESULTADO;
  const etapas = [
    { id: "visitas", rotulo: "Visitas", valor: r.visitas },
    { id: "leads", rotulo: "Leads", valor: r.leads },
    { id: "vendas", rotulo: "Vendas", valor: r.vendas },
  ].filter((e) => visiveis.has(e.id));
  const comConversao = visiveis.has("conversao");
  const comCusto = visiveis.has("cpl");
  const comFaturamento = visiveis.has("faturamento");
  return (
    <>
      {etapas.length > 0 || comConversao ? (
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          {etapas.length > 0 ? <FunilDaLp etapas={etapas} /> : null}
          {comConversao ? <AnelDeConversao valor={conversaoDaPagina(r)} /> : null}
        </div>
      ) : null}
      {comCusto || comFaturamento ? (
        <dl
          className={cn("grid gap-3", comCusto && comFaturamento ? "grid-cols-2" : "grid-cols-1")}
        >
          {comCusto ? (
            <Numero
              icone={Target}
              tom="amber"
              rotulo="Custo por lead"
              valor={reais(custoPorLead(r))}
            />
          ) : null}
          {comFaturamento ? (
            <Numero
              icone={CurrencyDollar}
              tom="emerald"
              rotulo="Faturamento"
              valor={reais(r.recebido)}
            />
          ) : null}
        </dl>
      ) : null}
    </>
  );
}

/** As etapas em barras, todas na mesma escala: a maior ocupa a largura toda. */
function FunilDaLp({ etapas }: { etapas: { id: string; rotulo: string; valor: number | null }[] }) {
  const maior = Math.max(0, ...etapas.map((e) => e.valor ?? 0));
  return (
    <dl className="grid min-w-0 flex-1 gap-3">
      {etapas.map((e) => (
        <div key={e.id} className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="truncate text-sm text-muted-foreground">{e.rotulo}</dt>
            <dd className="text-base font-bold tabular-nums">{inteiro(e.valor)}</dd>
          </div>
          <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-secondary">
            {e.valor ? (
              <div
                className="h-full min-w-1 rounded-full bg-primary"
                style={{ width: `${(e.valor / maior) * 100}%` }}
              />
            ) : null}
          </div>
        </div>
      ))}
    </dl>
  );
}

const RAIO = 40;
const VOLTA = 2 * Math.PI * RAIO;

/** De cada 100 visitas, quantas viraram lead. */
function AnelDeConversao({ valor }: { valor: number | null }) {
  const parte = Math.min(100, Math.max(0, valor ?? 0)) / 100;
  return (
    <dl
      className="mx-auto grid shrink-0 justify-items-center gap-1"
      title="Leads divididos pelas visitas"
    >
      <dt className="order-2 text-sm text-muted-foreground">Conversão</dt>
      <dd className="relative grid h-24 w-24 place-items-center">
        <svg viewBox="0 0 96 96" aria-hidden className="absolute inset-0 -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={RAIO}
            fill="none"
            strokeWidth="9"
            className="stroke-secondary"
          />
          {parte > 0 ? (
            <circle
              cx="48"
              cy="48"
              r={RAIO}
              fill="none"
              strokeWidth="9"
              strokeLinecap={parte < 1 ? "round" : "butt"}
              strokeDasharray={`${parte * VOLTA} ${VOLTA}`}
              className="stroke-primary"
            />
          ) : null}
        </svg>
        <span className="text-lg font-bold tabular-nums">{pct(valor)}</span>
      </dd>
    </dl>
  );
}

function Numero({
  icone,
  tom,
  rotulo,
  valor,
}: {
  icone: Parameters<typeof IconeDoCartao>[0]["icone"];
  tom: TomVisual;
  rotulo: string;
  valor: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-3">
      <IconeDoCartao icone={icone} tom={tom} className="h-9 w-9 max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <dt className="truncate text-sm text-muted-foreground">{rotulo}</dt>
        <dd className="text-lg font-bold tabular-nums">
          <NumeroQueCabe>{valor}</NumeroQueCabe>
        </dd>
      </div>
    </div>
  );
}
