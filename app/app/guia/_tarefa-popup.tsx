"use client";

import { useContext, useState, type ReactNode } from "react";

import { useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { CRIANDO } from "@/hooks/guia/useEditarTarefaDoGuia";
import type { TarefaLigada } from "@/hooks/guia/useTrilhaDoGuia";
import type { AjusteDaTarefa } from "@/lib/guia/ajustes-da-tarefa";
import type { Tarefa } from "@/lib/tarefas/tipos";

import { TarefasMotorClient } from "../tarefas/_components/TarefasMotorClient";
import { AmbienteDoGuia } from "./_tarefa-celulas";

/** O que a pessoa preencheu numa tarefa que ainda não existe → o que a rota do Guia aceita. */
export function ajusteDoRascunho(t: Partial<Tarefa>): AjusteDaTarefa {
  const campos = Object.fromEntries(
    Object.entries(t.custom_fields ?? {}).filter(([, v]) => v !== null && v !== undefined),
  );
  return {
    ...(t.title?.trim() ? { title: t.title.trim() } : {}),
    ...(t.description !== undefined ? { description: t.description || null } : {}),
    ...(t.due_date !== undefined ? { due_date: t.due_date } : {}),
    ...(t.start_date ? { start_date: t.start_date } : {}),
    ...(t.priority ? { priority: t.priority } : {}),
    ...(t.status_option_id
      ? { status_option_id: t.status_option_id }
      : t.status
        ? { status: t.status }
        : {}),
    ...(t.assigned_to ? { assigned_to: t.assigned_to } : {}),
    ...(t.contact_id ? { contact_id: t.contact_id } : {}),
    ...(t.cronograma_lado !== undefined ? { cronograma_lado: t.cronograma_lado } : {}),
    ...(Object.keys(campos).length > 0 ? { custom_fields: campos } : {}),
  };
}

/**
 * O POP-UP DA TAREFA no Guia: o que fazer e onde, em cima; embaixo, as MESMAS propriedades da tela de
 * Tarefas (é o painel dela, em formato de janela). Ação que ainda não tem tarefa abre já preenchida com o
 * que o plano sugere, e só entra em Tarefas quando a pessoa clica em "Criar tarefa".
 */
export function PopupDaTarefa({
  tarefa,
  sugestao,
  info,
  podeEditar,
  aoCriar,
  aoFechar,
}: {
  tarefa: TarefaLigada | null;
  /** O ponto de partida quando ainda não há tarefa. */
  sugestao: Partial<Tarefa>;
  info: ReactNode;
  podeEditar: boolean;
  /** Cria a tarefa; devolve se deu certo. */
  aoCriar: (ajuste: AjusteDaTarefa) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const { fuso, organizacao } = useContext(AmbienteDoGuia);
  const usuarioId = useUsuarioSeguro()?.id ?? "";
  // A janela é a da tarefa que se abriu: se ela for apagada ou nascer enquanto está aberta, não troca.
  const [aberta] = useState(tarefa);
  // Abriu antes de o servidor devolver a tarefa recém-criada: o id de verdade chega em seguida.
  const id = aberta?.id === CRIANDO ? (tarefa?.id ?? CRIANDO) : aberta?.id;
  const [agoraIso] = useState(() => new Date().toISOString());
  return (
    <TarefasMotorClient
      key={id ?? "nova"}
      soPainel
      popup
      topo={info}
      abrirInicial={id ?? null}
      rascunhoInicial={
        aberta
          ? undefined
          : { tarefa: sugestao, aoCriar: (nova) => aoCriar(ajusteDoRascunho(nova)) }
      }
      aoFecharPainel={aoFechar}
      fuso={fuso}
      usuarioId={usuarioId}
      podeEditar={podeEditar}
      podeConfigurar={podeEditar}
      agoraIso={agoraIso}
      nomeDaOrganizacao={organizacao}
    />
  );
}
