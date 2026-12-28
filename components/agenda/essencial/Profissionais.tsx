"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { SeletorDeHora } from "@/components/motor/SeletorDeHora";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { resumoDaJornada } from "@/lib/agenda/editor-de-jornada";
import {
  comPausa,
  diaComErro,
  horariosDaSemana,
  NOME_DO_DIA,
  semanaParaEditar,
  type DiaDeTrabalho,
} from "@/lib/agenda/semana-de-trabalho";
import { apiClient } from "@/lib/api/client";
import { PencilSimple, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CAMPO, CARTAO, useAtualizarAgenda, useProfissionais, type Profissional } from "./dados";
import { Estado, Rotulo, Topo } from "./Partes";

export function Profissionais() {
  const consulta = useProfissionais();
  const [adicionando, setAdicionando] = React.useState(false);
  const [editando, setEditando] = React.useState<string | null>(null);
  const lista = consulta.data ?? [];
  const aberto = lista.find((p) => p.user_id === editando) ?? null;

  return (
    <div className="grid gap-3">
      <Topo
        texto="Quem atende e em quais dias e horários. Não precisa ter e-mail nem senha."
        botao="Novo profissional"
        aoClicar={() => setAdicionando(true)}
      />
      <Estado
        carregando={consulta.isPending}
        erro={consulta.isError}
        aoTentar={() => void consulta.refetch()}
        vazio={lista.length === 0 ? "Nenhum profissional ainda." : null}
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {lista.map((p) => (
            <li key={p.user_id}>
              <button
                type="button"
                data-testid={`profissional-${p.user_id}`}
                onClick={() => setEditando(p.user_id)}
                className={cn(
                  CARTAO,
                  "flex w-full items-start gap-3 text-left hover:bg-secondary/50",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 truncate text-base font-semibold">
                      {p.nome ?? "Pessoa da equipe"}
                    </span>
                    <Badge variant="neutral" className="rounded-full">
                      {p.sem_acesso ? "Só na agenda" : "Entra no sistema"}
                    </Badge>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {p.horarios.length === 0
                      ? "Sem horário: não dá para marcar com esta pessoa"
                      : resumoDaJornada(
                          horariosDaSemana(semanaParaEditar(p.horarios)),
                          (x) => x,
                        ).map((linha) => (
                          <span key={linha} className="block">
                            {linha}
                          </span>
                        ))}
                  </span>
                </span>
                <PencilSimple size={18} aria-hidden className="mt-1 shrink-0 text-primary" />
              </button>
            </li>
          ))}
        </ul>
      </Estado>
      {adicionando ? (
        <NovoProfissional
          aoFechar={() => setAdicionando(false)}
          aoCriar={(id) => {
            setAdicionando(false);
            setEditando(id);
          }}
        />
      ) : null}
      {aberto ? (
        <EditarProfissional
          key={aberto.user_id}
          profissional={aberto}
          aoFechar={() => setEditando(null)}
        />
      ) : null}
    </div>
  );
}

const CAIXA =
  "max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-xl overflow-y-auto rounded-3xl p-5 sm:rounded-3xl sm:p-6";

function NovoProfissional({
  aoFechar,
  aoCriar,
}: {
  aoFechar: () => void;
  aoCriar: (id: string) => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [nome, setNome] = React.useState("");
  const criar = useMutation({
    mutationFn: () =>
      apiClient.post<{ data: { user_id: string } }>("/api/v1/agenda/profissionais", {
        nome: nome.trim(),
      }),
    onSuccess: (r) => {
      toast.success("Profissional adicionado. Confira os horários.");
      atualizar();
      aoCriar(r.data.user_id);
    },
    onError: showApiError,
  });
  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className={cn(CAIXA, "max-w-md")}>
        <DialogTitle>Novo profissional</DialogTitle>
        <DialogDescription className="text-sm">
          Aparece só na agenda. Para alguém entrar no sistema, convide pela tela Equipe.
        </DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (nome.trim().length >= 2 && !criar.isPending) criar.mutate();
          }}
        >
          <Rotulo titulo="Nome">
            <input
              autoFocus
              aria-label="Nome do profissional"
              className={CAMPO}
              value={nome}
              maxLength={80}
              onChange={(e) => setNome(e.target.value)}
            />
          </Rotulo>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-11 rounded-full px-6"
              disabled={nome.trim().length < 2 || criar.isPending}
            >
              {criar.isPending ? "Adicionando…" : "Adicionar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditarProfissional({
  profissional: p,
  aoFechar,
}: {
  profissional: Profissional;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [nome, setNome] = React.useState(p.nome ?? "");
  const [semana, setSemana] = React.useState(() => semanaParaEditar(p.horarios));
  const [removendo, setRemovendo] = React.useState(false);
  const erro = diaComErro(semana);
  const nomeValido = !p.sem_acesso || nome.trim().length >= 2;

  const mudarDia = (dow: number, faixas: DiaDeTrabalho["faixas"]) =>
    setSemana((s) => s.map((d) => (d.dow === dow ? { ...d, faixas } : d)));
  const modelo = semana.find((d) => d.faixas.length > 0);

  const salvar = useMutation({
    mutationFn: async () => {
      if (p.sem_acesso && nome.trim() !== p.nome)
        await apiClient.patch(`/api/v1/agenda/profissionais/${p.user_id}`, { nome: nome.trim() });
      await apiClient.patch(`/api/v1/attendants/availability/${p.user_id}`, {
        schedule: { timezone: p.fuso, windows: horariosDaSemana(semana) },
      });
    },
    onSuccess: () => {
      toast.success("Horários salvos.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });
  const remover = useMutation({
    mutationFn: () => apiClient.delete(`/api/v1/agenda/profissionais/${p.user_id}`),
    onSuccess: () => {
      toast.success("Profissional removido. O histórico dele continua guardado.");
      atualizar();
      aoFechar();
    },
    onError: showApiError,
  });

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className={CAIXA}>
        <DialogTitle>{p.nome ?? "Pessoa da equipe"}</DialogTitle>
        <DialogDescription className="text-sm">
          Os dias e horários em que dá para marcar.
        </DialogDescription>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          {p.sem_acesso ? (
            <Rotulo titulo="Nome">
              <input
                aria-label="Nome do profissional"
                className={CAMPO}
                value={nome}
                maxLength={80}
                onChange={(e) => setNome(e.target.value)}
              />
            </Rotulo>
          ) : null}
          <ul className="grid gap-2">
            {semana.map((d) => {
              const unica = d.faixas.length === 1 ? comPausa(d.faixas[0]!) : null;
              return (
                <li key={d.dow} className="rounded-2xl border border-border p-3">
                  <label className="flex min-h-11 items-center justify-between gap-3">
                    <span className="text-sm font-semibold">{NOME_DO_DIA[d.dow]}</span>
                    <span className="flex items-center gap-3 text-sm text-muted-foreground">
                      {d.faixas.length === 0 ? "Folga" : null}
                      <Switch
                        aria-label={`Atende ${NOME_DO_DIA[d.dow]}`}
                        checked={d.faixas.length > 0}
                        onCheckedChange={(liga) =>
                          mudarDia(
                            d.dow,
                            liga ? (modelo?.faixas ?? [{ start: "09:00", end: "18:00" }]) : [],
                          )
                        }
                      />
                    </span>
                  </label>
                  {d.faixas.map((f, i) => (
                    <div key={i} className="mt-2 flex items-center gap-2 text-sm">
                      <SeletorDeHora
                        rotulo={`${NOME_DO_DIA[d.dow]}, começa`}
                        valor={f.start}
                        className="h-11 min-w-0 flex-1"
                        aoMudar={(start) =>
                          mudarDia(
                            d.dow,
                            d.faixas.map((x, j) => (j === i ? { ...x, start } : x)),
                          )
                        }
                      />
                      até
                      <SeletorDeHora
                        rotulo={`${NOME_DO_DIA[d.dow]}, termina`}
                        valor={f.end}
                        className="h-11 min-w-0 flex-1"
                        aoMudar={(end) =>
                          mudarDia(
                            d.dow,
                            d.faixas.map((x, j) => (j === i ? { ...x, end } : x)),
                          )
                        }
                      />
                      {d.faixas.length > 1 ? (
                        <button
                          type="button"
                          aria-label="Tirar este período"
                          className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-secondary"
                          onClick={() =>
                            mudarDia(
                              d.dow,
                              d.faixas.filter((_, j) => j !== i),
                            )
                          }
                        >
                          <X size={16} aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {unica ? (
                    <button
                      type="button"
                      className="mt-1 min-h-11 text-sm font-medium text-primary"
                      onClick={() => mudarDia(d.dow, unica)}
                    >
                      Adicionar pausa para o almoço
                    </button>
                  ) : null}
                  {erro === d.dow ? (
                    <p role="alert" className="mt-2 text-sm text-error-fg">
                      Confira os horários: o fim vem depois do começo, e um período não entra no
                      outro.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {modelo ? (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 rounded-full whitespace-normal"
              onClick={() =>
                setSemana((s) =>
                  s.map((d) => (d.faixas.length > 0 ? { ...d, faixas: modelo.faixas } : d)),
                )
              }
            >
              Usar o horário de {NOME_DO_DIA[modelo.dow]?.toLowerCase()} em todos os dias ligados
            </Button>
          ) : null}
          {removendo ? (
            <div className="rounded-2xl border border-error/40 bg-error-bg p-3 text-sm">
              Remover {p.nome} da agenda? O que já foi atendido continua no histórico.
              <div className="mt-2 flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 rounded-full"
                  disabled={remover.isPending}
                  onClick={() => remover.mutate()}
                >
                  Sim, remover
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 rounded-full"
                  onClick={() => setRemovendo(false)}
                >
                  Não
                </Button>
              </div>
            </div>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {p.sem_acesso && !removendo ? (
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-full text-error-fg hover:text-error-fg sm:mr-auto"
                onClick={() => setRemovendo(true)}
              >
                Remover
              </Button>
            ) : (
              <span className="sm:mr-auto" />
            )}
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="h-11 rounded-full px-6"
              disabled={erro !== null || !nomeValido || salvar.isPending}
              onClick={() => salvar.mutate()}
            >
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
