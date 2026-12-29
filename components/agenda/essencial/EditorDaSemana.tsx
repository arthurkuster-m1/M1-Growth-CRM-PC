"use client";

import * as React from "react";

import { SeletorDeHora } from "@/components/motor/SeletorDeHora";
import { Switch } from "@/components/ui/switch";
import {
  comPausa,
  diaComErro,
  linhasDaSemana,
  uteisIguais,
  type DiaDeTrabalho,
} from "@/lib/agenda/semana-de-trabalho";
import { X } from "@/lib/ui/icons";

/** Segunda a sexta, sábado e domingo (ou dia a dia): liga, escolhe das–até e, se quiser, uma pausa. */
export function EditorDaSemana({
  semana,
  aoMudar,
  verbo = "Atende",
  diaDesligado = "Folga",
}: {
  semana: DiaDeTrabalho[];
  aoMudar: (semana: DiaDeTrabalho[]) => void;
  /** Para quem usa leitor de tela: "Atende Segunda a sexta". */
  verbo?: string;
  diaDesligado?: string;
}) {
  const [juntos, setJuntos] = React.useState(() => uteisIguais(semana));
  const erro = diaComErro(semana);
  const modelo = semana.find((d) => d.faixas.length > 0)?.faixas ?? [
    { start: "09:00", end: "18:00" },
  ];
  const mudar = (dias: number[], faixas: DiaDeTrabalho["faixas"]) =>
    aoMudar(semana.map((d) => (dias.includes(d.dow) ? { ...d, faixas } : d)));

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <ul className="divide-y divide-border">
        {linhasDaSemana(semana, juntos).map(({ nome, dias, faixas }) => {
          const pausa = faixas.length === 1 ? comPausa(faixas[0]!) : null;
          return (
            <li key={nome} className="grid gap-2 px-4 py-2">
              <label className="flex min-h-11 items-center justify-between gap-3">
                <span className="text-sm font-semibold">{nome}</span>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">
                  {faixas.length === 0 ? diaDesligado : null}
                  <Switch
                    aria-label={`${verbo} ${nome}`}
                    checked={faixas.length > 0}
                    onCheckedChange={(liga) => mudar(dias, liga ? modelo : [])}
                  />
                </span>
              </label>
              {faixas.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <SeletorDeHora
                    rotulo={`${nome}, começa`}
                    valor={f.start}
                    className="h-11 min-w-0 flex-1"
                    aoMudar={(start) =>
                      mudar(
                        dias,
                        faixas.map((x, j) => (j === i ? { ...x, start } : x)),
                      )
                    }
                  />
                  até
                  <SeletorDeHora
                    rotulo={`${nome}, termina`}
                    valor={f.end}
                    className="h-11 min-w-0 flex-1"
                    aoMudar={(end) =>
                      mudar(
                        dias,
                        faixas.map((x, j) => (j === i ? { ...x, end } : x)),
                      )
                    }
                  />
                  {faixas.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Tirar este período"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-secondary"
                      onClick={() =>
                        mudar(
                          dias,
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
                  onClick={() => mudar(dias, pausa)}
                >
                  Adicionar pausa para o almoço
                </button>
              ) : null}
              {erro !== null && dias.includes(erro) ? (
                <p role="alert" className="pb-2 text-sm text-error-fg">
                  Confira os horários: o fim vem depois do começo, e um período não entra no outro.
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="min-h-11 w-full border-t border-border px-4 text-left text-sm font-medium text-primary hover:bg-secondary/50"
        onClick={() => {
          // Juntar de novo usa um horário só: o da segunda, ou o do primeiro dia ligado.
          if (!juntos && !uteisIguais(semana))
            mudar([1, 2, 3, 4, 5], semana[0]!.faixas.length > 0 ? semana[0]!.faixas : modelo);
          setJuntos((j) => !j);
        }}
      >
        {juntos ? "Horário diferente em cada dia" : "Mesmo horário de segunda a sexta"}
      </button>
    </div>
  );
}
