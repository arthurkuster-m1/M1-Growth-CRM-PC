/**
 * GET  /api/v1/agencia/tarefas  as tarefas de TODOS os clientes da pessoa, numa lista só: as abertas e as encerradas
 *      nos últimos 30 dias, com as opções de status de cada cliente.
 * POST /api/v1/agencia/tarefas  cria uma tarefa no cliente escolhido.
 *
 * É a mesma `crm_tasks` da tela de Tarefas de cada cliente: o que muda aqui muda lá. A leitura e a escrita usam a sessão
 * da pessoa (a RLS decide) e mais o recorte de `autorizarAgencia`.
 */
import type { NextRequest } from "next/server";

import { autorizarAgencia, semAcessoAoCliente } from "@/lib/agencia/rota-da-agencia";
import { COLUNAS_DA_TAREFA, novaTarefaDaAgenciaSchema } from "@/lib/agencia/tarefas-schema";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createClient } from "@/lib/supabase/server";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";
import { comNomeDoCliente } from "@/lib/tarefas/cliente-da-tarefa";
import type { OpcaoDeStatus } from "@/lib/tarefas/opcoes-de-status";
import type { Tarefa } from "@/lib/tarefas/tipos";

export const dynamic = "force-dynamic";

const PAGINA = 1000;
/** Teto de tarefas abertas lidas de uma vez (todas as páginas). Passou disso, a resposta avisa. */
const TETO = 5000;
const DIAS_DE_ENCERRADAS = 30;

const comoTarefa = (l: unknown) =>
  comNomeDoCliente(l as Record<string, unknown>) as unknown as Tarefa;

export async function GET(): Promise<Response> {
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const supabase = await createClient();

  const abertas = async () => {
    const linhas: unknown[] = [];
    for (let de = 0; de < TETO; de += PAGINA) {
      const { data, error } = await supabase
        .from("crm_tasks")
        .select(COLUNAS_DA_TAREFA)
        .in("organization_id", a.ids)
        .in("status", ["pending", "in_progress"])
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true })
        .range(de, de + PAGINA - 1);
      if (error) throw new Error(error.message);
      linhas.push(...(data ?? []));
      if ((data ?? []).length < PAGINA) return { linhas, truncado: false };
    }
    return { linhas, truncado: true };
  };
  const desde = new Date(Date.now() - DIAS_DE_ENCERRADAS * 86_400_000).toISOString();

  try {
    const [lidas, encerradas, opcoes] = await Promise.all([
      abertas(),
      supabase
        .from("crm_tasks")
        .select(COLUNAS_DA_TAREFA)
        .in("organization_id", a.ids)
        .in("status", ["done", "cancelled"])
        .gte("updated_at", desde)
        .order("updated_at", { ascending: false })
        .limit(PAGINA),
      supabase
        .from("crm_task_status_options")
        .select("id, organization_id, name, color, grupo, position")
        .in("organization_id", a.ids)
        .order("position", { ascending: true })
        .limit(PAGINA),
    ]);
    if (encerradas.error) throw new Error(encerradas.error.message);
    if (opcoes.error) throw new Error(opcoes.error.message);
    return ok(
      {
        tarefas: [...lidas.linhas, ...(encerradas.data ?? [])].map(comoTarefa),
        opcoes: (opcoes.data ?? []) as unknown as OpcaoDeStatus[],
        truncado: lidas.truncado,
      },
      { requestId: a.requestId },
    );
  } catch {
    return fail("internal_error", "Erro ao listar as tarefas dos clientes.", 500, {
      requestId: a.requestId,
    });
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const corpo = novaTarefaDaAgenciaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Escreva o título e escolha o cliente.", 422, {
      requestId: a.requestId,
      details: corpo.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }
  const { cliente_id, ...campos } = corpo.data;
  const cliente = a.cliente(cliente_id);
  if (!cliente) return semAcessoAoCliente(a.requestId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_tasks")
    .insert({ ...campos, organization_id: cliente.id, created_by: a.user.id })
    .select(COLUNAS_DA_TAREFA)
    .single();
  if (error) {
    return fail("internal_error", "Erro ao salvar a tarefa.", 500, { requestId: a.requestId });
  }
  const tarefa = comoTarefa(data);
  await audit({
    organizationId: cliente.id,
    actorUserId: a.user.id,
    action: "crm_task.created",
    resourceType: "crm_tasks",
    resourceId: tarefa.id,
    requestId: a.requestId,
    metadata: { due_date: tarefa.due_date, priority: tarefa.priority, origem: "modo_agencia" },
  });
  await registraAtividadeDaTarefa(supabase, {
    organizationId: cliente.id,
    tarefa,
    tipo: "task_created",
    actor: { type: "user", id: a.user.id },
  });
  return ok({ tarefa }, { requestId: a.requestId, status: 201 });
}
