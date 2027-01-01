/**
 * /api/v1/marketing/cronograma/guia — o cronograma segue o plano do Guia (manager+).
 *   GET   o que falta para o cronograma ficar igual ao Guia. Não grava nada.
 *   POST  {grupos} põe as etapas escolhidas, liga cada linha à tarefa dela em Tarefas, arquiva o que saiu do
 *         Guia e guarda as metas. Nada é apagado.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { atualizarPeloGuia, compararCronograma } from "@/lib/guia/cronograma-do-plano-guardado";
import { comTrilhaDaEmpresa } from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import type { PreviaDoGuia } from "@/lib/marketing/cronograma-do-guia";
import { autorizarCronograma } from "@/lib/marketing/cronograma-servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({ grupos: z.array(z.string().min(1).max(60)).max(60) }).strict();

const FALTA =
  "Falta uma atualização do banco de dados para ligar o cronograma ao Guia. Peça à equipe técnica.";

export async function GET(): Promise<Response> {
  const a = await autorizarCronograma("manager", false);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    try {
      const s = await compararCronograma(a.supabase, createAdminClient(), a.orgId);
      const c = s.comparacao;
      const previa: PreviaDoGuia = {
        disponivel: s.falta === null,
        respondeu: s.respondeu,
        grupos: s.guia.plano.grupos
          .map((g) => ({
            id: g.id,
            nome: g.nome,
            doPlano: g.doPlano,
            novas: c.criar.filter((x) => x.grupoId === g.id).map((x) => x.titulo),
          }))
          .filter((g) => g.novas.length > 0),
        ajustes: c.mudar.map((m) => ({ acao: m.de, titulo: m.linha.titulo, motivo: m.motivo })),
        sair: c.sair.map((x) => x.acao),
        semTarefa: c.semTarefa.map((x) => x.acao),
        metas: s.metas.map((m) => ({
          titulo: m.guia.titulo,
          tipo: m.guia.tipo,
          unidade: m.guia.unidade,
          de: m.id ? m.de : null,
          para: m.guia.valor_alvo,
        })),
      };
      return ok(previa, { requestId: a.requestId });
    } catch {
      return fail("internal_error", "Não foi possível comparar com o Guia.", 500, {
        requestId: a.requestId,
      });
    }
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarCronograma("manager", true);
  if (!a.ok) return a.response;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success)
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  return comTrilhaDaEmpresa(a.orgId, async () => {
    try {
      const r = await atualizarPeloGuia(a.supabase, createAdminClient(), {
        orgId: a.orgId,
        userId: a.userId,
        grupos: corpo.data.grupos,
      });
      await audit({
        organizationId: a.orgId,
        actorUserId: a.userId,
        action: "marketing_cronograma.guide_synced",
        resourceType: "marketing_cronograma_itens",
        resourceId: a.orgId,
        requestId: a.requestId,
        metadata: { ...r },
      });
      return ok(r, { requestId: a.requestId });
    } catch (e) {
      return (e as { code?: string }).code === "42703"
        ? fail("guia_sem_migration", FALTA, 503, { requestId: a.requestId })
        : fail("internal_error", "Não foi possível atualizar o cronograma pelo Guia.", 500, {
            requestId: a.requestId,
          });
    }
  });
}
