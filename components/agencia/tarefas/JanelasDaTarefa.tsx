"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { ClienteDaAgenciaProvider } from "@/components/agencia/ClienteDaAgenciaProvider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useEquipeDaAgencia, type TarefasDaAgencia } from "@/hooks/agencia/useTarefasDaAgencia";
import type { Tarefa } from "@/lib/tarefas/tipos";

import type { ContextoDaAgencia } from "./comum";
import { NovaTarefa } from "./NovaTarefa";

// A tela de Tarefas inteira só é baixada quando alguém abre uma tarefa: a lista da agência fica leve.
const TarefaPorInteiro = dynamic(
  () =>
    import("@/app/app/tarefas/_components/TarefasMotorClient").then((m) => m.TarefasMotorClient),
  { ssr: false },
);

/**
 * As janelas que qualquer tela da agência abre sobre as tarefas: a tarefa por inteiro (a MESMA do cliente, com as
 * propriedades dele), a nova e o "apagar?".
 */
export function useJanelasDaTarefa(contexto: ContextoDaAgencia, banco: TarefasDaAgencia) {
  const equipe = useEquipeDaAgencia().data ?? {};
  const [aberta, setAberta] = useState<Tarefa | null>(null);
  const [apagando, setApagando] = useState<Tarefa | null>(null);
  const [nova, setNova] = useState<{ cliente?: string; dia?: string } | null>(null);
  const cliente = aberta && contexto.clientes.find((c) => c.id === aberta.organization_id);

  const janelas = (
    <>
      {aberta && cliente ? (
        <ClienteDaAgenciaProvider key={aberta.id} cliente={{ id: cliente.id, name: cliente.name }}>
          <TarefaPorInteiro
            soPainel
            popup
            abrirInicial={aberta.id}
            aoFecharPainel={() => {
              setAberta(null);
              void banco.recarregar();
            }}
            nomeDaOrganizacao={cliente.name}
            fuso={contexto.fuso}
            usuarioId={contexto.usuarioId}
            podeEditar
            podeConfigurar
            agoraIso={contexto.agoraIso}
          />
        </ClienteDaAgenciaProvider>
      ) : null}
      {nova ? (
        <NovaTarefa
          contexto={contexto}
          banco={banco}
          equipe={equipe}
          inicial={nova}
          aoFechar={() => setNova(null)}
        />
      ) : null}
      <AlertDialog open={apagando !== null} onOpenChange={(a) => !a && setApagando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar “{apagando?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Ela some daqui e da tela de Tarefas do cliente. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => apagando && banco.apagar(apagando)}>
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
  return { equipe, abrir: setAberta, apagar: setApagando, criar: setNova, janelas };
}
