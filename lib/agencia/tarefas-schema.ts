import { z } from "zod";

import { COLUNAS_COM_CLIENTE } from "@/lib/tarefas/cliente-da-tarefa";
import { PRIORIDADES_DA_TAREFA, SITUACOES_DA_TAREFA } from "@/lib/tarefas/tipos";

/** Sem a descrição: ela pode ser enorme, e só a tarefa aberta por inteiro precisa dela. */
export const COLUNAS_DA_TAREFA = `id, organization_id, title, due_date, start_date, priority, status, lead_id, contact_id, assigned_to, created_by, created_at, updated_at, status_option_id, position, cronograma_lado, ${COLUNAS_COM_CLIENTE}`;

const campos = {
  title: z.string().trim().min(1).max(255),
  due_date: z.string().datetime({ offset: true }).nullable(),
  priority: z.enum(PRIORIDADES_DA_TAREFA),
  status: z.enum(SITUACOES_DA_TAREFA),
  status_option_id: z.string().uuid().nullable(),
  assigned_to: z.string().uuid().nullable(),
};

export const novaTarefaDaAgenciaSchema = z.strictObject({
  cliente_id: z.string().uuid(),
  title: campos.title,
  description: z.string().max(20_000).nullable().optional(),
  due_date: campos.due_date.optional(),
  priority: campos.priority.default("medium"),
  status: campos.status.default("pending"),
  status_option_id: campos.status_option_id.optional(),
  assigned_to: campos.assigned_to.optional(),
});

export const edicaoDaTarefaDaAgenciaSchema = z.strictObject({
  cliente_id: z.string().uuid(),
  mudancas: z
    .strictObject(campos)
    .partial()
    .refine((v) => Object.keys(v).length > 0, { message: "Nada para alterar." }),
});
