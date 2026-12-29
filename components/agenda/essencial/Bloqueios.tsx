"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { datasSemanais, TETO_DA_REPETICAO } from "@/components/agenda/DiasBloqueados";
import { CampoDeData } from "@/components/motor/CalendarioDePeriodo";
import { SeletorDeHora } from "@/components/motor/SeletorDeHora";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CAMPO, CARTAO, useAtualizarAgenda, useBloqueios, useProfissionais } from "./dados";
import { Estado, Pilula, Rotulo, Topo } from "./Partes";

const TODOS = "todos";
const emMinutos = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dataPorExtenso = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });

/** `completo`: também abre um dia extra e repete toda semana. */
export function Bloqueios({ completo = false }: { completo?: boolean }) {
  const consulta = useBloqueios();
  const profissionais = useProfissionais();
  const atualizar = useAtualizarAgenda();
  const [aberto, setAberto] = React.useState(false);
  const lista = consulta.data ?? [];
  const nomeDe = (id: string) =>
    profissionais.data?.find((p) => p.user_id === id)?.nome ?? "Pessoa da equipe";
  const remover = useMutation({
    mutationFn: (id: string) => apiClient.delete("/api/v1/agenda/excecoes", { id }),
    onSuccess: () => {
      toast.success("Horário liberado.");
      atualizar();
    },
    onError: showApiError,
  });

  return (
    <div className="grid gap-3">
      <Topo
        texto={
          completo
            ? "Feche um feriado ou uma folga, ou abra um dia extra."
            : "Folga, feriado ou um compromisso fora: ninguém consegue marcar nesse horário."
        }
        botao={completo ? "Adicionar dia" : "Bloquear horário"}
        aoClicar={() => setAberto(true)}
      />
      <Estado
        carregando={consulta.isPending}
        erro={consulta.isError}
        aoTentar={() => void consulta.refetch()}
        vazio={
          lista.length === 0
            ? completo
              ? "Nenhum dia diferente de hoje em diante."
              : "Nenhum bloqueio de hoje em diante."
            : null
        }
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {lista.map((b) => (
            <li key={b.id} className={cn(CARTAO, "flex items-start gap-3")}>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block text-base font-semibold first-letter:uppercase">
                  {dataPorExtenso(b.exception_date)}
                </span>
                <span className="block text-muted-foreground">
                  {b.start_minute === 0 && b.end_minute === 1440
                    ? "O dia todo"
                    : `${hhmm(b.start_minute)} às ${hhmm(b.end_minute)}`}
                  {b.is_unavailable ? (completo ? " · fechado" : "") : " · dia extra, aberto"}
                </span>
                <span className="block text-muted-foreground">
                  {nomeDe(b.user_id)}
                  {b.reason ? ` · ${b.reason}` : ""}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Remover o bloqueio de ${dataPorExtenso(b.exception_date)}`}
                disabled={remover.isPending}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-error-fg hover:bg-error-bg"
                onClick={() => remover.mutate(b.id)}
              >
                <Trash size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Estado>
      {aberto && profissionais.data ? (
        <NovoBloqueio
          completo={completo}
          profissionais={profissionais.data.map((p) => ({
            id: p.user_id,
            rotulo: p.nome ?? "Pessoa da equipe",
          }))}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </div>
  );
}

function NovoBloqueio({
  completo,
  profissionais,
  aoFechar,
}: {
  completo: boolean;
  profissionais: Array<{ id: string; rotulo: string }>;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [quem, setQuem] = React.useState(profissionais.length === 1 ? profissionais[0]!.id : TODOS);
  const [dia, setDia] = React.useState("");
  const [diaTodo, setDiaTodo] = React.useState(true);
  const [abrir, setAbrir] = React.useState(false);
  const [repetirAte, setRepetirAte] = React.useState("");
  const [de, setDe] = React.useState("12:00");
  const [ate, setAte] = React.useState("13:00");
  const [motivo, setMotivo] = React.useState("");
  const invertido = !diaTodo && emMinutos(ate) <= emMinutos(de);

  const salvar = useMutation({
    mutationFn: async () => {
      let marcados = 0;
      let novos = 0;
      const pessoas = quem === TODOS ? profissionais.map((p) => p.id) : [quem];
      const dias = repetirAte ? datasSemanais(dia, repetirAte, TETO_DA_REPETICAO) : [dia];
      for (const [id, data] of pessoas.flatMap((p) => dias.map((d) => [p, d] as const))) {
        try {
          const r = await apiClient.post<{ data: { ja_marcados: number } }>(
            "/api/v1/agenda/excecoes",
            {
              user_id: id,
              exception_date: data,
              is_unavailable: !abrir,
              start_minute: diaTodo ? 0 : emMinutos(de),
              end_minute: diaTodo ? 1440 : emMinutos(ate),
              ...(motivo.trim() ? { reason: motivo.trim() } : {}),
            },
          );
          novos += 1;
          marcados += r.data.ja_marcados;
        } catch (e) {
          // Bloqueando todo mundo, quem já estava bloqueado não impede os outros.
          if (pessoas.length * dias.length > 1 && e instanceof ApiError && e.status === 409)
            continue;
          throw e;
        }
      }
      return { marcados, novos };
    },
    onSuccess: ({ marcados, novos }) => {
      if (novos === 0) toast.message("Isto já estava registrado.");
      else if (marcados > 0)
        toast.warning(
          `Bloqueado. Atenção: ${marcados} horário(s) já marcado(s) nesse período continuam na agenda.`,
          { duration: 10_000 },
        );
      else toast.success(abrir ? "Dia extra aberto." : "Horário bloqueado.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto rounded-3xl p-5 sm:rounded-3xl sm:p-6">
        <DialogTitle>{completo ? "Dia diferente da rotina" : "Bloquear horário"}</DialogTitle>
        <DialogDescription className="text-sm">
          O que já estava marcado continua marcado.
        </DialogDescription>
        <div className="grid gap-4">
          {completo ? (
            <div className="flex flex-wrap gap-2">
              <Pilula ligada={!abrir} aoClicar={() => setAbrir(false)}>
                Fechar
              </Pilula>
              <Pilula
                ligada={abrir}
                aoClicar={() => {
                  setAbrir(true);
                  // Abrir o dia inteiro ofereceria horário de madrugada.
                  setDiaTodo(false);
                  setDe("09:00");
                  setAte("18:00");
                }}
              >
                Abrir um dia extra
              </Pilula>
            </div>
          ) : null}
          <Rotulo titulo="De quem">
            <SeletorEmPopup
              rotulo="De quem é o bloqueio"
              className="min-h-11 text-base"
              valor={quem}
              opcoes={
                profissionais.length > 1
                  ? [
                      { id: TODOS, rotulo: completo ? "Todos" : "Todos os profissionais" },
                      ...profissionais,
                    ]
                  : profissionais
              }
              aoEscolher={setQuem}
            />
          </Rotulo>
          <Rotulo titulo="Dia">
            <CampoDeData rotulo="Dia do bloqueio" valor={dia} aoMudar={setDia} />
          </Rotulo>
          <div className={cn("flex gap-2", abrir && "hidden")}>
            <Pilula ligada={diaTodo} aoClicar={() => setDiaTodo(true)}>
              O dia todo
            </Pilula>
            <Pilula ligada={!diaTodo} aoClicar={() => setDiaTodo(false)}>
              Só um horário
            </Pilula>
          </div>
          {diaTodo ? null : (
            <div className="flex items-center gap-2 text-sm">
              <SeletorDeHora rotulo="Começa" valor={de} aoMudar={setDe} className="h-11 flex-1" />
              até
              <SeletorDeHora
                rotulo="Termina"
                valor={ate}
                aoMudar={setAte}
                className="h-11 flex-1"
              />
            </div>
          )}
          {invertido ? (
            <p role="alert" className="text-sm text-error-fg">
              O fim precisa vir depois do começo.
            </p>
          ) : null}
          {completo ? (
            <Rotulo titulo="Repetir toda semana até (opcional)">
              <CampoDeData
                rotulo="Repetir toda semana até"
                min={dia || undefined}
                valor={repetirAte}
                aoMudar={setRepetirAte}
              />
            </Rotulo>
          ) : null}
          <Rotulo titulo="Motivo (opcional)">
            <input
              aria-label="Motivo do bloqueio"
              className={CAMPO}
              maxLength={200}
              placeholder="Ex.: feriado"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </Rotulo>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="h-11 rounded-full px-6"
              disabled={!dia || invertido || salvar.isPending}
              onClick={() => salvar.mutate()}
            >
              {salvar.isPending ? "Salvando…" : completo ? "Salvar" : "Bloquear"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
