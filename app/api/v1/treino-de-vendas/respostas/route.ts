/**
 * GET  /api/v1/treino-de-vendas/respostas — as respostas de quem pergunta, nos últimos 180 dias.
 * POST /api/v1/treino-de-vendas/respostas — guarda uma resposta de um jogo, sempre em nome de quem está na sessão.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { falhaDeVendas, faltaOBanco, portaDeVendas, semOBanco } from "@/lib/vendas/guardado";
import { respostaDoTreinoSchema } from "@/lib/vendas/treino";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const r = await db
    .from("vendas_treinos")
    .select("jogo, item, tipo, resultado, em:created_at")
    .eq("organization_id", org)
    .eq("user_id", userId)
    .gte("created_at", new Date(Date.now() - 180 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1000);
  if (faltaOBanco(r.error)) return ok({ respostas: [], semBanco: true }, { requestId });
  if (r.error) return falhaDeVendas(r.error, requestId);
  return ok({ respostas: r.data ?? [], semBanco: false }, { requestId });
}

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const corpo = respostaDoTreinoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const { error } = await db
    .from("vendas_treinos")
    .insert({ organization_id: org, user_id: userId, ...corpo.data });
  if (faltaOBanco(error)) return semOBanco(requestId);
  if (error) return falhaDeVendas(error, requestId);
  return ok({ guardada: true }, { status: 201, requestId });
}
