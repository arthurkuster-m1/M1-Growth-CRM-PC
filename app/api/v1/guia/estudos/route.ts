/**
 * GET /api/v1/guia/estudos — os estudos da empresa (texto, modo, etiqueta de IA), se há chave de IA
 * da agência atribuída e o custo do mês. PUT salva um estudo à mão (e o modo escolhido).
 * Org da org ativa, nunca do corpo. Manager+, guarda do suporte somente leitura, audit.
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { IDS_DOS_ESTUDOS, MODOS_DO_ESTUDO, ESTUDOS, promptDoEstudo } from "@/lib/guia/estudos";
import { lerEstudos, salvarEstudo } from "@/lib/guia/estudos-guardado";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { raioXDasRespostas } from "@/lib/guia/raio-x";
import { SEM_ESTUDOS, autorizarGuia, comTrilhaDaEmpresa, lerCorpo } from "@/lib/guia/servidor";
import { baseDoCronogramaInicial, hojeEmSaoPaulo } from "@/lib/guia/cronograma";
import { lerMotoresLigados, lerRaioXEditado, lerTrilhaGuardada } from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const corpoSchema = z
  .object({
    estudo: z.enum(IDS_DOS_ESTUDOS),
    modo: z.enum(MODOS_DO_ESTUDO),
    texto: z.string().max(20000),
  })
  .strict();

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, requestId } = a;
    try {
      const [estudos, trilha, editado, motores] = await Promise.all([
        lerEstudos(supabase, orgId),
        lerTrilhaGuardada(supabase, orgId),
        lerRaioXEditado(supabase, orgId),
        lerMotoresLigados(supabase, orgId),
      ]);
      const base = baseDoCronogramaInicial(
        trilha.respostas,
        motores.motores.map((m) => m.motorId),
        hojeEmSaoPaulo(),
      );
      const raioX = raioXDasRespostas(trilha.respostas, editado.editados);
      const prompts = Object.fromEntries(
        ESTUDOS.map((e) => [e.id, promptDoEstudo(e.id, raioX, "colar", base)]),
      );
      return ok({ ...estudos, prompts }, { requestId });
    } catch {
      return fail("internal_error", "Não foi possível ler os estudos.", 500, { requestId });
    }
  });
}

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
    const { error } = await salvarEstudo(supabase, { orgId, userId, ...c });
    if (error) {
      if (faltaMigrationDoGuia(error))
        return fail("guia_sem_migration", SEM_ESTUDOS, 503, { requestId });
      return fail("internal_error", "Não foi possível salvar o estudo.", 500, { requestId });
    }
    await audit({
      organizationId: orgId,
      actorUserId: userId,
      action: "guia.estudo_salvo",
      resourceType: "guia_estudos",
      resourceId: orgId,
      requestId,
      metadata: { estudo: c.estudo, modo: c.modo },
    });
    return ok({ estudo: c.estudo, modo: c.modo }, { requestId });
  });
}
