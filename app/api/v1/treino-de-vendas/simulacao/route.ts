/**
 * O cliente simulado por IA (Vendas › Treino). Vendedor em diante.
 * GET  → `{ impedimento }`: o que impede de começar (sem chave, teto do mês, limite do dia), ou `null`.
 * POST → `{ acao: "responder" | "avaliar", cenario, conversa }`. A tela manda a conversa inteira; nada dela é guardado,
 *        só o resultado da avaliação, em `vendas_treinos`.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { falhaDeVendas, faltaOBanco, portaDeVendas } from "@/lib/vendas/guardado";
import { NOTAS, itemDaSimulacao, pedidoDaSimulacaoSchema } from "@/lib/vendas/simulacao";
import { simular, situacaoDaSimulacao } from "@/lib/vendas/simulacao-servidor";

export const dynamic = "force-dynamic";
export const maxDuration = 70;

const RECUSAS = {
  sem_chave: ["A agência ainda não ligou a IA para esta empresa.", 409],
  teto_do_mes: ["O limite de gasto da IA neste mês foi atingido.", 409],
  limite_do_dia: ["Você já treinou bastante com a IA hoje. Amanhã tem mais.", 429],
  sem_oferta: ["Essa oferta não está mais publicada. Escolha outra.", 409],
  ia_falhou: ["A IA não respondeu. Tente de novo.", 502],
} as const;

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  try {
    return ok({ impedimento: await situacaoDaSimulacao(db, org, userId) }, { requestId });
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  const corpo = pedidoDaSimulacaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  try {
    const r = await simular(db, org, userId, corpo.data);
    if (!r.ok) {
      const [mensagem, status] = RECUSAS[r.motivo];
      return fail(r.motivo, mensagem, status, { requestId });
    }
    if (r.acao === "responder") return ok({ texto: r.texto, fim: r.fim }, { requestId });
    const { error } = await db.from("vendas_treinos").insert({
      organization_id: org,
      user_id: userId,
      jogo: "situacoes",
      item: itemDaSimulacao(corpo.data.cenario.cliente),
      tipo: null,
      resultado: NOTAS[r.avaliacao.nota].resultado,
    });
    // A avaliação já custou: não se perde porque o resultado não foi guardado.
    if (error && !faltaOBanco(error)) falhaDeVendas(error, requestId);
    return ok({ avaliacao: r.avaliacao }, { requestId });
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
