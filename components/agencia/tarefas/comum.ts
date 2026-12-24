import type { ClienteDasTarefas } from "@/lib/agencia/tarefas";
import type { MudancaDaTarefa } from "@/hooks/agencia/useTarefasDaAgencia";
import type { CorDaOpcao, OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { PrioridadeDaTarefa, SituacaoDaTarefa } from "@/lib/tarefas/tipos";

/** O que toda peça da lista precisa saber: quem são os clientes, que dia é hoje e quem está olhando. */
export interface ContextoDaAgencia {
  clientes: readonly ClienteDasTarefas[];
  fuso: string;
  agoraIso: string;
  usuarioId: string;
}

export const PRIORIDADES: Array<{ id: PrioridadeDaTarefa; rotulo: string; cor: CorDaOpcao }> = [
  { id: "urgent", rotulo: "Urgente", cor: "red" },
  { id: "high", rotulo: "Alta", cor: "orange" },
  { id: "medium", rotulo: "Média", cor: "blue" },
  { id: "low", rotulo: "Baixa", cor: "gray" },
];

export const ROTULO_DO_GRUPO: Record<SituacaoDaTarefa, string> = {
  pending: "A fazer",
  in_progress: "Em andamento",
  done: "Concluído",
  cancelled: "Cancelado",
};

/** Mover para um grupo ("Concluído") vira a primeira opção daquele grupo NO cliente da tarefa. */
export function mudancaDeGrupo(
  status: SituacaoDaTarefa,
  opcoesDoCliente: readonly OpcaoDeStatus[],
): MudancaDaTarefa {
  const opcao = opcoesDoCliente.find((o) => o.grupo === status);
  return opcao ? { status, status_option_id: opcao.id } : { status };
}
