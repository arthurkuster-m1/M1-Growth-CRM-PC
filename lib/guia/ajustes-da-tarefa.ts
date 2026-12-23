/**
 * O QUE A PESSOA MUDA NUMA TAREFA DO GUIA ANTES DE CRIÁ-LA: título, prazo, responsável, status e as
 * outras propriedades de Tarefas. O catálogo dá o ponto de partida; o ajuste vale por cima dele. Os
 * limites são os mesmos da rota de Tarefas (`app/api/v1/tasks`).
 */
import { z } from "zod";

import { alteracoesDeCamposSchema } from "@/lib/tarefas/propriedades";
import { PRIORIDADES_DA_TAREFA, SITUACOES_DA_TAREFA } from "@/lib/tarefas/tipos";

const instante = z.string().datetime({ offset: true }).nullable().optional();

export const ajusteDaTarefaSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    description: z.string().max(500_000).nullable().optional(),
    due_date: instante,
    start_date: instante,
    priority: z.enum(PRIORIDADES_DA_TAREFA).optional(),
    status: z.enum(SITUACOES_DA_TAREFA).optional(),
    status_option_id: z.string().uuid().nullable().optional(),
    assigned_to: z.string().uuid().nullable().optional(),
    contact_id: z.string().uuid().nullable().optional(),
    cronograma_lado: z.enum(["agencia", "cliente"]).nullable().optional(),
    custom_fields: alteracoesDeCamposSchema.optional(),
  })
  .strict();

export type AjusteDaTarefa = z.infer<typeof ajusteDaTarefaSchema>;

/** Id de ação da trilha ou do Caminho (`F1.ON.01`, `F2.CA.06`). */
export const ID_DE_ACAO = /^F[123]\.[A-Z]{2}\.[0-9]{2}$/;

/** Os ajustes de cada tarefa, por id de ação. */
export const ajustesPorAcaoSchema = z.record(z.string().regex(ID_DE_ACAO), ajusteDaTarefaSchema);
export type AjustesPorAcao = z.infer<typeof ajustesPorAcaoSchema>;

/** Um ajuste que a tarefa não aceita (a mensagem vai para a tela). */
export class AjusteRecusado extends Error {}
