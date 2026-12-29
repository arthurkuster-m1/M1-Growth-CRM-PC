import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { consultaDeHorariosSchema } from "@/lib/agenda/pagina-publica";
import {
  consultaPermitida,
  empresaDaPagina,
  horariosDaPagina,
} from "@/lib/agenda/pagina-publica-servidor";
import { fail, ok } from "@/lib/api/wrappers";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** GET — os horários livres da página pública, por dia. Sem login; a empresa sai do endereço. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  if (!(await consultaPermitida(req.headers)))
    return fail("rate_limited", "Muitos acessos seguidos. Espere um minuto.", 429, { requestId });
  const admin = createAdminClient();
  const empresa = await empresaDaPagina(admin, (await params).slug);
  if (!empresa) return fail("not_found", "Página não encontrada.", 404, { requestId });
  const q = consultaDeHorariosSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!q.success) return fail("validation_failed", "Consulta inválida.", 422, { requestId });
  const dias = await horariosDaPagina(admin, empresa, q.data);
  if (!dias) return fail("not_found", "Serviço não encontrado.", 404, { requestId });
  return ok({ dias }, { requestId });
}
