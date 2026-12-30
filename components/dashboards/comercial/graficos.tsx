import type { ReactNode } from "react";

import { inteiro, pct } from "@/components/dashboards/base";
import { cn } from "@/lib/utils";

/** As cores fixas do dashboard Comercial: a marca é o que anda; vermelho e âmbar são só situação. */
export const COR_DO_PERDIDO = "bg-red-500";
export const COR_DO_PARADO = "bg-amber-500";
export const COR_EM_JOGO = "bg-primary/35";
export const COR_DO_GANHO = "bg-green-600";

export const taxa = (v: number | null, casas = 0) => (v === null ? "—" : pct(v, casas));

export function Legenda({ itens }: { itens: ReadonlyArray<{ rotulo: string; cor: string }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
      {itens.map((i) => (
        <li key={i.rotulo} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 rounded-[3px]", i.cor)} />
          {i.rotulo}
        </li>
      ))}
    </ul>
  );
}

export interface Segmento {
  rotulo: string;
  valor: number;
  cor: string;
}

/** Uma barra dividida. `maximo` = o valor da barra cheia, para comparar linhas entre si. */
export function BarraDividida({
  segmentos,
  maximo,
  alta = false,
}: {
  segmentos: readonly Segmento[];
  maximo: number;
  alta?: boolean;
}) {
  const visiveis = segmentos.filter((s) => s.valor > 0);
  return (
    <div className={cn("flex w-full gap-0.5 rounded-md bg-secondary", alta ? "h-9" : "h-5")}>
      {visiveis.map((s) => (
        <div
          key={s.rotulo}
          role="img"
          title={`${s.rotulo}: ${inteiro(s.valor)}`}
          aria-label={`${s.rotulo}: ${inteiro(s.valor)}`}
          className={cn("h-full min-w-1 first:rounded-l-md last:rounded-r-md", s.cor)}
          style={{ width: `${(s.valor / Math.max(1, maximo)) * 100}%` }}
        />
      ))}
    </div>
  );
}

/** Uma linha por categoria: rótulo, número à direita e a barra embaixo (cabe bem no celular). */
export function LinhasDeBarra({
  linhas,
}: {
  linhas: ReadonlyArray<{
    id: string;
    rotulo: string;
    valor: string;
    detalhe?: ReactNode;
    segmentos: readonly Segmento[];
  }>;
}) {
  const maximo = Math.max(1, ...linhas.map((l) => l.segmentos.reduce((s, x) => s + x.valor, 0)));
  return (
    <ul className="grid gap-4">
      {linhas.map((l) => (
        <li key={l.id} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-sm font-medium">{l.rotulo}</span>
            <span className="shrink-0 text-base font-bold tabular-nums">{l.valor}</span>
          </div>
          <BarraDividida segmentos={l.segmentos} maximo={maximo} />
          {l.detalhe ? <div className="text-sm text-muted-foreground">{l.detalhe}</div> : null}
        </li>
      ))}
    </ul>
  );
}

/** As 24 horas do dia: altura = tentativas; a parte cheia = as que geraram resposta. */
export function HorasDoDia({
  horas,
  rotuloDaTentativa,
  rotuloDaResposta,
}: {
  horas: ReadonlyArray<{ hora: number; tentativas: number; responderam: number }>;
  rotuloDaTentativa: string;
  rotuloDaResposta: string;
}) {
  const maximo = Math.max(1, ...horas.map((h) => h.tentativas));
  return (
    <div className="flex h-44 min-w-0 items-end gap-0.5 sm:gap-1">
      {horas.map((h) => {
        const texto = `${h.hora}h · ${rotuloDaTentativa}: ${inteiro(h.tentativas)} · ${rotuloDaResposta}: ${inteiro(h.responderam)}`;
        return (
          <div
            key={h.hora}
            role="img"
            title={texto}
            aria-label={texto}
            className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5 rounded-md hover:bg-secondary/60"
          >
            <div
              className="flex w-full flex-col justify-end overflow-hidden rounded-t-sm bg-primary/25"
              style={{ height: h.tentativas > 0 ? `${(h.tentativas / maximo) * 100}%` : 0 }}
            >
              <div
                className="w-full bg-primary"
                style={{
                  height: `${h.tentativas > 0 ? Math.min(100, (h.responderam / h.tentativas) * 100) : 0}%`,
                }}
              />
            </div>
            <span
              className={cn(
                "flex justify-center text-[11px] whitespace-nowrap text-muted-foreground tabular-nums",
                h.hora % 3 !== 0 && "invisible",
              )}
            >
              {h.hora}h
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function SemDados({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{children}</p>
  );
}
