"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { ConvidarAtendente } from "@/app/app/agenda/_components/ConvidarAtendente";
import { atendentesComAPessoa } from "@/components/agenda/equipe-hooks";
import {
  CAMPO,
  CARTAO,
  useAtualizarAgenda,
  type Profissional,
} from "@/components/agenda/essencial/dados";
import { Estado, Pilula, Rotulo, Topo } from "@/components/agenda/essencial/Partes";
import {
  CAIXA,
  CartaoDoProfissional,
  EditarProfissional,
} from "@/components/agenda/essencial/Profissionais";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import type { ScheduleWindow } from "@/lib/schemas/routing";
import { cn } from "@/lib/utils";

import { nomeDe, useConfiguracaoDaAgenda } from "./dados";

/** O ponto de partida de quem ainda não tem horário: segunda a sexta, 9h às 18h. */
const SEMANA_INICIAL: ScheduleWindow[] = [1, 2, 3, 4, 5].map((dow) => ({
  dow,
  start: "09:00",
  end: "18:00",
}));

/** Quem atende, em quais dias e horários, e o quê. */
export function Atendentes({
  podeConvidar,
  noGuia = false,
}: {
  podeConvidar: boolean;
  noGuia?: boolean;
}) {
  const c = useConfiguracaoDaAgenda();
  const [adicionando, setAdicionando] = React.useState(false);
  const [editando, setEditando] = React.useState<string | null>(null);
  const aberto = c.equipe.find((p) => p.user_id === editando) ?? null;

  const salvarTipos = async (userId: string, atende: string[]) => {
    for (const tipo of c.ativos) {
      const lista = atendentesComAPessoa(c.matriz, tipo.id, userId, atende.includes(tipo.id));
      if (lista)
        await apiClient.put("/api/v1/agenda/atendentes-do-tipo", {
          event_type_id: tipo.id,
          atendentes: lista,
        });
    }
  };

  return (
    <div className="grid gap-3" data-testid="configurar-atendentes">
      <Topo
        texto={noGuia ? undefined : "Quem atende, em quais dias e em quais horários."}
        botao="Adicionar atendente"
        aoClicar={() => setAdicionando(true)}
      />
      <Estado
        carregando={c.carregando}
        erro={c.erro}
        aoTentar={c.tentarDeNovo}
        vazio={
          c.atendentes.length === 0
            ? "Ninguém atende ainda. Adicione o primeiro atendente e os horários dele."
            : null
        }
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {c.atendentes.map((p) => (
            <li key={p.user_id}>
              <CartaoDoProfissional
                profissional={p}
                atende={c.tiposDe(p.user_id).map((t) => t.name)}
                aoClicar={() => setEditando(p.user_id)}
              />
            </li>
          ))}
        </ul>
      </Estado>
      {adicionando ? (
        <AdicionarAtendente
          daEquipe={c.equipe.filter((p) => !c.atendentes.includes(p))}
          podeConvidar={podeConvidar}
          aoFechar={() => setAdicionando(false)}
          aoEscolher={(id) => {
            setAdicionando(false);
            setEditando(id);
          }}
        />
      ) : null}
      {aberto && !c.carregando ? (
        <EditarProfissional
          key={aberto.user_id}
          profissional={aberto}
          horarios={aberto.horarios.length > 0 ? aberto.horarios : SEMANA_INICIAL}
          tipos={{
            lista: c.ativos.map((t) => ({ id: t.id, nome: t.name })),
            antes: c.tiposDe(aberto.user_id).map((t) => t.id),
            salvar: salvarTipos,
          }}
          aoFechar={() => setEditando(null)}
        />
      ) : null}
    </div>
  );
}

function AdicionarAtendente({
  daEquipe,
  podeConvidar,
  aoFechar,
  aoEscolher,
}: {
  daEquipe: Profissional[];
  podeConvidar: boolean;
  aoFechar: () => void;
  aoEscolher: (id: string) => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [nome, setNome] = React.useState("");
  const criar = useMutation({
    mutationFn: () =>
      apiClient.post<{ data: { user_id: string } }>("/api/v1/agenda/profissionais", {
        nome: nome.trim(),
      }),
    onSuccess: (r) => {
      toast.success("Atendente adicionado. Confira os horários.");
      atualizar();
      aoEscolher(r.data.user_id);
    },
    onError: showApiError,
  });
  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className={cn(CAIXA, "max-w-md")}>
        <DialogTitle>Adicionar atendente</DialogTitle>
        <DialogDescription className="text-sm">
          Em seguida você escolhe os dias e os horários.
        </DialogDescription>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {daEquipe.length > 0 ? (
            <div className={CARTAO}>
              <Rotulo titulo="Alguém que já está na equipe">
                <div className="flex flex-wrap gap-2">
                  {daEquipe.map((p) => (
                    <Pilula key={p.user_id} ligada={false} aoClicar={() => aoEscolher(p.user_id)}>
                      {nomeDe(p)}
                    </Pilula>
                  ))}
                </div>
              </Rotulo>
            </div>
          ) : null}
          <form
            className={cn(CARTAO, "grid gap-3")}
            onSubmit={(e) => {
              e.preventDefault();
              if (nome.trim().length >= 2 && !criar.isPending) criar.mutate();
            }}
          >
            <Rotulo titulo="Alguém novo, só na agenda">
              <input
                aria-label="Nome do atendente"
                className={CAMPO}
                value={nome}
                maxLength={80}
                placeholder="Nome"
                onChange={(e) => setNome(e.target.value)}
              />
            </Rotulo>
            <span className="text-sm text-muted-foreground">
              Não precisa de e-mail nem senha: não entra no sistema.
            </span>
            <Button
              type="submit"
              className="h-11 rounded-full"
              disabled={nome.trim().length < 2 || criar.isPending}
            >
              {criar.isPending ? "Adicionando…" : "Adicionar"}
            </Button>
          </form>
          {podeConvidar ? (
            <div className={cn(CARTAO, "grid gap-3")}>
              <Rotulo titulo="Alguém novo, que vai entrar no sistema">
                <ConvidarAtendente />
              </Rotulo>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
