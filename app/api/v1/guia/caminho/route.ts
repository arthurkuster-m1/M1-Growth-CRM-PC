/**
 * GET /api/v1/guia/caminho — o que o CRM mediu nos últimos 30 dias (contatos, vendas, anúncios), para
 * a aba Caminho do Guia completar o que a empresa não respondeu. Só leitura e só contagens
 * (manager+). A conta em si é pura (`lib/guia/caminho.ts`) e roda na tela, com as respostas de lá.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { lerMedidoNoCrm } from "@/lib/guia/medido-no-crm";
import { autorizarGuia } from "@/lib/guia/servidor";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  try {
    return ok({ medido: await lerMedidoNoCrm(a.supabase, a.orgId) }, { requestId: a.requestId });
  } catch {
    return fail("internal_error", "Não foi possível ler os números do CRM.", 500, {
      requestId: a.requestId,
    });
  }
}
