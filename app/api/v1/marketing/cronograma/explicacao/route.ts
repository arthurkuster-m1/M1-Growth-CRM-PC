/**
 * GET /api/v1/marketing/cronograma/explicacao?tarefa=<id> ou ?acao=F1.ON.01 — o que o Guia diz da tarefa
 * (por que, como e onde fazer). `null` quando ela não veio do Guia. Manager+: o Guia é da agência.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { ID_DE_ACAO } from "@/lib/guia/ajustes-da-tarefa";
import { explicarTarefa } from "@/lib/guia/cronograma-do-plano-guardado";
import { comTrilhaDaEmpresa } from "@/lib/guia/servidor";
import { autorizarCronograma } from "@/lib/marketing/cronograma-servidor";

export const dynamic = "force-dynamic";

const consulta = z.union([
  z.object({ tarefa: z.string().uuid() }),
  z.object({ acao: z.string().regex(ID_DE_ACAO) }),
]);

export async function GET(req: NextRequest): Promise<Response> {
  const a = await autorizarCronograma("manager", false);
  if (!a.ok) return a.response;
  const q = consulta.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!q.success)
    return fail("validation_failed", a.t("Dados inválidos."), 422, { requestId: a.requestId });
  return comTrilhaDaEmpresa(a.orgId, async () => {
    try {
      return ok(
        { explicacao: await explicarTarefa(a.supabase, a.orgId, q.data) },
        { requestId: a.requestId },
      );
    } catch {
      return fail("internal_error", "Não foi possível ler o Guia.", 500, {
        requestId: a.requestId,
      });
    }
  });
}
