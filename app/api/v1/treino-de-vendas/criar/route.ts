/**
 * POST /api/v1/treino-de-vendas/criar — `{ oque: "cartoes" | "situacoes", oferta }`: a IA da agência cria a partir da
 * oferta publicada. Só o gerente. Tudo entra sem aprovar.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { pedidoDeCriarSchema } from "@/lib/vendas/criar-com-ia";
import { criarComIa } from "@/lib/vendas/criar-com-ia-servidor";
import { falhaDeVendas, portaDeVendas } from "@/lib/vendas/guardado";

export const dynamic = "force-dynamic";
export const maxDuration = 130;

const RECUSAS = {
  sem_chave: ["A agência ainda não ligou a IA para esta empresa.", 409],
  teto_do_mes: ["O limite de gasto da IA neste mês foi atingido.", 409],
  limite_do_dia: ["A IA já criou bastante hoje. Aprove o que está esperando e volte amanhã.", 429],
  sem_oferta: ["Essa oferta não está mais publicada. Escolha outra.", 409],
  oferta_vazia: ["Esta oferta ainda não tem detalhes. Preencha a página dela e publique.", 409],
  sem_banco: ["Falta aplicar uma atualização do banco para guardar o que a IA cria.", 503],
  ia_falhou: ["A IA não respondeu. Tente de novo.", 502],
  nada_novo: ["A IA não trouxe nada novo desta vez. Tente de novo.", 502],
} as const;

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, gerente, requestId } = porta;
  if (!gerente) return fail("forbidden", "Só o gerente cria com a IA.", 403, { requestId });
  const corpo = pedidoDeCriarSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  try {
    const r = await criarComIa(db, org, userId, corpo.data);
    if (!r.ok) {
      const [mensagem, status] = RECUSAS[r.motivo];
      return fail(r.motivo, mensagem, status, { requestId });
    }
    void audit({
      action: "vendas.criado_com_ia",
      actorUserId: userId,
      organizationId: org,
      resourceType: "vendas_ia",
      requestId,
      metadata: { ...corpo.data, criadas: r.criadas },
    });
    return ok({ criadas: r.criadas }, { status: 201, requestId });
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
