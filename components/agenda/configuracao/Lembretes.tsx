"use client";

import * as React from "react";

import { CAMPO } from "@/components/agenda/essencial/dados";
import { Button } from "@/components/ui/button";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { Switch } from "@/components/ui/switch";
import {
  deMinutos,
  desempacotarLembretes,
  empacotarLembretes,
  minutosLivres,
  paraMinutos,
  TETO_DE_LEMBRETES_EXTRAS,
  type UnidadeDeAntecedencia,
} from "@/lib/agenda/lembretes";
import { Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

type Aviso = { id: number; quantidade: number; unidade: UnidadeDeAntecedencia; texto: string };
export type LembretesDoTipo = { ligado: boolean; avisos: Aviso[] };

const minutosDe = (a: Aviso) => paraMinutos(a.quantidade, a.unidade);

export function lembretesParaEditar(tipo: {
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  reminder_extra_offsets_minutes: number[] | null;
  reminder_body: string | null;
  reminder_bodies: Record<string, string> | null;
}): LembretesDoTipo {
  return {
    ligado: tipo.reminder_enabled,
    avisos: desempacotarLembretes(tipo).map((p, id) => ({
      id,
      ...deMinutos(p.minutes),
      texto: p.body,
    })),
  };
}

/** Desligado, os avisos guardados ficam como estão: religar não pode perder o texto. */
export function camposDosLembretes({ ligado, avisos }: LembretesDoTipo) {
  if (!ligado) return { reminder_enabled: false };
  const e = empacotarLembretes(avisos.map((a) => ({ minutes: minutosDe(a), body: a.texto })));
  return {
    reminder_enabled: true,
    reminder_minutes_before: e.principal,
    reminder_extra_offsets_minutes: e.extras,
    reminder_body: e.corpoPrincipal,
    reminder_bodies: e.corposExtras,
  };
}

export const avisoForaDaFaixa = ({ ligado, avisos }: LembretesDoTipo) =>
  ligado &&
  avisos.some((a) => {
    const m = minutosDe(a);
    return !Number.isInteger(m) || m < 15 || m > 10_080;
  });

/** O aviso por WhatsApp antes do horário: quantos quiser, cada um com o seu texto. */
export function Lembretes({
  valor,
  aoMudar,
}: {
  valor: LembretesDoTipo;
  aoMudar: (v: LembretesDoTipo) => void;
}) {
  const { ligado, avisos } = valor;
  const mudar = (id: number, patch: Partial<Aviso>) =>
    aoMudar({ ligado, avisos: avisos.map((a) => (a.id === id ? { ...a, ...patch } : a)) });

  return (
    <div className="grid gap-3">
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
        Lembrar o cliente pelo WhatsApp
        <Switch
          data-testid="lembrete-ligado"
          checked={ligado}
          onCheckedChange={(v) => aoMudar({ ligado: v, avisos })}
        />
      </label>
      {ligado ? (
        <>
          <ul className="grid gap-3" data-testid="lista-de-lembretes">
            {avisos.map((a, i) => (
              <li key={a.id} className="grid gap-2 rounded-2xl border border-border p-3">
                <div className="flex items-center gap-2 text-sm">
                  <input
                    aria-label="Quanto antes"
                    data-testid={`lembrete-minutos-${i}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    className={cn(CAMPO, "w-20")}
                    value={a.quantidade}
                    onChange={(e) => mudar(a.id, { quantidade: Number(e.target.value) })}
                  />
                  <SeletorEmPopup
                    rotulo="Unidade"
                    className="min-h-11 min-w-28 text-base"
                    valor={a.unidade}
                    opcoes={[
                      { id: "minutos", rotulo: "minutos" },
                      { id: "horas", rotulo: "horas" },
                      { id: "dias", rotulo: "dias" },
                    ]}
                    aoEscolher={(v) => mudar(a.id, { unidade: v as UnidadeDeAntecedencia })}
                  />
                  <span className="flex-1">antes</span>
                  {avisos.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Tirar este lembrete"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-error-fg hover:bg-error-bg"
                      onClick={() =>
                        aoMudar({ ligado, avisos: avisos.filter((x) => x.id !== a.id) })
                      }
                    >
                      <Trash size={18} aria-hidden />
                    </button>
                  ) : null}
                </div>
                <textarea
                  aria-label="Mensagem do lembrete"
                  data-testid={`lembrete-texto-${i}`}
                  rows={3}
                  maxLength={1000}
                  className={cn(CAMPO, "h-auto py-2")}
                  placeholder="Oi {{nome}}! Passando pra lembrar: {{titulo}}, {{dia}} às {{hora}}."
                  value={a.texto}
                  onChange={(e) => mudar(a.id, { texto: e.target.value })}
                />
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Em branco, vai o texto padrão. Você pode usar {"{{nome}}"}, {"{{titulo}}"}, {"{{dia}}"},{" "}
            {"{{hora}}"}, {"{{endereco}}"} e {"{{link}}"} (o link do Meet).
          </p>
          {avisoForaDaFaixa(valor) ? (
            <p role="alert" className="text-sm text-error-fg">
              O lembrete sai de 15 minutos a 7 dias antes.
            </p>
          ) : null}
          {avisos.length < 1 + TETO_DE_LEMBRETES_EXTRAS ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full"
              data-testid="adicionar-lembrete"
              onClick={() =>
                aoMudar({
                  ligado,
                  avisos: [
                    ...avisos,
                    {
                      id: Math.max(-1, ...avisos.map((a) => a.id)) + 1,
                      ...deMinutos(minutosLivres(avisos.map(minutosDe))),
                      texto: "",
                    },
                  ],
                })
              }
            >
              Adicionar outro lembrete
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
