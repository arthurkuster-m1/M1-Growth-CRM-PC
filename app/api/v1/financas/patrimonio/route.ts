/** GET /api/v1/financas/patrimonio?ate=AAAA-MM&meses=12[&previstos=1] — patrimônio no FIM de cada mês (contas e cartões separados). */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { autorizarFinancas, respostaDeErroDoBanco } from "@/lib/financas/servidor";
import { mesIso } from "@/lib/financas/validacao";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const p = new URL(req.url).searchParams;
  const ate = mesIso.safeParse(p.get("ate"));
  const meses = z.coerce
    .number()
    .int()
    .min(1)
    .max(60)
    .safeParse(p.get("meses") ?? 12);
  if (!ate.success || !meses.success)
    return fail("validation_failed", "Consulta inválida.", 422, { requestId });
  const args = { p_org: orgId, p_ate: `${ate.data}-01`, p_meses: meses.data };
  const previstos = p.get("previstos") === "1";
  let { data, error } = await supabase.rpc(
    "fin_patrimonio_mensal",
    previstos ? { ...args, p_previstos: true } : args,
  );
  // sem a 0720 não há a versão com previstos: vale o patrimônio só com o que já aconteceu
  if (previstos && (error?.code === "PGRST202" || error?.code === "42883"))
    ({ data, error } = await supabase.rpc("fin_patrimonio_mensal", args));
  if (error) return respostaDeErroDoBanco(error, requestId, "patrimonio");
  return ok(
    ((data ?? []) as Array<{ mes: string; contas_cents: number; cartoes_cents: number }>).map(
      (x) => ({
        mes: String(x.mes).slice(0, 7),
        contas_cents: Number(x.contas_cents),
        cartoes_cents: Number(x.cartoes_cents),
      }),
    ),
    { requestId },
  );
}
