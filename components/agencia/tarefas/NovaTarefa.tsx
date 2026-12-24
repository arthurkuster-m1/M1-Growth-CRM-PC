"use client";

import { useState } from "react";

import { CelulaDeData } from "@/components/motor/CelulaDeData";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { Textarea } from "@/components/ui/textarea";
import type { EquipePorCliente, TarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { chaveDoDia, diaDaSemanaDaChave, inicioDoDia, somarDias } from "@/lib/inicio/datas";
import type { PrioridadeDaTarefa } from "@/lib/tarefas/tipos";
import { cn } from "@/lib/utils";

import { PRIORIDADES, type ContextoDaAgencia } from "./comum";

const ULTIMO_CLIENTE = "agencia:ultimo-cliente-da-tarefa";

function clienteLembrado(): string | null {
  try {
    return window.localStorage.getItem(ULTIMO_CLIENTE);
  } catch {
    return null;
  }
}

/** Uma tarefa nova em qualquer cliente, sem sair da agência. Enter no título já cria. */
export function NovaTarefa({
  contexto,
  banco,
  equipe,
  inicial,
  aoFechar,
}: {
  contexto: ContextoDaAgencia;
  banco: TarefasDaAgencia;
  equipe: EquipePorCliente;
  /** De onde veio o clique: o cliente do grupo, o dia do calendário. */
  inicial: { cliente?: string; dia?: string };
  aoFechar: () => void;
}) {
  const { clientes, fuso, usuarioId } = contexto;
  const tag = useTagDeIdioma();
  const agora = new Date(contexto.agoraIso);
  const hoje = chaveDoDia(agora, fuso);
  const meiaNoite = (dia: string) => inicioDoDia(dia, fuso).toISOString();

  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [cliente, setCliente] = useState(() => {
    const pedido = inicial.cliente ?? (clientes.length === 1 ? clientes[0]!.id : clienteLembrado());
    return clientes.some((c) => c.id === pedido) ? pedido! : "";
  });
  const [prazo, setPrazo] = useState<string | null>(inicial.dia ? meiaNoite(inicial.dia) : null);
  const [prioridade, setPrioridade] = useState<PrioridadeDaTarefa>("medium");
  const [responsavel, setResponsavel] = useState(usuarioId);
  const membros = equipe[cliente] ?? [];
  const pronta = titulo.trim().length > 0 && cliente !== "";

  async function criar(abrirOutra: boolean) {
    if (!pronta || banco.criando) return;
    try {
      await banco.criar({
        cliente_id: cliente,
        title: titulo.trim(),
        description: descricao.trim() || null,
        due_date: prazo,
        priority: prioridade,
        assigned_to: membros.some((m) => m.id === responsavel) ? responsavel : null,
      });
    } catch {
      return; // o aviso já apareceu, e o que foi escrito continua na tela
    }
    try {
      window.localStorage.setItem(ULTIMO_CLIENTE, cliente);
    } catch {
      // sem armazenamento: só não lembra
    }
    if (!abrirOutra) return aoFechar();
    setTitulo("");
    setDescricao("");
  }

  const atalhos = [
    { rotulo: "Hoje", dia: hoje },
    { rotulo: "Amanhã", dia: somarDias(hoje, 1) },
    { rotulo: "Segunda", dia: somarDias(hoje, 7 - diaDaSemanaDaChave(hoje)) },
  ];

  return (
    <Dialog open onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
          <DialogDescription>Ela aparece aqui e na tela de Tarefas do cliente.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void criar(false);
          }}
        >
          <Input
            autoFocus
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            maxLength={255}
            aria-label="Título da tarefa"
            placeholder="O que precisa ser feito?"
            className="h-12 text-base font-medium"
          />
          <Textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={2}
            aria-label="Detalhes da tarefa"
            placeholder="Detalhes (opcional)"
            className="text-base sm:text-sm"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Cliente">
              <SeletorEmPopup
                rotulo="Cliente da tarefa"
                valor={cliente}
                aoEscolher={setCliente}
                placeholder="Escolha o cliente"
                opcoes={clientes.map((c) => ({ id: c.id, rotulo: c.name }))}
                className="min-h-11"
              />
            </Campo>
            <Campo rotulo="Responsável">
              <SeletorEmPopup
                rotulo="Responsável pela tarefa"
                valor={membros.some((m) => m.id === responsavel) ? responsavel : ""}
                aoEscolher={setResponsavel}
                rotuloVazio="Ninguém"
                desabilitado={!cliente}
                opcoes={membros.map((m) => ({ id: m.id, rotulo: m.nome }))}
                className="min-h-11"
              />
            </Campo>
          </div>
          <Campo rotulo="Prazo">
            <div className="flex flex-wrap items-center gap-2">
              {atalhos.map((a) => {
                const iso = meiaNoite(a.dia);
                return (
                  <Pilula
                    key={a.rotulo}
                    ativa={prazo === iso}
                    onClick={() => setPrazo(prazo === iso ? null : iso)}
                  >
                    {a.rotulo}
                  </Pilula>
                );
              })}
              <div className="min-w-32 rounded-full border px-2">
                <CelulaDeData
                  valor={prazo}
                  fuso={fuso}
                  tag={tag}
                  agora={agora}
                  podeEditar
                  rotulo="Escolher outra data"
                  vazioRotulo="Outra data"
                  aoSalvar={setPrazo}
                />
              </div>
            </div>
          </Campo>
          <Campo rotulo="Prioridade">
            <div className="flex flex-wrap gap-2">
              {PRIORIDADES.map((p) => (
                <Pilula key={p.id} ativa={prioridade === p.id} onClick={() => setPrioridade(p.id)}>
                  {p.rotulo}
                </Pilula>
              ))}
            </div>
          </Campo>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={!pronta || banco.criando}
              onClick={() => void criar(true)}
            >
              Criar e fazer outra
            </Button>
            <Button type="submit" className="h-11" disabled={!pronta || banco.criando}>
              {banco.criando ? "Criando…" : "Criar tarefa"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{rotulo}</span>
      {children}
    </div>
  );
}

function Pilula({
  ativa,
  onClick,
  children,
}: {
  ativa: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors",
        ativa ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
