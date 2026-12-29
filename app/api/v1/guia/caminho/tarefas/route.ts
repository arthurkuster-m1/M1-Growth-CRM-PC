/**
 * POST /api/v1/guia/caminho/tarefas — cria, em Tarefas, as tarefas do Caminho que a pessoa aprovou. O
 * corpo traz os ids, a data de início e o que a pessoa ajustou em cada tarefa (prazo, responsável,
 * status…), as do app (`CA`) e as que ela escreveu no plano (`EU`): o caminho é RECALCULADO aqui com as respostas gravadas e os números do CRM, e o que não foi
 * ajustado sai dessa conta. Id que o caminho atual
 * não tem é ignorado; tarefa que já existe não se repete. Manager+, org da org ativa, com a guarda do
 * modo somente leitura do suporte e rastro em `audit()` (`guia.caminho_tarefas_criadas`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { AjusteRecusado, ajustesPorAcaoSchema } from "@/lib/guia/ajustes-da-tarefa";
import { calcularCaminho, jaCriada, tarefaDoCaminhoParaCriar } from "@/lib/guia/caminho";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { lerMedidoNoCrm } from "@/lib/guia/medido-no-crm";
import { SEM_TAREFAS_DA_TRILHA, autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import {
  criarTarefasDaTrilha,
  lerTarefasDaTrilha,
  lerTrilhaGuardada,
} from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({
  inicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(`${d}T12:00:00Z`)), { message: "Data inválida." }),
  tarefas: z
    .array(z.string().regex(/^F2\.(CA|EU)\.[0-9]{2}$/))
    .min(1)
    .max(60),
  ajustes: ajustesPorAcaoSchema.optional(),
});

export async function POST(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const pedidas = new Set(corpo.dados.tarefas);

  try {
    const [existentes, guardada, medido] = await Promise.all([
      lerTarefasDaTrilha(supabase, orgId),
      lerTrilhaGuardada(supabase, orgId),
      lerMedidoNoCrm(supabase, orgId),
    ]);
    if (!existentes.disponivel || !guardada.disponivel)
      return fail("guia_sem_migration", SEM_TAREFAS_DA_TRILHA, 503, { requestId });

    const caminho = calcularCaminho(guardada.respostas, medido);
    const criar = caminho.tarefas.filter(
      (t) => pedidas.has(t.id) && !jaCriada(t, existentes.tarefas[t.id]),
    );
    const criadas = await criarTarefasDaTrilha(
      supabase,
      orgId,
      userId,
      null,
      corpo.dados.inicio,
      criar.map((t) => tarefaDoCaminhoParaCriar(t, corpo.dados.inicio)),
      corpo.dados.ajustes,
    );

    await audit({
      organizationId: orgId,
      actorUserId: userId,
      action: "guia.caminho_tarefas_criadas",
      resourceType: "crm_tasks",
      resourceId: orgId,
      requestId,
      metadata: { foco: caminho.foco, criadas: criadas.length, pedidas: pedidas.size },
    });
    return ok({ criadas }, { requestId, status: 201 });
  } catch (e) {
    if (e instanceof AjusteRecusado)
      return fail("validation_failed", e.message, 422, { requestId });
    if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
      return fail("guia_sem_migration", SEM_TAREFAS_DA_TRILHA, 503, { requestId });
    if ((e as Error).message === "tarefas_criadas_sem_vinculo")
      return fail(
        "internal_error",
        "As tarefas foram criadas, mas não foi possível ligá-las ao caminho. Confira em Tarefas antes de criar de novo.",
        500,
        { requestId },
      );
    return fail("internal_error", "Não foi possível criar as tarefas.", 500, { requestId });
  }
}
