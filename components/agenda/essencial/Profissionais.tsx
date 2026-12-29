"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resumoDaJornada } from "@/lib/agenda/editor-de-jornada";
import { diaComErro, horariosDaSemana, semanaParaEditar } from "@/lib/agenda/semana-de-trabalho";
import { apiClient } from "@/lib/api/client";
import { PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CAMPO, CARTAO, useAtualizarAgenda, useProfissionais, type Profissional } from "./dados";
import { EditorDaSemana } from "./EditorDaSemana";
import { Estado, Pilula, Rotulo, Topo } from "./Partes";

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
              <CartaoDoProfissional profissional={p} aoClicar={() => setEditando(p.user_id)} />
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

export function CartaoDoProfissional({
  profissional: p,
  atende,
  aoClicar,
}: {
  profissional: Profissional;
  /** Os nomes do que atende (plano Completo). */
  atende?: string[];
  aoClicar: () => void;
}) {
  const semHorario = p.horarios.length === 0;
  return (
    <button
      type="button"
      data-testid={`profissional-${p.user_id}`}
      onClick={aoClicar}
      className={cn(
        CARTAO,
        "flex h-full w-full items-start gap-3 text-left hover:bg-secondary/50",
        semHorario && "border-warning/50",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 truncate text-base font-semibold">
            {p.nome ?? "Pessoa da equipe"}
          </span>
          {atende && !p.sem_acesso ? null : (
            <Badge variant="neutral" className="rounded-full">
              {p.sem_acesso ? "Só na agenda" : "Entra no sistema"}
            </Badge>
          )}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {semHorario
            ? "Sem horário: não dá para marcar com esta pessoa"
            : resumoDaJornada(horariosDaSemana(semanaParaEditar(p.horarios)), (x) => x).map(
                (linha) => (
                  <span key={linha} className="block">
                    {linha}
                  </span>
                ),
              )}
        </span>
        {atende ? (
          <span className="mt-1 block text-sm">
            {atende.length > 0 ? atende.join(", ") : "Nenhum tipo de agendamento escolhido"}
          </span>
        ) : null}
      </span>
      <PencilSimple size={18} aria-hidden className="mt-1 shrink-0 text-primary" />
    </button>
  );
}

export const CAIXA =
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

/** Os tipos de agendamento de quem atende (plano Completo); no Essencial isso mora no serviço. */
export interface TiposDoAtendente {
  lista: Array<{ id: string; nome: string }>;
  /** Os que ele já atende. */
  antes: string[];
  /** Grava só o que mudou. */
  salvar: (userId: string, atende: string[]) => Promise<void>;
}

export function EditarProfissional({
  profissional: p,
  horarios = p.horarios,
  tipos,
  aoFechar,
}: {
  profissional: Profissional;
  /** Por onde começar; sem isto, o que está gravado. */
  horarios?: Profissional["horarios"];
  tipos?: TiposDoAtendente;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [nome, setNome] = React.useState(p.nome ?? "");
  const [semana, setSemana] = React.useState(() => semanaParaEditar(horarios));
  const [atende, setAtende] = React.useState<string[]>(tipos?.antes ?? []);
  const [removendo, setRemovendo] = React.useState(false);
  const erro = diaComErro(semana);
  const podeRemover = p.sem_acesso || (tipos !== undefined && p.horarios.length > 0);
  const nomeValido = !p.sem_acesso || nome.trim().length >= 2;

  const salvar = useMutation({
    mutationFn: async () => {
      if (p.sem_acesso && nome.trim() !== p.nome)
        await apiClient.patch(`/api/v1/agenda/profissionais/${p.user_id}`, { nome: nome.trim() });
      await apiClient.patch(`/api/v1/attendants/availability/${p.user_id}`, {
        schedule: { timezone: p.fuso, windows: horariosDaSemana(semana) },
      });
      await tipos?.salvar(p.user_id, atende);
    },
    onSuccess: () => {
      toast.success(tipos ? "Atendente salvo." : "Horários salvos.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });
  const remover = useMutation({
    mutationFn: async () => {
      if (p.sem_acesso) {
        await apiClient.delete(`/api/v1/agenda/profissionais/${p.user_id}`);
        return;
      }
      // Quem entra no sistema continua na equipe: só deixa de atender na agenda.
      await tipos?.salvar(p.user_id, []);
      await apiClient.patch(`/api/v1/attendants/availability/${p.user_id}`, {
        schedule: { timezone: p.fuso, windows: [] },
      });
    },
    onSuccess: () => {
      toast.success("Removido da agenda. O histórico continua guardado.");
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
          <EditorDaSemana semana={semana} aoMudar={setSemana} />
          {tipos ? (
            <Rotulo titulo="O que atende">
              {tipos.lista.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  Nenhum tipo de agendamento ainda. Crie no próximo passo.
                </span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tipos.lista.map((tipo) => (
                    <Pilula
                      key={tipo.id}
                      ligada={atende.includes(tipo.id)}
                      aoClicar={() =>
                        setAtende((q) =>
                          q.includes(tipo.id) ? q.filter((x) => x !== tipo.id) : [...q, tipo.id],
                        )
                      }
                    >
                      {tipo.nome}
                    </Pilula>
                  ))}
                </div>
              )}
            </Rotulo>
          ) : null}
          {removendo ? (
            <div className="rounded-2xl border border-error/40 bg-error-bg p-3 text-sm">
              Remover {p.nome ?? "esta pessoa"} da agenda? O que já foi atendido continua no
              histórico{p.sem_acesso ? "" : ", e o acesso ao sistema não muda"}.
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
            {podeRemover && !removendo ? (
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
