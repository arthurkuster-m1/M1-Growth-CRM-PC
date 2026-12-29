"use client";

import * as React from "react";

import { CARTAO } from "@/components/agenda/essencial/dados";
import { CAIXA } from "@/components/agenda/essencial/Profissionais";
import { QUALQUER_ATENDENTE } from "@/components/agenda/equipe-hooks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useHorariosLivres } from "@/hooks/agenda/useHorariosLivres";
import { PASSOS_DA_AGENDA, type PassoDaAgenda } from "@/lib/agenda/situacao-da-agenda";
import { CheckCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { Atendentes } from "./Atendentes";
import { useConfiguracaoDaAgenda } from "./dados";
import { GoogleDaAgenda, type ConexaoComGoogle } from "./GoogleDaAgenda";
import { O_QUE_FALTA, TiposDeAgendamento } from "./TiposDeAgendamento";

const TEXTO: Record<PassoDaAgenda, { titulo: string; porque: string }> = {
  atendentes: {
    titulo: "Quem atende?",
    porque: "Os horários livres saem dos dias e horários de cada atendente.",
  },
  tipos: {
    titulo: "O que dá para marcar?",
    porque: "Cada tipo tem a duração, quem atende e, se quiser, horários só dele.",
  },
  google: {
    titulo: "Quer ligar o Google Agenda?",
    porque: "É opcional: a agenda funciona sem ele. Evita marcar em cima do que já está no Google.",
  },
};

const DIAS = 14;

/** A configuração da Agenda, um passo por vez. Abre no que falta. */
export function GuiaDaAgenda({
  google,
  podeConvidar,
  fuso,
  aoFechar,
}: {
  /** Sem isto, o plano não inclui o Google e o passo não aparece. */
  google: ConexaoComGoogle | null;
  podeConvidar: boolean;
  fuso: string;
  aoFechar: () => void;
}) {
  const c = useConfiguracaoDaAgenda();
  const passos = PASSOS_DA_AGENDA.filter((p) => p !== "google" || google !== null);
  const [escolhido, setEscolhido] = React.useState<number | null>(null);
  // Abre no que falta, uma vez só: resolver o passo não pode pular a tela sozinho.
  if (escolhido === null && !c.carregando)
    setEscolhido(
      // Tipo ligado a quem não tem horário se resolve no passo dos atendentes.
      c.falta === "tipos" && c.ativos.every((t) => c.situacao(t) !== "sem-horario")
        ? passos.indexOf("tipos")
        : 0,
    );
  const indice = escolhido ?? 0;
  const passo = passos[indice];
  const travado =
    (passo === "atendentes" && c.falta === "atendentes") || (passo === "tipos" && c.falta !== null);

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent
        className={cn(CAIXA, "flex h-[92dvh] max-w-3xl flex-col gap-4 overflow-hidden")}
        data-testid="guia-da-agenda"
      >
        <div className="grid gap-2 pr-8">
          <p className="text-sm font-medium text-muted-foreground">
            {passo ? `Passo ${indice + 1} de ${passos.length}` : "Tudo certo"}
          </p>
          <div className="flex gap-1.5" aria-hidden>
            {passos.map((p, i) => (
              <span
                key={p}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  i <= indice ? "bg-primary" : "bg-secondary",
                )}
              />
            ))}
          </div>
          <DialogTitle className="text-xl">
            {passo ? TEXTO[passo].titulo : "Sua agenda está pronta"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {passo ? TEXTO[passo].porque : "Estes são os próximos horários livres de cada tipo."}
          </DialogDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {passo === "atendentes" ? <Atendentes noGuia podeConvidar={podeConvidar} /> : null}
          {passo === "tipos" ? <TiposDeAgendamento noGuia /> : null}
          {passo === "google" && google ? <GoogleDaAgenda google={google} /> : null}
          {passo ? null : (
            <ul className="grid gap-3" data-testid="proximos-horarios">
              {c.ativos.map((t) => {
                const situacao = c.situacao(t);
                return (
                  <ProximosHorarios
                    key={t.id}
                    tipoId={t.id}
                    nome={t.name}
                    fuso={fuso}
                    falta={situacao === "pronto" ? null : O_QUE_FALTA[situacao]}
                  />
                );
              })}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            className="h-11 rounded-full"
            onClick={() => (indice === 0 ? aoFechar() : setEscolhido(indice - 1))}
          >
            {indice === 0 ? "Agora não" : "Voltar"}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-full px-6"
            data-testid="guia-continuar"
            disabled={travado || c.carregando}
            onClick={() => (passo ? setEscolhido(indice + 1) : aoFechar())}
          >
            {!passo
              ? "Ir para a agenda"
              : passo === "google" && !google?.contaConectada
                ? "Pular por enquanto"
                : "Continuar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A prova de que funcionou: os três primeiros horários que a agenda oferece de verdade. */
function ProximosHorarios({
  tipoId,
  nome,
  fuso,
  falta,
}: {
  tipoId: string;
  nome: string;
  fuso: string;
  falta: string | null;
}) {
  const [{ de, ate }] = React.useState(() => {
    const agora = Date.now();
    return {
      de: new Date(agora).toISOString(),
      ate: new Date(agora + DIAS * 86_400_000).toISOString(),
    };
  });
  const consulta = useHorariosLivres({
    event_type_id: tipoId,
    owner_user_id: QUALQUER_ATENDENTE,
    de,
    ate,
  });
  const primeiros = consulta.data?.slots.slice(0, 3) ?? [];
  const quando = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  });
  return (
    <li className={cn(CARTAO, "flex items-start gap-3")}>
      <CheckCircle
        size={22}
        weight="fill"
        aria-hidden
        className={cn("mt-0.5 shrink-0", primeiros.length > 0 ? "text-success" : "text-muted")}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{nome}</span>
        <span className="block text-sm text-muted-foreground">
          {consulta.isPending
            ? "Procurando…"
            : consulta.isError
              ? "Não foi possível conferir agora."
              : primeiros.length === 0
                ? (falta ?? `Nenhum horário livre nos próximos ${DIAS} dias.`)
                : primeiros.map((s) => quando.format(new Date(s.inicio))).join(" · ")}
        </span>
      </span>
    </li>
  );
}
