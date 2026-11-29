/**
 * PUT /api/v1/guia/trilha/motores — liga, ajusta ou desliga um motor de aquisição da empresa.
 * Ligar (ou ajustar) exige responsável (alguém ativo da equipe) e meta; a verba de teste e a janela de
 * medição são opcionais (janela padrão: 30 dias). Desligar só pede o motor. A org vem da org ativa,
 * nunca do corpo. Manager+, com a guarda do modo somente leitura do suporte, rastro em `audit()`
 * (`guia.motor_alterado`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { SEM_MOTORES, autorizarGuia, comTrilhaDaEmpresa, lerCorpo } from "@/lib/guia/servidor";
import { prepararPaginaDoMotor } from "@/lib/guia/pagina-do-motor-guardado";
import { MOTORES, type MotorId } from "@/lib/guia/trilha";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const IDS = MOTORES.map((m) => m.id) as [string, ...string[]];

const corpoSchema = z.discriminatedUnion("ligado", [
  z.object({ motorId: z.enum(IDS), ligado: z.literal(false) }).strict(),
  z
    .object({
      motorId: z.enum(IDS),
      ligado: z.literal(true),
      responsavelId: z.string().uuid(),
      meta: z.string().trim().min(1).max(300),
      verbaTesteCents: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
      janelaDias: z.number().int().min(7).max(180).default(30),
    })
    .strict(),
]);

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, corpoSchema, requestId);
    if (!corpo.ok) return corpo.response;
    const c = corpo.dados;

    if (c.ligado) {
      const membro = await supabase
        .from("user_organizations")
        .select("user_id")
        .eq("organization_id", orgId)
        .eq("user_id", c.responsavelId)
        .not("accepted_at", "is", null)
        .is("revoked_at", null)
        .maybeSingle();
      if (!membro.data) {
        return fail("validation_failed", "O responsável precisa ser alguém ativo da equipe.", 422, {
          requestId,
        });
      }
    }

    const { error } = c.ligado
      ? await supabase.from("guia_motores").upsert(
          {
            organization_id: orgId,
            motor_id: c.motorId,
            responsavel_id: c.responsavelId,
            meta: c.meta,
            verba_teste_cents: c.verbaTesteCents ?? null,
            janela_dias: c.janelaDias,
            ligado_por: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "organization_id,motor_id" },
        )
      : await supabase
          .from("guia_motores")
          .delete()
          .eq("organization_id", orgId)
          .eq("motor_id", c.motorId);
    if (error) {
      if (faltaMigrationDoGuia(error))
        return fail("guia_sem_migration", SEM_MOTORES, 503, { requestId });
      return fail("internal_error", "Não foi possível alterar o motor.", 500, { requestId });
    }

    await audit({
      organizationId: orgId,
      actorUserId: userId,
      action: "guia.motor_alterado",
      resourceType: "guia_motores",
      resourceId: orgId,
      requestId,
      metadata: { motorId: c.motorId, ligado: c.ligado },
    });
    // Ligar o motor também cria o rascunho da página dele na Estratégia (Geração de demanda).
    const pagina = c.ligado
      ? await prepararPaginaDoMotor(supabase, {
          orgId,
          userId,
          motor: c.motorId as MotorId,
          dados: {
            meta: c.meta,
            verbaTesteCents: c.verbaTesteCents ?? null,
            janelaDias: c.janelaDias,
          },
        }).catch(() => null)
      : null;
    return ok({ motorId: c.motorId, ligado: c.ligado, pagina }, { requestId });
  });
}
