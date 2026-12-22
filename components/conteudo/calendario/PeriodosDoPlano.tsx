"use client";

import { useMemo } from "react";

import { BOTAO, CARTAO, diaCurto, inteiro, porcento } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import {
  periodosDoPlano,
  type PecasPorDia,
  type PlanoDeConteudo,
} from "@/lib/conteudo/planejamento";
import { agruparPorPeca, somar } from "@/lib/conteudo/resultados";
import { cn } from "@/lib/utils";

/** OS PERÍODOS: cada plano que já valeu, quanto dele foi cumprido e o resultado das peças dele. */
export function PeriodosDoPlano({
  planos,
  porDia,
  hoje,
  aoEditar,
  aoCancelar,
}: {
  planos: readonly PlanoDeConteudo[];
  porDia: PecasPorDia;
  hoje: string;
  aoEditar: (p: PlanoDeConteudo) => void;
  aoCancelar: (p: PlanoDeConteudo) => void;
}) {
  const { resultados } = useResultadosDoConteudo();
  const periodos = useMemo(() => periodosDoPlano(planos, porDia, hoje), [planos, porDia, hoje]);
  const numeros = useMemo(() => agruparPorPeca(resultados, "7d"), [resultados]);
  const ano = (d: string) => (d.slice(0, 4) === hoje.slice(0, 4) ? "" : ` de ${d.slice(0, 4)}`);

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
      <div>
        <h3 className="text-base font-semibold">Períodos do planejamento</h3>
        <p className="text-sm text-muted-foreground">
          Cada mudança de plano começa um período. Aqui você compara um com o outro.
        </p>
      </div>
      <ul className="grid gap-2">
        {periodos.map((p) => {
          const { plano } = p;
          const futuro = plano.inicio > hoje;
          const valendo = !futuro && (p.fim === null || p.fim >= hoje);
          const medidas = p.pecas.flatMap((x) => numeros.get(x.id) ?? []);
          const comNumero = p.pecas.filter((x) => numeros.has(x.id)).length;
          const total = somar(medidas);
          const parte = p.pedidas > 0 ? p.atendidas / p.pedidas : 0;
          return (
            <li key={plano.id} className="grid gap-3 rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold [overflow-wrap:anywhere]">
                  {plano.nome ?? (p.porSemana === 0 ? "Pausa" : `${p.porSemana} por semana`)}
                </p>
                {valendo ? <Etiqueta cor="green">Valendo agora</Etiqueta> : null}
                {futuro ? <Etiqueta cor="blue">Ainda vai começar</Etiqueta> : null}
                <span className="w-full text-sm text-muted-foreground">
                  {`${futuro || p.fim === null ? "A partir de" : "De"} ${diaCurto(plano.inicio)}${ano(plano.inicio)}`}
                  {p.fim ? ` até ${diaCurto(p.fim)}${ano(p.fim)}` : ""}
                  {plano.nome ? ` · ${p.porSemana} por semana` : ""}
                </span>
              </div>
              {futuro ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => aoEditar(plano)} className={BOTAO}>
                    Editar
                  </button>
                  <button type="button" onClick={() => aoCancelar(plano)} className={BOTAO}>
                    Cancelar este plano
                  </button>
                </div>
              ) : (
                <>
                  <div
                    role="progressbar"
                    aria-label="Planejamento atendido"
                    aria-valuemin={0}
                    aria-valuemax={p.pedidas}
                    aria-valuenow={p.atendidas}
                    className="h-2 overflow-hidden rounded-full bg-secondary"
                  >
                    <div className="h-full bg-success" style={{ width: `${parte * 100}%` }} />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <Numero rotulo="Peças escolhidas">{`${p.atendidas} de ${p.pedidas}`}</Numero>
                    <Numero rotulo="Foram ao ar">{`${p.publicadas} de ${p.pedidas}`}</Numero>
                    <Numero rotulo="Alcance médio (7 dias)">
                      {comNumero > 0 ? inteiro(Math.round(total.alcance / comNumero)) : "—"}
                    </Numero>
                    <Numero rotulo="Engajamento (7 dias)">{porcento(total.engajamento)}</Numero>
                  </dl>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Numero({ rotulo, children }: { rotulo: string; children: string }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="text-base font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
