/**
 * PUT /api/v1/guia/trilha/onboarding — salva respostas da Fase 0 (perguntas iniciais). Aceita só as
 * que mudaram: `{ respostas: { A1: { valor: "Aurora" }, E3: { naoSei: true }, A3: null } }` (`null`
 * apaga). Ou grava tudo ou nada. A org vem da org ativa, nunca do corpo. Manager+, com a guarda do
 * modo somente leitura do suporte antes do efeito, e deixa rastro (`guia.onboarding_salvo`).
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { NAO_TEM, faltandoParaLiberar, marcasDosAcessos } from "@/lib/guia/onboarding";
import { atualizarPerfilPelasRespostas } from "@/lib/guia/perfil-das-respostas-guardado";
import { SEM_TRILHA, autorizarGuia, lerCorpo } from "@/lib/guia/servidor";
import {
  gravarRespostas,
  lerTrilhaGuardada,
  marcarItem,
  mesclarRespostas,
} from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const entrada = z
  .object({
    valor: z.unknown().optional(),
    naoSei: z.boolean().optional(),
    naoTem: z.enum(NAO_TEM).optional(),
    por: z.string().max(20).optional(),
  })
  .strict();

const corpoSchema = z.object({
  respostas: z
    .record(z.string().min(1).max(10), z.union([entrada, z.null()]))
    .refine((r) => Object.keys(r).length > 0 && Object.keys(r).length <= 200, {
      message: "Envie de 1 a 200 respostas.",
    }),
});

export async function PUT(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, userId, requestId } = a;
  const corpo = await lerCorpo(req, corpoSchema, requestId);
  if (!corpo.ok) return corpo.response;

  let atual;
  try {
    atual = await lerTrilhaGuardada(supabase, orgId);
  } catch {
    return fail("internal_error", "Não foi possível salvar as respostas.", 500, { requestId });
  }
  if (!atual.disponivel) return fail("guia_sem_migration", SEM_TRILHA, 503, { requestId });

  const juntas = mesclarRespostas(atual.respostas, corpo.dados.respostas);
  if (!juntas.ok) {
    return fail("validation_failed", "Algumas respostas não valem.", 422, {
      requestId,
      details: { invalidas: juntas.invalidas },
    });
  }

  let liberadoEm: string | null;
  try {
    ({ liberadoEm } = await gravarRespostas(
      supabase,
      orgId,
      userId,
      juntas.respostas,
      atual.liberadoEm,
    ));
  } catch (e) {
    if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
      return fail("guia_sem_migration", SEM_TRILHA, 503, { requestId });
    return fail("internal_error", "Não foi possível salvar as respostas.", 500, { requestId });
  }

  // O Perfil do negócio (diagnóstico, ideias e dossiê) sai das mesmas respostas: ninguém digita duas vezes.
  await atualizarPerfilPelasRespostas(supabase, orgId, userId, juntas.respostas);
  // Acesso confirmado na reunião já marca a configuração na trilha (e desmarca se a resposta mudar).
  const [marcasAntes, marcas] = [atual.respostas, juntas.respostas].map(marcasDosAcessos);
  await Promise.all(
    Object.entries(marcas!)
      .filter(([id, feito]) => marcasAntes![id] !== feito)
      .map(([id, feito]) =>
        marcarItem(supabase, orgId, userId, id, feito).catch((e: unknown) =>
          logger.warn("[guia.onboarding] a marca do acesso não foi gravada", {
            orgId,
            item: id,
            erro: e instanceof Error ? e.message : String(e),
          }),
        ),
      ),
  );

  await audit({
    organizationId: orgId,
    actorUserId: userId,
    action: "guia.onboarding_salvo",
    resourceType: "guia_onboarding",
    resourceId: orgId,
    requestId,
    metadata: { perguntas: juntas.ids, liberada: liberadoEm !== null },
  });
  return ok(
    {
      respostas: juntas.respostas,
      liberadoEm,
      faltando: faltandoParaLiberar(juntas.respostas).map((p) => p.id),
    },
    { requestId },
  );
}
