"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { atendentesDoTipoNaMatriz, useMatrizDeAtendentes } from "@/components/agenda/equipe-hooks";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { formatCentsBRL } from "@/lib/money";
import { PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import {
  CAMPO,
  CARTAO,
  useAtualizarAgenda,
  useProfissionais,
  useServicos,
  type Profissional,
  type Servico,
} from "./dados";
import { Estado, Pilula, Rotulo, Topo } from "./Partes";

const DURACOES = [15, 30, 45, 60, 90, 120];

const nomeDe = (p: Profissional) => p.nome ?? "Pessoa da equipe";

export function Servicos() {
  const servicos = useServicos();
  const profissionais = useProfissionais();
  const matriz = useMatrizDeAtendentes();
  const atualizar = useAtualizarAgenda();
  const [aberto, setAberto] = React.useState<Servico | "novo" | null>(null);

  const reativar = useMutation({
    mutationFn: (id: string) => apiClient.post("/api/v1/agenda/tipos/reativar", { id }),
    onSuccess: () => {
      toast.success("Serviço reativado.");
      atualizar();
    },
    onError: showApiError,
  });

  const lista = servicos.data ?? [];
  const ativos = lista.filter((s) => s.is_active);
  const parados = lista.filter((s) => !s.is_active);
  const quemFaz = (id: string) => atendentesDoTipoNaMatriz(matriz.data, id);
  const nomes = (id: string) =>
    (profissionais.data ?? [])
      .filter((p) => quemFaz(id).includes(p.user_id))
      .map(nomeDe)
      .join(", ");

  return (
    <div className="grid gap-3">
      <Topo
        texto="O que o cliente pode marcar: corte, barba, limpeza de pele…"
        botao="Novo serviço"
        aoClicar={() => setAberto("novo")}
      />
      <Estado
        carregando={servicos.isPending}
        erro={servicos.isError}
        aoTentar={() => void servicos.refetch()}
        vazio={ativos.length === 0 ? "Nenhum serviço ainda. Adicione o primeiro." : null}
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {ativos.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                data-testid={`servico-${s.id}`}
                onClick={() => setAberto(s)}
                className={cn(
                  CARTAO,
                  "flex w-full items-start gap-3 text-left hover:bg-secondary/50",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">{s.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {s.duration_minutes} min
                    {s.default_price_cents ? ` · ${formatCentsBRL(s.default_price_cents)}` : ""}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {nomes(s.id) || "Sem profissional escolhido"}
                  </span>
                </span>
                <PencilSimple size={18} aria-hidden className="mt-1 shrink-0 text-primary" />
              </button>
            </li>
          ))}
        </ul>
      </Estado>
      {parados.length > 0 ? (
        <div className={CARTAO}>
          <p className="text-sm font-semibold">Desativados</p>
          <ul className="mt-1 divide-y divide-border">
            {parados.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-1 text-sm">
                <span className="min-w-0 truncate text-muted-foreground">{s.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 rounded-full"
                  disabled={reativar.isPending}
                  onClick={() => reativar.mutate(s.id)}
                >
                  Reativar
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {aberto && profissionais.data && matriz.data ? (
        <FormularioDoServico
          key={aberto === "novo" ? "novo" : aberto.id}
          servico={aberto === "novo" ? null : aberto}
          profissionais={profissionais.data}
          escolhidosAntes={aberto === "novo" ? [] : quemFaz(aberto.id)}
          aoFechar={() => setAberto(null)}
        />
      ) : null}
    </div>
  );
}

function FormularioDoServico({
  servico,
  profissionais,
  escolhidosAntes,
  aoFechar,
}: {
  servico: Servico | null;
  profissionais: Profissional[];
  escolhidosAntes: string[];
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  // Se só há uma pessoa, é ela; com várias, quem cadastra escolhe.
  const [quem, setQuem] = React.useState<string[]>(
    servico ? escolhidosAntes : profissionais.length === 1 ? [profissionais[0]!.user_id] : [],
  );
  const [idCriado, setIdCriado] = React.useState<string | null>(servico?.id ?? null);
  const [nome, setNome] = React.useState(servico?.name ?? "");
  const [duracao, setDuracao] = React.useState(String(servico?.duration_minutes ?? 30));
  const [preco, setPreco] = React.useState<number | null>(servico?.default_price_cents ?? null);
  const minutos = Number(duracao);
  const duracaoValida = Number.isInteger(minutos) && minutos >= 5 && minutos <= 1440;
  const pronto = nome.trim().length >= 2 && duracaoValida && quem.length > 0;

  const salvar = useMutation({
    mutationFn: async () => {
      const campos = {
        name: nome.trim(),
        duration_minutes: minutos,
        default_price_cents: preco,
        default_owner_user_id: quem[0],
      };
      let id = idCriado;
      if (id) await apiClient.patch("/api/v1/agenda/tipos", { id, ...campos });
      else {
        const r = await apiClient.post<{ data: { id: string } }>("/api/v1/agenda/tipos", {
          ...campos,
          category: "procedimento",
          location_kind: "in_person",
          requires_confirmation: true,
        });
        id = r.data.id;
        // Se o passo seguinte falhar, salvar de novo corrige este serviço em vez de criar outro.
        setIdCriado(id);
      }
      await apiClient.put("/api/v1/agenda/atendentes-do-tipo", {
        event_type_id: id,
        atendentes: quem.map((user_id) => ({ user_id })),
      });
    },
    onSuccess: () => {
      toast.success("Serviço salvo.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });
  const desativar = useMutation({
    mutationFn: () => apiClient.delete("/api/v1/agenda/tipos", { id: servico!.id }),
    onSuccess: () => {
      toast.success("Serviço desativado. O que já estava marcado continua marcado.");
      atualizar();
      aoFechar();
    },
    onError: showApiError,
  });

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-3xl p-5 sm:rounded-3xl sm:p-6">
        <DialogTitle>{servico ? "Editar serviço" : "Novo serviço"}</DialogTitle>
        <DialogDescription className="text-sm">
          O tempo é o que fica reservado na agenda.
        </DialogDescription>
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (pronto && !salvar.isPending) salvar.mutate();
          }}
        >
          <Rotulo titulo="Nome">
            <input
              aria-label="Nome do serviço"
              className={CAMPO}
              value={nome}
              maxLength={80}
              placeholder="Ex.: Corte masculino"
              onChange={(e) => setNome(e.target.value)}
            />
          </Rotulo>
          <Rotulo titulo="Quanto tempo leva">
            <div className="flex flex-wrap gap-2">
              {DURACOES.map((d) => (
                <Pilula key={d} ligada={minutos === d} aoClicar={() => setDuracao(String(d))}>
                  {d} min
                </Pilula>
              ))}
            </div>
            <label className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              Outro tempo
              <input
                aria-label="Duração em minutos"
                type="number"
                inputMode="numeric"
                min={5}
                max={1440}
                className={cn(CAMPO, "w-24")}
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
              />
              minutos
            </label>
          </Rotulo>
          <Rotulo titulo="Preço (opcional)">
            <CampoDeCentavos
              aria-label="Preço do serviço"
              className={CAMPO}
              centavos={preco}
              aoMudar={setPreco}
            />
          </Rotulo>
          <Rotulo titulo="Quem faz este serviço">
            <div className="flex flex-wrap gap-2">
              {profissionais.map((p) => (
                <Pilula
                  key={p.user_id}
                  ligada={quem.includes(p.user_id)}
                  aoClicar={() =>
                    setQuem((q) =>
                      q.includes(p.user_id) ? q.filter((x) => x !== p.user_id) : [...q, p.user_id],
                    )
                  }
                >
                  {nomeDe(p)}
                </Pilula>
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              Falta alguém? Adicione na aba Profissionais.
            </span>
          </Rotulo>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {servico ? (
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-full text-error-fg hover:text-error-fg sm:mr-auto"
                disabled={desativar.isPending}
                onClick={() => desativar.mutate()}
              >
                Desativar
              </Button>
            ) : (
              <span className="sm:mr-auto" />
            )}
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-11 rounded-full px-6"
              disabled={!pronto || salvar.isPending}
            >
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
