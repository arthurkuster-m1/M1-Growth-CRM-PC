/**
 * POST /api/v1/admin/vendas/tecnicas/escrever — `{ anotacao }`: a IA põe a anotação no formato das técnicas. Só a
 * agência. Não grava nada além do gasto (`estudo = vendas-tecnicas`), que sai da chave da empresa aberta.
 */
import { fail, ok } from "@/lib/api/wrappers";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { chamadasDoDia, gerarComAChave } from "@/lib/ia-da-agencia/gerar";
import {
  instrucoesDeEscrever,
  lerTecnicasDaIa,
  pedidoDeEscreverSchema,
} from "@/lib/vendas/escrever-tecnica";
import { falhaDeVendas, portaDeVendas } from "@/lib/vendas/guardado";
import { lerLicoesEditadas } from "@/lib/vendas/metodos-guardados";
import { semMarcas } from "@/lib/vendas/simulacao";
import { tecnicasEmVigor } from "@/lib/vendas/tecnicas";

export const dynamic = "force-dynamic";
export const maxDuration = 130;

const TRABALHO = "vendas-tecnicas";
/** Por pessoa, em 24 horas. */
const LIMITE_DO_DIA = 30;

const RECUSAS = {
  sem_chave: ["A IA ainda não está ligada nesta empresa. Dá para preencher à mão.", 409],
  teto_do_mes: ["O limite de gasto da IA neste mês foi atingido. Dá para preencher à mão.", 409],
  limite_do_dia: ["A IA já escreveu bastante hoje. Amanhã tem mais.", 429],
  ia_falhou: ["A IA não respondeu. Tente de novo.", 502],
  nada_novo: ["Não achei uma técnica nova nessa anotação. Conte com mais detalhes.", 422],
} as const;

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  try {
    await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const corpo = pedidoDeEscreverSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const recusar = (motivo: keyof typeof RECUSAS) =>
    fail(motivo, RECUSAS[motivo][0], RECUSAS[motivo][1], { requestId });
  try {
    const [chamadas, { tecnicasEditadas, tecnicasNovas }] = await Promise.all([
      chamadasDoDia(db, org, [TRABALHO], userId),
      lerLicoesEditadas(),
    ]);
    if (chamadas >= LIMITE_DO_DIA) return recusar("limite_do_dia");
    const jaTem = tecnicasEmVigor(tecnicasEditadas, tecnicasNovas);
    const r = await gerarComAChave(db, {
      orgId: org,
      userId,
      trabalho: TRABALHO,
      instrucoes: instrucoesDeEscrever(jaTem),
      mensagens: [
        { role: "user", content: `<anotacao>${semMarcas(corpo.data.anotacao)}</anotacao>` },
      ],
      maximo: 16_000,
      prazoMs: 110_000,
      esforco: "medium",
    });
    if (!r.ok) return recusar(r.motivo);
    const tecnicas = lerTecnicasDaIa(r.texto, jaTem);
    if (!tecnicas) return recusar("ia_falhou");
    if (tecnicas.length === 0) return recusar("nada_novo");
    return ok({ tecnicas }, { requestId });
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
