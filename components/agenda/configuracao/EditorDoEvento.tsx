"use client";

import * as React from "react";

import { SeletorDeHora } from "@/components/motor/SeletorDeHora";
import { diasDoEvento, type PeriodoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { comPausa } from "@/lib/agenda/semana-de-trabalho";
import { diasDaGradeDoMes, inicioDoMes, somarMeses } from "@/lib/motor/calendario";
import { CaretLeft, CaretRight, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

type Faixa = { inicio: string; fim: string };
const PADRAO: Faixa[] = [{ inicio: "09:00", fim: "18:00" }];

const emUtc = (dia: string) => new Date(`${dia}T12:00:00Z`);
const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const POR_EXTENSO = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "UTC" });
const NO_TITULO = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const faixasDe = (evento: PeriodoDoEvento[], dia: string): Faixa[] =>
  evento.filter((p) => p.data === dia).map(({ inicio, fim }) => ({ inicio, fim }));

const comErro = (faixas: Faixa[]) =>
  faixas.some((f, i) => f.inicio >= f.fim || (i > 0 && f.inicio < faixas[i - 1]!.fim));

/** Dá para salvar? Pelo menos um dia, e nenhum horário invertido ou por cima de outro. */
export const eventoValido = (evento: PeriodoDoEvento[]): boolean =>
  evento.length > 0 && !diasDoEvento(evento).some((d) => comErro(faixasDe(evento, d)));

/** O calendário do evento: toque nos dias em que ele acontece e escolha o horário deles. */
export function EditorDoEvento({
  evento,
  aoMudar,
  hoje,
}: {
  evento: PeriodoDoEvento[];
  aoMudar: (evento: PeriodoDoEvento[]) => void;
  /** AAAA-MM-DD. Dia que já passou não se escolhe (mas o que já estava escolhido se tira). */
  hoje: string;
}) {
  const dias = diasDoEvento(evento);
  const [mes, setMes] = React.useState(() =>
    inicioDoMes(dias.find((d) => d >= hoje) ?? dias[0] ?? hoje),
  );
  const [juntos, setJuntos] = React.useState(
    () => new Set(dias.map((d) => JSON.stringify(faixasDe(evento, d)))).size <= 1,
  );
  // O horário que o próximo dia escolhido recebe, mesmo depois de tirar todos.
  const modelo = React.useRef<Faixa[]>(dias[0] ? faixasDe(evento, dias[0]) : PADRAO);

  const gravar = (porDia: Array<{ dia: string; faixas: Faixa[] }>) =>
    aoMudar(
      porDia
        .flatMap(({ dia, faixas }) => faixas.map((f) => ({ data: dia, ...f })))
        .sort((a, b) => a.data.localeCompare(b.data)),
    );
  const atual = dias.map((dia) => ({ dia, faixas: faixasDe(evento, dia) }));
  const alternar = (dia: string) =>
    gravar(
      dias.includes(dia)
        ? atual.filter((d) => d.dia !== dia)
        : [...atual, { dia, faixas: modelo.current }],
    );
  const mudarHorario = (alvo: string[], faixas: Faixa[]) => {
    modelo.current = faixas;
    gravar(atual.map((d) => (alvo.includes(d.dia) ? { ...d, faixas } : d)));
  };

  const grade = diasDaGradeDoMes(mes, true);
  const linhas = juntos
    ? dias.length > 0
      ? [
          {
            nome: dias.length === 1 ? "Horário do evento" : `Horário dos ${dias.length} dias`,
            dias,
            faixas: atual[0]!.faixas,
          },
        ]
      : []
    : atual.map((d) => ({ nome: NO_TITULO.format(emUtc(d.dia)), dias: [d.dia], faixas: d.faixas }));

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="p-3">
        <div className="flex items-center px-1 pb-1">
          <p className="flex-1 text-base font-semibold first-letter:uppercase">
            {MES.format(emUtc(mes))}
          </p>
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => setMes((m) => somarMeses(m, -1))}
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary"
          >
            <CaretLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setMes((m) => somarMeses(m, 1))}
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary"
          >
            <CaretRight size={18} aria-hidden />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-sm text-muted-foreground" aria-hidden>
          {grade.slice(0, 7).map((d) => (
            <span key={d} className="py-1">
              {SEMANA[emUtc(d).getUTCDay()]}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1" role="group" aria-label="Dias do evento">
          {grade.map((d) => {
            const escolhido = dias.includes(d);
            const doMes = d.slice(0, 7) === mes.slice(0, 7);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={escolhido}
                aria-label={POR_EXTENSO.format(emUtc(d))}
                disabled={d < hoje && !escolhido}
                onClick={() => alternar(d)}
                className={cn(
                  "mx-auto grid h-11 w-full max-w-11 place-items-center rounded-full text-sm transition-colors",
                  escolhido
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "font-medium hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40",
                  d === hoje && !escolhido && "ring-1 ring-primary/50",
                  !doMes && !escolhido && "text-muted-foreground opacity-60",
                )}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
      </div>
      {linhas.length === 0 ? (
        <p role="alert" className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
          Toque nos dias em que o evento acontece.
        </p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {linhas.map(({ nome, dias: alvo, faixas }) => {
            const pausa =
              faixas.length === 1
                ? comPausa({ start: faixas[0]!.inicio, end: faixas[0]!.fim })
                : null;
            const trocar = (i: number, parte: Partial<Faixa>) =>
              mudarHorario(
                alvo,
                faixas.map((f, j) => (j === i ? { ...f, ...parte } : f)),
              );
            return (
              <li key={nome} className="grid gap-2 px-4 py-3">
                <span className="text-sm font-semibold first-letter:uppercase">{nome}</span>
                {faixas.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <SeletorDeHora
                      rotulo={`${nome}, começa`}
                      valor={f.inicio}
                      className="h-11 min-w-0 flex-1"
                      aoMudar={(inicio) => trocar(i, { inicio })}
                    />
                    até
                    <SeletorDeHora
                      rotulo={`${nome}, termina`}
                      valor={f.fim}
                      className="h-11 min-w-0 flex-1"
                      aoMudar={(fim) => trocar(i, { fim })}
                    />
                    {faixas.length > 1 ? (
                      <button
                        type="button"
                        aria-label="Tirar este período"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-secondary"
                        onClick={() =>
                          mudarHorario(
                            alvo,
                            faixas.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <X size={16} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                ))}
                {pausa ? (
                  <button
                    type="button"
                    className="min-h-11 w-fit text-sm font-medium text-primary"
                    onClick={() =>
                      mudarHorario(
                        alvo,
                        pausa.map((p) => ({ inicio: p.start, fim: p.end })),
                      )
                    }
                  >
                    Adicionar pausa para o almoço
                  </button>
                ) : null}
                {comErro(faixas) ? (
                  <p role="alert" className="text-sm text-error-fg">
                    Confira os horários: o fim vem depois do começo, e um período não entra no
                    outro.
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {dias.length > 1 ? (
        <button
          type="button"
          className="min-h-11 w-full border-t border-border px-4 text-left text-sm font-medium text-primary hover:bg-secondary/50"
          onClick={() => {
            // Juntar de novo usa um horário só: o do primeiro dia.
            if (!juntos) mudarHorario(dias, atual[0]!.faixas);
            setJuntos((j) => !j);
          }}
        >
          {juntos ? "Horário diferente em cada dia" : "Mesmo horário em todos os dias"}
        </button>
      ) : null}
    </div>
  );
}
