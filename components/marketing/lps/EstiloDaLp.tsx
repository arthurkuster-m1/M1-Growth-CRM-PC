"use client";

import type { ReactNode } from "react";

import { CAMPO } from "@/components/conteudo/Pecas";
import { ESTILOS, estiloDe, type IdDoEstilo } from "@/lib/marketing/estilos-de-lp";
import type { EstiloDaPagina } from "@/lib/marketing/landing-pages-central";
import { cn } from "@/lib/utils";

const Linha = ({ className }: { className?: string }) => (
  <span className={cn("block h-1.5 rounded-full bg-foreground/20", className)} />
);
const Opcao = ({ className }: { className?: string }) => (
  <span className={cn("block h-3 rounded border border-foreground/25 bg-card", className)} />
);
const Botao = () => <span className="block h-3 w-10 rounded-full bg-primary" />;
const Progresso = () => (
  <span className="block h-1 w-full rounded-full bg-foreground/15">
    <span className="block h-1 w-1/2 rounded-full bg-primary" />
  </span>
);
const Horarios = () => (
  <span className="grid w-full grid-cols-3 gap-1">
    {[0, 1, 2, 3, 4, 5].map((n) => (
      <Opcao key={n} className={n === 4 ? "border-primary bg-primary" : undefined} />
    ))}
  </span>
);

/** O rabisco de cada estilo, para reconhecer sem ler. */
const RABISCO: Record<IdDoEstilo, ReactNode> = {
  normal: (
    <>
      <Linha className="w-3/4" />
      <Botao />
      <span className="grid w-full grid-cols-3 gap-1">
        {[0, 1, 2].map((n) => (
          <span key={n} className="block h-5 rounded bg-foreground/10" />
        ))}
      </span>
      <Linha className="w-full" />
    </>
  ),
  typeform: (
    <>
      <Progresso />
      <Linha className="mt-1 w-3/4" />
      <Opcao className="w-full" />
      <Opcao className="w-full border-primary" />
      <Opcao className="w-full" />
    </>
  ),
  agendamento: (
    <>
      <Linha className="w-2/3" />
      <Horarios />
      <Botao />
    </>
  ),
  typeform_agendamento: (
    <>
      <Progresso />
      <Linha className="mt-1 w-3/4" />
      <Opcao className="w-full border-primary" />
      <Horarios />
    </>
  ),
  conversa_whatsapp: (
    <>
      <span className="block h-3.5 w-3/5 rounded-lg rounded-tl-none bg-foreground/15" />
      <span className="block h-3.5 w-2/5 justify-self-end rounded-lg rounded-tr-none bg-primary" />
      <span className="block h-5 w-2/3 rounded-lg rounded-tl-none bg-foreground/15" />
    </>
  ),
  outro: (
    <>
      <Linha className="w-1/2" />
      <span className="block h-9 w-full rounded border border-dashed border-foreground/30" />
    </>
  ),
};

/** O ESTILO DO SITE: define a estrutura pronta e o que os prompts mandam construir. */
export function EstiloDaLp({
  estilo,
  detalhes,
  podeEditar,
  aoMudar,
}: {
  estilo: EstiloDaPagina;
  detalhes: string;
  podeEditar: boolean;
  aoMudar: (parte: { estilo?: EstiloDaPagina; detalhes_do_estilo?: string }) => void;
}) {
  return (
    <fieldset className="grid min-w-0 grid-cols-1 gap-3">
      <legend className="mb-1 text-base font-semibold">Estilo do site</legend>
      <p className="text-sm text-muted-foreground">
        Escolha como o site funciona. Os prompts mudam sozinhos para pedir esse estilo.
      </p>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 xl:grid-cols-3">
        {ESTILOS.map((e) => {
          const escolhido = estilo === e.id;
          return (
            <button
              key={e.id}
              type="button"
              aria-pressed={escolhido}
              disabled={!podeEditar}
              onClick={() => aoMudar({ estilo: escolhido ? "" : e.id })}
              className={cn(
                "flex min-w-0 items-start gap-3 rounded-2xl border bg-background p-3 text-left hover:bg-secondary disabled:cursor-default",
                escolhido && "border-primary bg-primary/5 ring-1 ring-primary",
              )}
            >
              <span
                aria-hidden
                className="grid w-20 shrink-0 content-start gap-1.5 rounded-lg border bg-card p-2"
              >
                {RABISCO[e.id]}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{e.rotulo}</span>
                <span className="block text-sm text-muted-foreground">{e.resumo}</span>
              </span>
            </button>
          );
        })}
      </div>
      {estilo ? (
        <label className="grid gap-1.5 text-sm font-medium">
          {estilo === "outro" ? "Descreva o estilo" : "Detalhes deste estilo (opcional)"}
          <textarea
            value={detalhes}
            rows={3}
            maxLength={4000}
            disabled={!podeEditar}
            placeholder={
              estilo === "outro"
                ? "Como a página se comporta, passo a passo, e links de referência."
                : `O que muda em relação ao ${estiloDe(estilo)?.rotulo ?? "padrão"}: links de referência, cores, número de perguntas…`
            }
            onChange={(e) => aoMudar({ detalhes_do_estilo: e.target.value })}
            className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
          />
        </label>
      ) : null}
    </fieldset>
  );
}
