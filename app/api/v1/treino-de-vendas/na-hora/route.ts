/**
 * POST /api/v1/treino-de-vendas/na-hora — `{ ouviu, oferta, etapa? }`: o que responder ao que o cliente acabou de falar.
 * Volta `{ pronta }` (uma aprovada do banco) ou `{ nova }` (escrita pela IA, sem aprovação),
 * e a `tecnica` que ajuda. Vendedor em diante.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { falhaDeVendas, portaDeVendas } from "@/lib/vendas/guardado";
import { pedidoNaHoraSchema } from "@/lib/vendas/na-hora";
import { responderNaHora } from "@/lib/vendas/na-hora-servidor";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

const RECUSAS = {
  sem_chave: ["A agência ainda não ligou a IA para esta empresa.", 409],
  teto_do_mes: ["O limite de gasto da IA neste mês foi atingido.", 409],
  limite_do_dia: ["Você já pediu muitas sugestões à IA hoje. Amanhã tem mais.", 429],
  sem_oferta: ["Essa oferta não está mais publicada. Escolha outra.", 409],
  ia_falhou: ["A IA não respondeu. Tente de novo.", 502],
} as const;

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const corpo = pedidoNaHoraSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  try {
    const r = await responderNaHora(db, org, userId, corpo.data);
    if (!r.ok) {
      const [mensagem, status] = RECUSAS[r.motivo];
      return fail(r.motivo, mensagem, status, { requestId });
    }
    return ok({ pronta: r.pronta, nova: r.nova, tecnica: r.tecnica }, { requestId });
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
