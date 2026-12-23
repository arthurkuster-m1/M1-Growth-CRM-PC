/**
 * POST /api/v1/guia/trilha/tarefas — gera, em Tarefas, as tarefas de uma fase da trilha: uma por ação
 * que vale para a empresa, ainda não está pronta e ainda não tem tarefa, com prazo contado do início
 * da fase. O corpo traz o contexto da empresa (modelo de venda, motores, time, trilha) e, se quiser,
 * os ids das ações escolhidas e o que a pessoa ajustou em cada uma (prazo, responsável, status…); o
 * que não foi ajustado sai do catálogo. `comecarFase: false` cria sem gravar o início da fase (a tarefa
 * avulsa, criada na própria linha). Idempotente: ação que já tem tarefa não gera outra. Manager+, org da org ativa,
 * com a guarda do modo somente leitura do suporte, rastro em `audit()` (`guia.trilha_tarefas_geradas`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { AjusteRecusado, ID_DE_ACAO, ajustesPorAcaoSchema } from "@/lib/guia/ajustes-da-tarefa";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import {
  SEM_TAREFAS_DA_TRILHA,
  autorizarGuia,
  comTrilhaDaEmpresa,
  lerCorpo,
} from "@/lib/guia/servidor";
import { MODELOS_DE_FECHAMENTO, MOTORES, type MotorId } from "@/lib/guia/trilha";
import {
  criarTarefasDaTrilha,
  lerTarefasDaTrilha,
  lerTrilhaGuardada,
} from "@/lib/guia/trilha-guardado";
import { previsaoDaFase } from "@/lib/guia/trilha-tarefas";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const IDS_DOS_MOTORES = MOTORES.map((m) => m.id) as [string, ...string[]];

const corpoSchema = z.object({
  fase: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  inicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(`${d}T12:00:00Z`)), { message: "Data inválida." }),
  contexto: z.object({
    tipo: z.enum(["completa", "rapida"]),
    motores: z.array(z.enum(IDS_DOS_MOTORES)).max(IDS_DOS_MOTORES.length),
    fechamento: z.array(z.enum(MODELOS_DE_FECHAMENTO)).max(MODELOS_DE_FECHAMENTO.length),
    temTime: z.boolean(),
  }),
  acoes: z.array(z.string().regex(ID_DE_ACAO)).max(200).optional(),
  ajustes: ajustesPorAcaoSchema.optional(),
  comecarFase: z.boolean().optional(),
});

export async function POST(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, corpoSchema, requestId);
    if (!corpo.ok) return corpo.response;
    const { fase, inicio, contexto, acoes, ajustes, comecarFase = true } = corpo.dados;

    try {
      const existentes = await lerTarefasDaTrilha(supabase, orgId);
      if (!existentes.disponivel)
        return fail("guia_sem_migration", SEM_TAREFAS_DA_TRILHA, 503, { requestId });
      const marcas = await lerTrilhaGuardada(supabase, orgId);

      const jaTem = new Set(
        Object.entries(existentes.tarefas)
          .filter(([, t]) => t.taskId !== null)
          .map(([acaoId]) => acaoId),
      );
      const previsao = previsaoDaFase(
        fase,
        { ...contexto, motores: contexto.motores as MotorId[] },
        inicio,
        new Set(marcas.feitas),
        new Set(),
        jaTem,
        acoes ? new Set(acoes) : undefined,
        !comecarFase && !!acoes,
      );
      if (previsao.criar.length > 150)
        return fail("validation_failed", "Tarefas demais de uma vez.", 422, { requestId });

      const criadas = await criarTarefasDaTrilha(
        supabase,
        orgId,
        userId,
        comecarFase ? fase : null,
        inicio,
        previsao.criar,
        ajustes,
      );

      await audit({
        organizationId: orgId,
        actorUserId: userId,
        action: "guia.trilha_tarefas_geradas",
        resourceType: "crm_tasks",
        resourceId: orgId,
        requestId,
        metadata: { fase, inicio, criadas: criadas.length, jaTemTarefa: previsao.jaTemTarefa },
      });
      return ok(
        { criadas, jaTemTarefa: previsao.jaTemTarefa, semData: previsao.semData.length },
        { requestId, status: 201 },
      );
    } catch (e) {
      if (e instanceof AjusteRecusado)
        return fail("validation_failed", e.message, 422, { requestId });
      if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
        return fail("guia_sem_migration", SEM_TAREFAS_DA_TRILHA, 503, { requestId });
      if ((e as Error).message === "tarefas_criadas_sem_vinculo")
        return fail(
          "internal_error",
          "As tarefas foram criadas, mas não foi possível ligá-las às ações. Confira em Tarefas antes de gerar de novo.",
          500,
          { requestId },
        );
      return fail("internal_error", "Não foi possível gerar as tarefas.", 500, { requestId });
    }
  });
}
